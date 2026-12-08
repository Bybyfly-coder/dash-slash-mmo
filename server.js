import { timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { CLASSES } from "./classes.js";
import { MOUNTS, SKINS } from "./cosmetics.js";
import { updateBots } from "./bots.js";
import { loadPlayer, savePlayer } from "./database.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
const arenaSize = 3000;
const maxHp = 100;
const safeZone = { x: 450, y: 450, radius: 280 };
const dashCooldownMs = 1000;
const dashClashWindowMs = 150;
const duelRadius = 350;
const duelDurationMs = 45_000;
const duelInvitationDurationMs = 30_000;
const enemyContactDamage = 20;
const enemyContactCooldownMs = 600;
const maxChests = 8;
const chestRespawnDelayMs = 20 * 1000;
const chestBuffDurationMs = 15 * 1000;
const chestBuffs = ["giant", "magnet", "shield", "haste"];
const weatherZoneRadius = 450;
const weatherZoneTypes = ["storm", "fog", "sanctuary"];
const worldBossSpawnIntervalMs = 3 * 60 * 1000;
const worldBossAttackIntervalMs = 4 * 1000;
const worldBossTelegraphMs = 1000;
const worldBossAttackRadius = 350;
const worldBossAttackDamage = 30;
const skillDefinitions = {
  shockwave: { level: 2, cooldownMs: 6000, activeMs: 0 },
  mirrorShield: { level: 3, cooldownMs: 8000, activeMs: 2000 },
  tripleDash: { level: 5, cooldownMs: 12000, activeMs: 4000 },
};
const achievementDefinitions = [
  { id: "first_blood", title: "Premier Sang", rewardGold: 50, unlocked: (player) => player.stats.kills >= 1 },
  { id: "slayer", title: "Sans Pitié", rewardGold: 200, unlocked: (player) => player.stats.kills >= 25 },
  { id: "boss_hunter", title: "Tueur de Colosse", rewardGold: 150, unlocked: (player) => player.stats.bossKills >= 1 },
  { id: "duelist", title: "Maître Duelliste", rewardGold: 200, unlocked: (player) => player.stats.duelsWon >= 5 },
  { id: "treasure", title: "Chasseur de Trésors", rewardGold: 150, unlocked: (player) => player.stats.chestsOpened >= 15 },
  { id: "veteran", title: "Légende de l'Arène", rewardGold: 500, unlocked: (player) => player.level >= 10 },
];
const achievementIds = new Set(achievementDefinitions.map(({ id }) => id));
const publicDir = path.join(__dirname, "public");
const staticDir = existsSync(publicDir) ? publicDir : __dirname;
const port = Number(process.env.PORT) || 3000;
const adminKey = process.env.ADMIN_KEY?.trim() || null;
const players = Object.create(null);
const accounts = Object.create(null);
const duels = new Map();
const duelInvitations = new Map();
let nextOrbId = 0;
let nextChestId = 0;
let nextWorldBossId = 0;
let nextDuelId = 0;
let worldBoss = null;
let nextWorldBossSpawnAt = Date.now() + worldBossSpawnIntervalMs;
let weatherUpdatedAt = Date.now();
let lastWeatherBroadcastAt = 0;
let lastServerTickAt = Date.now();

function createOrb() {
  return {
    id: `orb-${++nextOrbId}`,
    x: 40 + Math.random() * (arenaSize - 80),
    y: 40 + Math.random() * (arenaSize - 80),
  };
}

const orbs = Array.from({ length: 60 }, createOrb);

app.use(express.static(staticDir));

function randomPosition() {
  return {
    x: Math.random() * arenaSize,
    y: Math.random() * arenaSize,
  };
}

function createChest() {
  return {
    id: `chest-${++nextChestId}`,
    ...randomPosition(),
    hp: 3,
    maxHp: 3,
    radius: 24,
  };
}

const chests = Array.from({ length: maxChests }, createChest);

function createWeatherZone(type) {
  const angle = Math.random() * Math.PI * 2;
  const speed = 8 + Math.random() * 8;
  return {
    id: `weather-${type}`,
    type,
    x: weatherZoneRadius + Math.random() * (arenaSize - weatherZoneRadius * 2),
    y: weatherZoneRadius + Math.random() * (arenaSize - weatherZoneRadius * 2),
    radius: weatherZoneRadius,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  };
}

const weatherZones = weatherZoneTypes.map(createWeatherZone);

function chestSnapshot() {
  return chests.map(({ id, x, y, hp, maxHp, radius }) => ({
    id,
    x,
    y,
    hp,
    maxHp,
    radius,
  }));
}

function emitChests() {
  io.emit("chests", chestSnapshot());
}

function weatherZoneSnapshot() {
  return weatherZones.map(({ id, type, x, y, radius }) => ({
    id,
    type,
    x,
    y,
    radius,
  }));
}

function isCoordinate(value) {
  return Number.isFinite(value) && value >= 0 && value <= arenaSize;
}

function sanitizePseudo(value) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20) || "Joueur"
    : "Joueur";
}

function randomColor() {
  return `hsl(${Math.floor(Math.random() * 360)} 80% 60%)`;
}

function maxHpFor(player) {
  return CLASSES[player.playerClass]?.stats.hp ?? maxHp;
}

function hasUnlockedSkill(player, skillId) {
  return player.unlockedSkills.includes(skillId);
}

function isPlayerInWeatherZone(player, type) {
  return weatherZones.some((zone) =>
    zone.type === type
    && (player.x - zone.x) ** 2 + (player.y - zone.y) ** 2 <= zone.radius ** 2);
}

function isPlayerInSafeZone(player) {
  return (player.x - safeZone.x) ** 2 + (player.y - safeZone.y) ** 2 <= safeZone.radius ** 2;
}

function areAllies(first, second) {
  return Boolean(first?.clanTag && first.clanTag === second?.clanTag);
}

function getPlayerDuel(player) {
  return player?.duelId ? duels.get(player.duelId) ?? null : null;
}

function canPlayersFight(first, second) {
  if (!first || !second || first.hp <= 0 || second.hp <= 0) return false;
  if (isPlayerInSafeZone(first) || isPlayerInSafeZone(second)) return false;
  const firstDuel = getPlayerDuel(first);
  const secondDuel = getPlayerDuel(second);
  if (!firstDuel && !secondDuel) return !areAllies(first, second);
  return firstDuel !== null && firstDuel === secondDuel;
}

function constrainPlayerPosition(player, x, y) {
  const ownDuel = getPlayerDuel(player);
  if (ownDuel) {
    const dx = x - ownDuel.x;
    const dy = y - ownDuel.y;
    const distance = Math.hypot(dx, dy);
    const maxDistance = ownDuel.radius - 16;
    if (distance > maxDistance) {
      const angle = Math.atan2(dy, dx);
      x = ownDuel.x + Math.cos(angle) * maxDistance;
      y = ownDuel.y + Math.sin(angle) * maxDistance;
    }
  }

  for (const duel of duels.values()) {
    if (duel === ownDuel) continue;
    const dx = x - duel.x;
    const dy = y - duel.y;
    const distance = Math.hypot(dx, dy);
    const minDistance = duel.radius + 16;
    if (distance < minDistance) {
      const angle = distance > 0 ? Math.atan2(dy, dx) : 0;
      x = duel.x + Math.cos(angle) * minDistance;
      y = duel.y + Math.sin(angle) * minDistance;
    }
  }

  return {
    x: Math.max(16, Math.min(arenaSize - 16, x)),
    y: Math.max(16, Math.min(arenaSize - 16, y)),
  };
}

function randomPlayerPosition(ignoredDuelId = null) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.sqrt(0.5 + Math.random() * 0.5) * (safeZone.radius - 32);
    const position = {
      x: safeZone.x + Math.cos(angle) * distance,
      y: safeZone.y + Math.sin(angle) * distance,
    };
    const insideDuel = [...duels.values()].some((duel) =>
      duel.id !== ignoredDuelId
      && Math.hypot(position.x - duel.x, position.y - duel.y) < duel.radius + 16);
    if (!insideDuel) return position;
  }
  return { x: safeZone.x, y: safeZone.y };
}

function playerDashCooldownMs(player) {
  const classMultiplier = CLASSES[player.playerClass]?.stats.dashCooldownMultiplier ?? 1;
  const skillMultiplier = hasUnlockedSkill(player, "haste") ? 0.8 : 1;
  const buffMultiplier = player.activeBuff === "haste" && player.buffEndTime > Date.now()
    ? 0.5
    : 1;
  const weatherMultiplier = isPlayerInWeatherZone(player, "storm") ? 0.5 : 1;
  return dashCooldownMs * classMultiplier * skillMultiplier * buffMultiplier * weatherMultiplier;
}

function playerSkillCooldownMs(player, cooldownMs) {
  const passiveMultiplier = hasUnlockedSkill(player, "haste") ? 0.8 : 1;
  const weatherMultiplier = isPlayerInWeatherZone(player, "storm") ? 0.5 : 1;
  return cooldownMs * passiveMultiplier * weatherMultiplier;
}

function hasActiveBuff(player, buff, now = Date.now()) {
  return player.activeBuff === buff && player.buffEndTime > now;
}

function normalizePlayerStats(stats = {}) {
  if (!stats || typeof stats !== "object") stats = {};
  const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const normalized = {
    kills: count(stats.kills),
    deaths: count(stats.deaths),
    bossKills: count(stats.bossKills),
    duelsWon: count(stats.duelsWon),
    chestsOpened: count(stats.chestsOpened),
  };
  normalized.kdRatio = Number(
    (normalized.kills / Math.max(1, normalized.deaths)).toFixed(2),
  );
  return normalized;
}

function normalizeAchievements(achievements) {
  if (!Array.isArray(achievements)) return [];
  return [...new Set(achievements.filter((id) => achievementIds.has(id)))];
}

function unlockEligibleAchievements(player) {
  player.stats = normalizePlayerStats(player.stats);
  player.achievements = normalizeAchievements(player.achievements);
  for (const achievement of achievementDefinitions) {
    if (player.achievements.includes(achievement.id) || !achievement.unlocked(player)) continue;
    player.achievements.push(achievement.id);
    player.gold += achievement.rewardGold;
    io.to(player.id).emit("achievementUnlocked", {
      title: achievement.title,
      rewardGold: achievement.rewardGold,
    });
    saveAccountProgress(player);
  }
}

function incrementPlayerStat(player, stat) {
  player.stats = normalizePlayerStats(player.stats);
  player.stats[stat]++;
  player.stats = normalizePlayerStats(player.stats);
  unlockEligibleAchievements(player);
}

function saveAccountProgress(player) {
  if (player.isBot) return;
  const account = accounts[player.pseudo];
  if (!account) return;
  account.score = player.score;
  account.xp = player.xp;
  account.level = player.level;
  account.color = player.color;
  account.playerClass = player.playerClass;
  account.skillPoints = player.skillPoints;
  account.unlockedSkills = [...player.unlockedSkills];
  account.clanTag = player.clanTag ?? "";
  account.gold = player.gold;
  account.ownedSkins = [...player.ownedSkins];
  account.equippedSkin = player.equippedSkin;
  account.ownedMounts = [...player.ownedMounts];
  account.equippedMount = player.equippedMount;
  account.stats = normalizePlayerStats(player.stats);
  account.achievements = normalizeAchievements(player.achievements);
  const { pseudo, pin, ...playerData } = account;
  void savePlayer(pseudo, pin, playerData).catch((error) => {
    console.error("Supabase save failed:", error);
  });
}

function emitPrivateSystemMessage(socket, text) {
  socket.emit("chatBroadcast", {
    pseudo: "Arène",
    text,
    color: "#ffd36b",
  });
}

function isValidAdminKey(candidate) {
  if (!adminKey) return false;
  const candidateBytes = Buffer.from(candidate);
  const configuredBytes = Buffer.from(adminKey);
  return candidateBytes.length === configuredBytes.length
    && timingSafeEqual(candidateBytes, configuredBytes);
}

function handleAdminChatCommand(socket, player, parts) {
  const [command, ...args] = parts;
  if (command === "/admin") {
    if (!adminKey) {
      emitPrivateSystemMessage(socket, "Mode Admin désactivé : configurez ADMIN_KEY côté serveur.");
    } else if (args.length !== 1 || !args[0]) {
      emitPrivateSystemMessage(socket, "Utilisation : /admin <mot_de_passe>");
    } else if (!isValidAdminKey(args[0])) {
      emitPrivateSystemMessage(socket, "Mot de passe Admin incorrect.");
    } else {
      player.isAdmin = true;
      emitPrivateSystemMessage(socket, "Mode Admin activé");
    }
    return true;
  }

  if (!["/gold", "/level", "/boss", "/heal", "/tp"].includes(command)) return false;
  if (!player.isAdmin) {
    emitPrivateSystemMessage(socket, "Commande réservée au mode Admin.");
    return true;
  }

  if (command === "/gold") {
    const amount = args.length === 1 ? Number(args[0]) : NaN;
    if (!Number.isSafeInteger(amount) || amount <= 0
      || !Number.isSafeInteger(player.gold + amount)) {
      emitPrivateSystemMessage(socket, "Utilisation : /gold <montant positif>");
      return true;
    }
    player.gold += amount;
    saveAccountProgress(player);
    io.emit("players", Object.values(players));
    emitPrivateSystemMessage(socket, `+${amount} pièces d’or.`);
    return true;
  }

  if (command === "/level") {
    const level = args.length === 1 ? Number(args[0]) : NaN;
    const experience = level * (level - 1) * 50;
    if (!Number.isSafeInteger(level) || level < 1 || !Number.isSafeInteger(experience)) {
      emitPrivateSystemMessage(socket, "Utilisation : /level <niveau positif valide>");
      return true;
    }
    const classData = CLASSES[player.playerClass];
    const pointsEarned = (level - 1) * (classData.skillPointsPerLevel ?? 1);
    const pointsSpent = player.unlockedSkills.reduce(
      (total, skillId) => total + (getClassSkill(player, skillId)?.skillPointCost ?? 0),
      0,
    );
    player.level = level;
    player.xp = experience;
    player.skillPoints = Math.max(0, pointsEarned - pointsSpent);
    unlockEligibleAchievements(player);
    saveAccountProgress(player);
    io.emit("players", Object.values(players));
    emitPrivateSystemMessage(socket, `Niveau fixé à ${level}.`);
    return true;
  }

  if (command === "/boss") {
    if (args.length !== 0) {
      emitPrivateSystemMessage(socket, "Utilisation : /boss");
      return true;
    }
    if (worldBoss) {
      emitPrivateSystemMessage(socket, "Un Boss Mondial est déjà actif.");
    } else {
      spawnWorldBoss(Date.now());
      emitPrivateSystemMessage(socket, "Colosse d’Obsidienne invoqué.");
    }
    return true;
  }

  if (command === "/heal") {
    if (args.length !== 0) {
      emitPrivateSystemMessage(socket, "Utilisation : /heal");
      return true;
    }
    player.hp = maxHpFor(player);
    saveAccountProgress(player);
    io.emit("players", Object.values(players));
    emitPrivateSystemMessage(socket, "Vos PV ont été restaurés.");
    return true;
  }

  if (command === "/tp") {
    const x = args.length === 2 ? Number(args[0]) : NaN;
    const y = args.length === 2 ? Number(args[1]) : NaN;
    if (!isCoordinate(x) || !isCoordinate(y)) {
      emitPrivateSystemMessage(socket, "Utilisation : /tp <x> <y> (0–3000)");
      return true;
    }
    Object.assign(player, constrainPlayerPosition(player, x, y));
    saveAccountProgress(player);
    io.emit("players", Object.values(players));
    emitPrivateSystemMessage(socket, `Téléporté en ${Math.round(player.x)}, ${Math.round(player.y)}.`);
    return true;
  }

  return false;
}

function dismountForCombat(player, now = Date.now()) {
  if (player.isMounted) {
    player.isMounted = false;
    player.moveSpeedMultiplier = 1;
  }
  player.mountDisabledUntil = Math.max(player.mountDisabledUntil ?? 0, now + 3000);
}

function finishDuel(duel, winner, reason) {
  if (duels.get(duel.id) !== duel) return;
  duels.delete(duel.id);
  for (const id of duel.playerIds) {
    const player = players[id];
    if (!player || player.duelId !== duel.id) continue;
    player.duelId = null;
    player.activeDashes.length = 0;
  }

  if (winner && players[winner.id] === winner) {
    incrementPlayerStat(winner, "duelsWon");
    winner.gold += 100;
    addExperience(winner, 100);
    saveAccountProgress(winner);
  }
  io.emit("duelEnded", {
    id: duel.id,
    winnerId: winner?.id ?? null,
    reason,
    reward: winner ? { gold: 100, xp: 100 } : null,
  });
  io.emit("players", Object.values(players));
}

function createDuel(challenger, target) {
  if (getPlayerDuel(challenger) || getPlayerDuel(target)) return "already-in-duel";
  const distance = Math.hypot(challenger.x - target.x, challenger.y - target.y);
  if (distance > (duelRadius - 16) * 2) return "too-far";

  const x = (challenger.x + target.x) / 2;
  const y = (challenger.y + target.y) / 2;
  if (x < duelRadius + 32 || x > arenaSize - duelRadius - 32
    || y < duelRadius + 32 || y > arenaSize - duelRadius - 32) return "out-of-bounds";
  if (Math.hypot(x - safeZone.x, y - safeZone.y) < safeZone.radius + duelRadius + 32) {
    return "safe-zone";
  }
  if ([...duels.values()].some((duel) =>
    Math.hypot(duel.x - x, duel.y - y) < duel.radius + duelRadius + 32)) {
    return "arena-occupied";
  }

  const duel = {
    id: `duel-${++nextDuelId}`,
    playerIds: [challenger.id, target.id],
    x,
    y,
    radius: duelRadius,
    endsAt: Date.now() + duelDurationMs,
  };
  duels.set(duel.id, duel);
  challenger.duelId = duel.id;
  target.duelId = duel.id;
  for (const player of [challenger, target]) player.activeDashes.length = 0;
  for (const player of Object.values(players)) {
    if (duel.playerIds.includes(player.id)) continue;
    Object.assign(player, constrainPlayerPosition(player, player.x, player.y));
  }

  io.emit("duelStarted", {
    id: duel.id,
    playerIds: duel.playerIds,
    x: duel.x,
    y: duel.y,
    radius: duel.radius,
    endsAt: duel.endsAt,
  });
  io.emit("players", Object.values(players));

  setTimeout(() => {
    if (duels.get(duel.id) !== duel) return;
    const first = players[duel.playerIds[0]];
    const second = players[duel.playerIds[1]];
    const winner = !first ? second
      : !second ? first
        : first.hp === second.hp ? null
          : first.hp > second.hp ? first : second;
    finishDuel(duel, winner, "timeout");
  }, duelDurationMs);
  return duel;
}


function distanceToSegmentSquared(x, y, startX, startY, endX, endY) {
  const dx = endX - startX;
  const dy = endY - startY;
  const lengthSquared = dx * dx + dy * dy;
  const progress = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared));
  const offsetX = x - (startX + progress * dx);
  const offsetY = y - (startY + progress * dy);
  return offsetX * offsetX + offsetY * offsetY;
}

function addExperience(player, amount) {
  player.xp += amount;
  while (player.xp >= player.level * 100) {
    player.level++;
    player.skillPoints++;
    player.hp = maxHpFor(player);
  }
  unlockEligibleAchievements(player);
}

function collectOrbForPlayer(player, orbIndex, emitOrbList = true) {
  if (orbIndex < 0 || orbIndex >= orbs.length) return false;
  const [orb] = orbs.splice(orbIndex, 1);
  player.score += 10;
  addExperience(player, 10);
  saveAccountProgress(player);
  io.emit("orbCollected", orb.id);
  if (emitOrbList) io.emit("orbs", orbs);
  setTimeout(() => {
    orbs.push(createOrb());
    io.emit("orbs", orbs);
  }, 2500);
  return true;
}

function updateTemporaryBuffs(now) {
  let changed = false;
  for (const player of Object.values(players)) {
    if (player.activeBuff && now >= player.buffEndTime) {
      player.activeBuff = null;
      player.buffEndTime = 0;
      changed = true;
    }
  }
  return changed;
}

function updateWeatherZones(now) {
  const elapsed = Math.min(0.25, Math.max(0, (now - weatherUpdatedAt) / 1000));
  weatherUpdatedAt = now;
  for (const zone of weatherZones) {
    zone.x += zone.vx * elapsed;
    zone.y += zone.vy * elapsed;
    if (zone.x < zone.radius) {
      zone.x = zone.radius + (zone.radius - zone.x);
      zone.vx = Math.abs(zone.vx);
    } else if (zone.x > arenaSize - zone.radius) {
      zone.x = arenaSize - zone.radius - (zone.x - (arenaSize - zone.radius));
      zone.vx = -Math.abs(zone.vx);
    }
    if (zone.y < zone.radius) {
      zone.y = zone.radius + (zone.radius - zone.y);
      zone.vy = Math.abs(zone.vy);
    } else if (zone.y > arenaSize - zone.radius) {
      zone.y = arenaSize - zone.radius - (zone.y - (arenaSize - zone.radius));
      zone.vy = -Math.abs(zone.vy);
    }
  }
}

function regenerateInSanctuary(elapsedSeconds) {
  if (elapsedSeconds <= 0) return;
  for (const player of Object.values(players)) {
    if ((player.isBot && player.botRespawnAt > Date.now())
      || !isPlayerInWeatherZone(player, "sanctuary") || player.hp >= maxHpFor(player)) continue;
    player.hp = Math.min(maxHpFor(player), player.hp + 5 * elapsedSeconds);
  }
}

function regenerateInSafeZone(elapsedSeconds) {
  if (elapsedSeconds <= 0) return;
  for (const player of Object.values(players)) {
    if ((player.isBot && player.botRespawnAt > Date.now())
      || !isPlayerInSafeZone(player) || player.hp >= maxHpFor(player)) continue;
    player.hp = Math.min(maxHpFor(player), player.hp + 10 * elapsedSeconds);
  }
}

function updateMagnetOrbs() {
  const magnetPlayers = Object.values(players)
    .filter((player) => hasActiveBuff(player, "magnet"));
  if (magnetPlayers.length === 0) return;

  let changed = false;
  for (let orbIndex = orbs.length - 1; orbIndex >= 0; orbIndex--) {
    const orb = orbs[orbIndex];
    let nearestPlayer = null;
    let nearestDistance = Infinity;
    for (const player of magnetPlayers) {
      const distance = Math.hypot(player.x - orb.x, player.y - orb.y);
      if (distance <= 450 && distance < nearestDistance) {
        nearestPlayer = player;
        nearestDistance = distance;
      }
    }
    if (!nearestPlayer) continue;

    if (nearestDistance <= 55) {
      collectOrbForPlayer(nearestPlayer, orbIndex, false);
      changed = true;
      continue;
    }

    const pullDistance = Math.min(16, nearestDistance - 40);
    orb.x += (nearestPlayer.x - orb.x) / nearestDistance * pullDistance;
    orb.y += (nearestPlayer.y - orb.y) / nearestDistance * pullDistance;
    changed = true;
  }
  if (changed) io.emit("orbs", orbs);
}

function consumeShield(player) {
  player.activeBuff = null;
  player.buffEndTime = 0;
  io.emit("players", Object.values(players));
}

function worldBossSnapshot() {
  if (!worldBoss) return null;
  return {
    id: worldBoss.id,
    name: worldBoss.name,
    x: worldBoss.x,
    y: worldBoss.y,
    hp: worldBoss.hp,
    maxHp: worldBoss.maxHp,
    radius: worldBoss.radius,
    attackRadius: worldBoss.attackRadius,
    nextAttackAt: worldBoss.nextAttackAt,
  };
}

function spawnWorldBoss(now) {
  worldBoss = {
    id: `world-boss-${++nextWorldBossId}`,
    name: "Colosse d'Obsidienne",
    x: arenaSize / 2,
    y: arenaSize / 2,
    hp: 1000,
    maxHp: 1000,
    radius: 70,
    attackRadius: worldBossAttackRadius,
    nextAttackAt: now + worldBossAttackIntervalMs,
    attackTelegraphed: false,
    participants: new Map(),
  };
  io.emit("worldBoss", worldBossSnapshot());
  io.emit("chatBroadcast", {
    pseudo: "Arène",
    text: "Le Colosse d'Obsidienne apparaît au centre de l'arène !",
    color: "#bd63ff",
  });
}

function defeatWorldBoss(boss) {
  const participants = [...boss.participants.values()]
    .sort((a, b) => b.damage - a.damage);
  const topAttacker = participants[0] ?? null;
  for (const participant of participants) {
    incrementPlayerStat(participant.player, "bossKills");
    addExperience(participant.player, 300);
    if (participant === topAttacker) addExperience(participant.player, 500);
    saveAccountProgress(participant.player);
  }

  worldBoss = null;
  nextWorldBossSpawnAt = Date.now() + worldBossSpawnIntervalMs;
  io.emit("worldBoss", null);
  io.emit("worldBossDefeated", {
    id: boss.id,
    participants: participants.map(({ id, pseudo, damage }) => ({ id, pseudo, damage })),
    topAttackerId: topAttacker?.id ?? null,
  });
  io.emit("chatBroadcast", {
    pseudo: "Arène",
    text: "Le Colosse d'Obsidienne est vaincu ! Les participants reçoivent leur récompense.",
    color: "#ffd36b",
  });
  io.emit("players", Object.values(players));
}

function damageWorldBoss(attacker, damage) {
  if (!worldBoss) return;
  dismountForCombat(attacker);
  const boss = worldBoss;
  const participant = boss.participants.get(attacker.id) ?? {
    id: attacker.id,
    pseudo: attacker.pseudo,
    player: attacker,
    damage: 0,
  };
  participant.player = attacker;
  participant.damage += damage;
  boss.participants.set(attacker.id, participant);
  boss.hp = Math.max(0, boss.hp - damage);
  io.emit("worldBossDamaged", {
    id: boss.id,
    attackerId: attacker.id,
    damage,
    hp: boss.hp,
    maxHp: boss.maxHp,
  });
  io.emit("worldBoss", worldBossSnapshot());
  if (boss.hp === 0) defeatWorldBoss(boss);
}

function updateWorldBoss(now) {
  if (!worldBoss) {
    if (now < nextWorldBossSpawnAt) return;
    nextWorldBossSpawnAt = now + worldBossSpawnIntervalMs;
    if (Object.keys(players).length > 0) spawnWorldBoss(now);
    return;
  }

  if (!worldBoss.attackTelegraphed
    && now >= worldBoss.nextAttackAt - worldBossTelegraphMs) {
    worldBoss.attackTelegraphed = true;
    io.emit("worldBossTelegraph", {
      id: worldBoss.id,
      x: worldBoss.x,
      y: worldBoss.y,
      radius: worldBoss.attackRadius,
      impactAt: worldBoss.nextAttackAt,
      durationMs: worldBossTelegraphMs,
    });
  }
  if (now < worldBoss.nextAttackAt) return;

  const boss = worldBoss;
  const affectedPlayerIds = [];
  for (const target of Object.values(players)) {
    if (target.hp <= 0 || getPlayerDuel(target) || isPlayerInSafeZone(target)) continue;
    if (Math.hypot(target.x - boss.x, target.y - boss.y) > boss.attackRadius) continue;
    if (hasActiveBuff(target, "shield", now)) {
      consumeShield(target);
      affectedPlayerIds.push(target.id);
      continue;
    }
    if (now < (target.invulnerableUntil ?? 0)) continue;

    const damage = hasUnlockedSkill(target, "heavy-armor")
      ? Math.round(worldBossAttackDamage * 0.75)
      : worldBossAttackDamage;
    dismountForCombat(target, now);
    target.hp = Math.max(0, target.hp - damage);
    const defeated = target.hp === 0;
    if (defeated) {
      incrementPlayerStat(target, "deaths");
      target.killStreak = 0;
      target.bounty = 0;
      if (target.isBot) {
        target.botRespawnAt = Date.now() + 3000;
      } else {
        Object.assign(target, randomPlayerPosition(), { hp: maxHpFor(target) });
      }
    }
    saveAccountProgress(target);
    affectedPlayerIds.push(target.id);
    io.emit("playerDamaged", {
      attackerId: boss.id,
      targetId: target.id,
      damage,
      source: "worldBoss",
      targetHp: target.hp,
      targetXp: target.xp,
      targetLevel: target.level,
      targetX: target.x,
      targetY: target.y,
      defeated,
    });
  }

  io.emit("worldBossAttack", {
    id: boss.id,
    x: boss.x,
    y: boss.y,
    radius: boss.attackRadius,
    damage: worldBossAttackDamage,
    affectedPlayerIds,
  });
  boss.nextAttackAt += worldBossAttackIntervalMs;
  boss.attackTelegraphed = false;
}

function getClassSkill(player, skillId) {
  const playerClass = CLASSES[player.playerClass];
  if (!playerClass || typeof skillId !== "string") return null;
  for (const branch of Object.values(playerClass.branches)) {
    const skill = branch.skills.find((entry) => entry.id === skillId);
    if (skill) return skill;
  }
  return null;
}

function applySkillEffect(player, skill, x, y, angle, cooldownMs) {
  const effect = skill.effect;
  const requestedCastX = skill.id === "teleportation" || skill.id === "meteor" ? x : player.x;
  const requestedCastY = skill.id === "teleportation" || skill.id === "meteor" ? y : player.y;
  const castPosition = constrainPlayerPosition(player, requestedCastX, requestedCastY);
  const { x: castX, y: castY } = castPosition;
  const radius = effect.repelNearby || effect.stunNearby ? 220
    : effect.explosiveProjectile || effect.slamOnLanding ? 160
      : effect.maxTargets ? 500 : 0;
  const targets = Object.values(players)
    .filter((target) => target.id !== player.id
      && canPlayersFight(player, target)
      && radius > 0
      && Math.hypot(target.x - castX, target.y - castY) <= radius)
    .sort((a, b) => Math.hypot(a.x - castX, a.y - castY) - Math.hypot(b.x - castX, b.y - castY));
  const projectileTargets = skill.id === "dagger-throw"
    ? Object.values(players)
      .filter((target) => target.id !== player.id
        && canPlayersFight(player, target)
        && distanceToSegmentSquared(target.x, target.y, player.x, player.y,
          player.x + Math.cos(angle) * 500, player.y + Math.sin(angle) * 500) <= 24 ** 2)
      .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))
      .slice(0, 1)
    : [];
  const limitedTargets = effect.maxTargets ? targets.slice(0, effect.maxTargets) : targets;
  if (projectileTargets.length) limitedTargets.push(...projectileTargets);
  const damage = effect.repelNearby ? 15
    : effect.slamOnLanding || effect.explosiveProjectile ? 35
      : effect.maxTargets || effect.projectileSpeed ? 20
        : 0;
  const knockback = effect.repelNearby ? 150
    : effect.slamOnLanding || effect.explosiveProjectile ? 90
      : effect.projectileSpeed ? 45 : 0;
  const visualX = skill.id === "dagger-throw" ? x : castX;
  const visualY = skill.id === "dagger-throw" ? y : castY;

  if (effect.reflectNextDash) player.mirrorShieldUntil = Date.now() + 3000;
  if (effect.durationSeconds && skill.id === "invisibility") {
    player.invisibleUntil = Date.now() + effect.durationSeconds * 1000;
  }
  if (effect.instantDash) {
    Object.assign(player, castPosition);
    player.dashCooldownUntil = 0;
  }
  if (effect.dashCount) {
    player.tripleDashUntil = Date.now() + 4000;
    player.tripleDashCharges = effect.dashCount;
    player.dashCooldownUntil = 0;
  }
  if (effect.durationSeconds && skill.id === "invulnerability") {
    player.invulnerableUntil = Date.now() + effect.durationSeconds * 1000;
  }
  if (effect.leapToCursor) {
    Object.assign(player, castPosition);
  }
  if (effect.restoreHp) player.hp = maxHpFor(player);
  if (skill.id === "distortion") {
    for (const target of targets) target.slowedUntil = Date.now() + 2500;
  }
  if (skill.id === "shockwave") {
    for (const target of targets) target.stunnedUntil = Date.now() + 600;
  }
  if (skill.id === "rewind") {
    const snapshot = player.positionHistory.find((entry) => Date.now() - entry.at >= 3000)
      ?? player.positionHistory[0];
    if (snapshot) {
      Object.assign(player, constrainPlayerPosition(player, snapshot.x, snapshot.y));
      player.hp = snapshot.hp;
    }
  }

  for (const target of new Set(limitedTargets)) {
    if (damage > 0) emitPlayerDamage(player, target, damage, "skill", knockback);
  }

  saveAccountProgress(player);
  io.emit("skillEffect", {
    playerId: player.id,
    playerClass: player.playerClass,
    skillId: skill.id,
    playerX: player.x,
    playerY: player.y,
    playerHp: player.hp,
    x: visualX,
    y: visualY,
    angle,
    radius,
    damage,
    cooldownMs,
    affectedPlayerIds: limitedTargets.map((target) => target.id),
    effect: {
      invisibleUntil: player.invisibleUntil ?? 0,
      invulnerableUntil: player.invulnerableUntil ?? 0,
      mirrorShieldUntil: player.mirrorShieldUntil ?? 0,
      tripleDashUntil: player.tripleDashUntil ?? 0,
      tripleDashCharges: player.tripleDashCharges,
    },
  });
  io.emit("players", Object.values(players));
}

function emitPlayerDamage(attacker, target, damage, source, knockbackDistance) {
  if (target.hp <= 0 || !canPlayersFight(attacker, target)) return;
  const now = Date.now();
  if (hasActiveBuff(target, "shield", now)) {
    consumeShield(target);
    return;
  }
  if (now < (target.invulnerableUntil ?? 0)) return;

  let appliedDamage = damage;
  let critical = false;
  if (hasUnlockedSkill(target, "heavy-armor")) appliedDamage = Math.round(appliedDamage * 0.75);
  if (source === "dash" && hasUnlockedSkill(attacker, "overcharge")) appliedDamage += 10;
  if (source === "dash" && hasActiveBuff(attacker, "giant", now)) appliedDamage += 15;
  if (hasUnlockedSkill(attacker, "critical-strike")) {
    const angleToAttacker = Math.atan2(attacker.y - target.y, attacker.x - target.x);
    if (Math.cos(angleToAttacker - target.angle) < -0.5) {
      appliedDamage = Math.round(appliedDamage * 1.5);
      critical = true;
    }
  }

  let knockbackX = target.x - attacker.x;
  let knockbackY = target.y - attacker.y;
  let knockbackLength = Math.hypot(knockbackX, knockbackY);
  if (knockbackLength === 0) {
    knockbackX = 1;
    knockbackLength = 1;
  }
  const targetPosition = constrainPlayerPosition(
    target,
    target.x + knockbackX / knockbackLength * knockbackDistance,
    target.y + knockbackY / knockbackLength * knockbackDistance,
  );
  Object.assign(target, targetPosition);
  dismountForCombat(attacker, now);
  dismountForCombat(target, now);
  target.hp = Math.max(0, target.hp - appliedDamage);

  const defeated = target.hp === 0;
  const duel = getPlayerDuel(attacker);
  const duelWinner = duel && duel === getPlayerDuel(target) ? duel : null;
  if (defeated) {
    incrementPlayerStat(target, "deaths");
    incrementPlayerStat(attacker, "kills");
    const claimedBounty = target.bounty ?? 0;
    target.killStreak = 0;
    target.bounty = 0;
    if (target.isBot) {
      target.botRespawnAt = Date.now() + 3000;
    } else {
      Object.assign(target, randomPlayerPosition(target.duelId), { hp: maxHpFor(target) });
    }
    attacker.score += 100;
    attacker.gold += 25;
    addExperience(attacker, 50);
    attacker.killStreak = (attacker.killStreak ?? 0) + 1;
    attacker.bounty = attacker.killStreak >= 3 ? attacker.killStreak * 50 : 0;
    if (claimedBounty > 0) {
      addExperience(attacker, claimedBounty);
      io.emit("chatBroadcast", {
        pseudo: "Arène",
        text: `${attacker.pseudo} récupère la prime de ${target.pseudo} : +${claimedBounty} XP !`,
        color: "#ffd36b",
      });
    }
    if (hasUnlockedSkill(attacker, "bloodthirst")) {
      attacker.hp = Math.min(maxHpFor(attacker), attacker.hp + 15);
    }
  }

  saveAccountProgress(attacker);
  saveAccountProgress(target);
  io.emit("playerDamaged", {
    attackerId: attacker.id,
    targetId: target.id,
    damage: appliedDamage,
    critical,
    source,
    targetHp: target.hp,
    targetXp: target.xp,
    targetLevel: target.level,
    targetX: target.x,
    targetY: target.y,
    attackerHp: attacker.hp,
    attackerXp: attacker.xp,
    attackerLevel: attacker.level,
    attackerDashReady: source === "dash",
    defeated,
  });
  if (defeated && duelWinner) finishDuel(duelWinner, attacker, "knockout");
}

function reciprocalDashesMeet(first, second) {
  return distanceToSegmentSquared(
    first.startX,
    first.startY,
    second.startX,
    second.startY,
    second.endX,
    second.endY,
  ) <= 28 ** 2
    && distanceToSegmentSquared(
      second.startX,
      second.startY,
      first.startX,
      first.startY,
      first.endX,
      first.endY,
    ) <= 28 ** 2;
}

function resolveDashClash(firstPlayer, firstDash, secondPlayer, secondDash) {
  firstDash.clashed = true;
  secondDash.clashed = true;
  firstPlayer.activeDashes = firstPlayer.activeDashes.filter((dash) => dash !== firstDash);
  secondPlayer.activeDashes = secondPlayer.activeDashes.filter((dash) => dash !== secondDash);

  const dx = secondDash.startX - firstDash.startX;
  const dy = secondDash.startY - firstDash.startY;
  const distance = Math.hypot(dx, dy) || 1;
  const centerX = (firstDash.startX + secondDash.startX) / 2;
  const centerY = (firstDash.startY + secondDash.startY) / 2;
  const firstPosition = {
    ...constrainPlayerPosition(firstPlayer, centerX - dx / distance * 48, centerY - dy / distance * 48),
  };
  const secondPosition = {
    ...constrainPlayerPosition(secondPlayer, centerX + dx / distance * 48, centerY + dy / distance * 48),
  };
  Object.assign(firstPlayer, firstPosition);
  Object.assign(secondPlayer, secondPosition);

  io.emit("dashClash", {
    playerIds: [firstPlayer.id, secondPlayer.id],
    x: centerX,
    y: centerY,
    positions: {
      [firstPlayer.id]: firstPosition,
      [secondPlayer.id]: secondPosition,
    },
  });
}

function resolveChestHits(attacker, dash) {
  const widthMultiplier = hasActiveBuff(attacker, "giant") ? 1.5 : 1;
  let chestChanged = false;
  for (let index = chests.length - 1; index >= 0; index--) {
    const chest = chests[index];
    if (distanceToSegmentSquared(
      chest.x,
      chest.y,
      dash.startX,
      dash.startY,
      dash.endX,
      dash.endY,
    ) > (chest.radius + 6 * widthMultiplier) ** 2) continue;

    chest.hp--;
    chestChanged = true;
    dismountForCombat(attacker);
    if (chest.hp > 0) continue;

    chests.splice(index, 1);
    incrementPlayerStat(attacker, "chestsOpened");
    attacker.gold += 15;
    attacker.activeBuff = chestBuffs[Math.floor(Math.random() * chestBuffs.length)];
    attacker.buffEndTime = Date.now() + chestBuffDurationMs;
    setTimeout(() => {
      if (chests.length >= maxChests) return;
      chests.push(createChest());
      emitChests();
    }, chestRespawnDelayMs);
  }
  if (chestChanged) {
    saveAccountProgress(attacker);
    emitChests();
    io.emit("players", Object.values(players));
  }
}

function resolveDashHit(attacker, dash) {
  const now = Date.now();
  const giantDash = hasActiveBuff(attacker, "giant", now);
  for (const target of Object.values(players)) {
    const hitRadius = (hasUnlockedSkill(target, "heavy-impact") ? 28 : 22)
      * (giantDash ? 1.5 : 1);
    if (target.id === attacker.id
      || !canPlayersFight(attacker, target)
      || distanceToSegmentSquared(
        target.x,
        target.y,
        dash.startX,
        dash.startY,
        dash.endX,
        dash.endY,
      ) > hitRadius ** 2) continue;

    if (target.mirrorShieldUntil > now) {
      target.mirrorShieldUntil = 0;
      attacker.stunnedUntil = now + 800;
      dash.clashed = true;
      for (const activeDash of attacker.activeDashes) activeDash.clashed = true;
      attacker.activeDashes.length = 0;
      io.emit("mirrorShieldTriggered", {
        attackerId: attacker.id,
        targetId: target.id,
        stunDurationMs: 800,
      });
      return;
    }

    attacker.dashCooldownUntil = 0;
    const knockback = (CLASSES[attacker.playerClass].stats.knockbackMultiplier ?? 1) * 80;
    emitPlayerDamage(attacker, target, 25 + attacker.level * 2, "dash", knockback);
  }

  if (worldBoss
    && distanceToSegmentSquared(
      worldBoss.x,
      worldBoss.y,
      dash.startX,
      dash.startY,
      dash.endX,
      dash.endY,
    ) <= (worldBoss.radius + 22 * (giantDash ? 1.5 : 1)) ** 2) {
    const damage = 25 + attacker.level * 2
      + (hasUnlockedSkill(attacker, "overcharge") ? 10 : 0)
      + (giantDash ? 15 : 0);
    damageWorldBoss(attacker, damage);
  }

  resolveChestHits(attacker, dash);
}

io.use(async (socket, next) => {
  try {
    if (socket.handshake.auth?.spectator === true) {
      socket.data.spectator = true;
      next();
      return;
    }

    const requestedPseudo = socket.handshake.auth?.pseudo ?? socket.handshake.query?.pseudo;
    const pseudo = sanitizePseudo(requestedPseudo);
    const pin = socket.handshake.auth?.pin ?? socket.handshake.query?.pin;
    const requestedClass = socket.handshake.auth?.playerClass ?? socket.handshake.query?.playerClass ?? "assassin";
    if (typeof requestedClass !== "string" || !Object.hasOwn(CLASSES, requestedClass)) {
      next(new Error("Classe de joueur inconnue."));
      return;
    }

    if (pin !== undefined && (typeof pin !== "string" || !/^\d{4}$/.test(pin))) {
      next(new Error("Le PIN doit contenir exactement 4 chiffres."));
      return;
    }

    let account = accounts[pseudo] ?? await loadPlayer(pseudo, pin);
    if (account && pin !== account.pin) {
      next(new Error("PIN incorrect pour ce pseudo."));
      return;
    }

    if (account) accounts[pseudo] = account;

    if (account) {
      account.gold = Number.isSafeInteger(account.gold) && account.gold >= 0 ? account.gold : 0;
      account.stats = normalizePlayerStats(account.stats);
      account.achievements = normalizeAchievements(account.achievements);
      account.ownedSkins = [...new Set([
        "default",
        ...(Array.isArray(account.ownedSkins) ? account.ownedSkins : []),
      ])].filter((id) => Object.hasOwn(SKINS, id));
      account.equippedSkin = account.ownedSkins.includes(account.equippedSkin)
        ? account.equippedSkin
        : "default";
      account.ownedMounts = [...new Set(
        (Array.isArray(account.ownedMounts) ? account.ownedMounts : [])
          .filter((id) => Object.hasOwn(MOUNTS, id)),
      )];
      account.equippedMount = account.ownedMounts.includes(account.equippedMount)
        ? account.equippedMount
        : null;
    }

    if (!account && pin !== undefined) {
      account = {
        pseudo,
        pin,
        score: 0,
        xp: 0,
        level: 1,
        color: randomColor(),
        playerClass: requestedClass,
        skillPoints: 0,
        unlockedSkills: [],
        clanTag: "",
        gold: 0,
        ownedSkins: ["default"],
        equippedSkin: "default",
        ownedMounts: [],
        equippedMount: null,
        stats: normalizePlayerStats(),
        achievements: [],
      };
      const { pseudo: accountPseudo, pin: accountPin, ...playerData } = account;
      await savePlayer(accountPseudo, accountPin, playerData);
      accounts[pseudo] = account;
    }

    socket.data.pseudo = pseudo;
    socket.data.playerClass = account?.playerClass ?? requestedClass;
    socket.data.clanTag = account?.clanTag ?? "";
    next();
  } catch (error) {
    next(error);
  }
});

io.on("connection", (socket) => {
  if (socket.data.spectator) {
    socket.emit("orbs", orbs);
    socket.emit("chests", chestSnapshot());
    socket.emit("weatherZones", weatherZoneSnapshot());
    return;
  }

  const pseudo = socket.data.pseudo;
  const account = accounts[pseudo];
  const playerClass = account?.playerClass ?? socket.data.playerClass ?? "assassin";
  const position = randomPlayerPosition();

  players[socket.id] = {
    id: socket.id,
    pseudo,
    ...position,
    angle: 0,
    hp: CLASSES[playerClass].stats.hp,
    score: account?.score ?? 0,
    xp: account?.xp ?? 0,
    level: account?.level ?? 1,
    playerClass,
    skillPoints: account?.skillPoints ?? 0,
    unlockedSkills: [...(account?.unlockedSkills ?? [])],
    clanTag: account?.clanTag ?? socket.data.clanTag ?? "",
    color: account?.color ?? randomColor(),
    gold: account?.gold ?? 0,
    ownedSkins: [...(account?.ownedSkins ?? ["default"])],
    equippedSkin: account?.equippedSkin ?? "default",
    ownedMounts: [...(account?.ownedMounts ?? [])],
    equippedMount: account?.equippedMount ?? null,
    stats: normalizePlayerStats(account?.stats),
    achievements: normalizeAchievements(account?.achievements),
    isMounted: false,
    moveSpeedMultiplier: 1,
    mountDisabledUntil: 0,
    killStreak: 0,
    bounty: 0,
    activeBuff: null,
    buffEndTime: 0,
    lastDashId: 0,
    dashCooldownUntil: 0,
    enemyContactCooldownUntil: 0,
    duelId: null,
    duelChallengeCooldownUntil: 0,
    stunnedUntil: 0,
    mirrorShieldUntil: 0,
    tripleDashUntil: 0,
    tripleDashCharges: 0,
    skillCooldowns: Object.create(null),
    activeDashes: [],
    positionHistory: [],
  };
  // Keep the session privilege out of the public player snapshots.
  Object.defineProperty(players[socket.id], "isAdmin", { value: false, writable: true });
  unlockEligibleAchievements(players[socket.id]);
  socket.emit("orbs", orbs);
  socket.emit("chests", chestSnapshot());
  socket.emit("weatherZones", weatherZoneSnapshot());
  socket.emit("worldBoss", worldBossSnapshot());
  let lastChatMessageAt = -Infinity;

  socket.on("chatMessage", (message) => {
    const rawText = typeof message === "string" ? message : message?.text;
    if (typeof rawText !== "string") return;
    const text = Array.from(rawText.replace(/[\u0000-\u001f\u007f]/g, " ").trim())
      .slice(0, 80)
      .join("");
    if (!text) return;

    const now = Date.now();
    if (now - lastChatMessageAt < 1000) return;
    lastChatMessageAt = now;

    const player = players[socket.id];
    if (!player) return;
    if (handleAdminChatCommand(socket, player, text.split(/\s+/))) return;
    io.emit("chatBroadcast", { pseudo: player.pseudo, text, color: player.color });
  });

  socket.on("setClan", (requestedTag) => {
    const player = players[socket.id];
    if (!player || typeof requestedTag !== "string") return;
    player.clanTag = requestedTag.replace(/[^a-z]/gi, "").toUpperCase().slice(0, 3);
    const account = accounts[player.pseudo];
    if (account) account.clanTag = player.clanTag;
    io.emit("players", Object.values(players));
  });

  socket.on("buyCosmetic", (request) => {
    const player = players[socket.id];
    const { type, id } = request ?? {};
    const catalog = type === "skin" ? SKINS : type === "mount" ? MOUNTS : null;
    if (!player || typeof id !== "string" || !catalog || !Object.hasOwn(catalog, id)) {
      socket.emit("cosmeticPurchaseRejected", { type, id, reason: "unknown-cosmetic" });
      return;
    }

    const item = catalog[id];
    const owned = type === "skin" ? player.ownedSkins : player.ownedMounts;
    if (!owned.includes(id)) {
      if (player.gold < item.gold) {
        socket.emit("cosmeticPurchaseRejected", { type, id, reason: "insufficient-gold" });
        return;
      }
      player.gold -= item.gold;
      owned.push(id);
    }

    if (type === "skin") {
      player.equippedSkin = id;
    } else {
      player.equippedMount = id;
      player.isMounted = false;
      player.moveSpeedMultiplier = 1;
    }
    saveAccountProgress(player);
    socket.emit("cosmeticPurchaseResult", { type, id, gold: player.gold });
    io.emit("players", Object.values(players));
  });

  socket.on("toggleMount", () => {
    const player = players[socket.id];
    if (!player) return;
    if (player.isMounted) {
      player.isMounted = false;
      player.moveSpeedMultiplier = 1;
    } else if (Date.now() < player.mountDisabledUntil) {
      socket.emit("mountRejected", { reason: "combat", availableAt: player.mountDisabledUntil });
      return;
    } else if (!player.equippedMount || !player.ownedMounts.includes(player.equippedMount)) {
      socket.emit("mountRejected", { reason: "no-mount" });
      return;
    } else {
      player.isMounted = true;
      player.moveSpeedMultiplier = 1.5;
    }
    io.emit("players", Object.values(players));
  });

  socket.on("challengeDuel", (targetId) => {
    const challenger = players[socket.id];
    const target = typeof targetId === "string" ? players[targetId] : null;
    const now = Date.now();
    if (!challenger || !target || challenger.id === target.id) {
      socket.emit("duelRejected", { reason: "player-unavailable" });
      return;
    }
    if (getPlayerDuel(challenger) || getPlayerDuel(target)) {
      socket.emit("duelRejected", { reason: "already-in-duel" });
      return;
    }
    if (challenger.duelChallengeCooldownUntil > now || duelInvitations.has(target.id)) {
      socket.emit("duelRejected", { reason: "invitation-pending" });
      return;
    }

    const invitation = {
      challengerId: challenger.id,
      targetId: target.id,
      expiresAt: now + duelInvitationDurationMs,
    };
    challenger.duelChallengeCooldownUntil = now + 1000;
    duelInvitations.set(target.id, invitation);
    socket.emit("duelInvitationSent", { targetId: target.id });
    io.to(target.id).emit("duelInvitation", {
      challengerId: challenger.id,
      challengerPseudo: challenger.pseudo,
      expiresAt: invitation.expiresAt,
    });
    setTimeout(() => {
      if (duelInvitations.get(target.id) !== invitation) return;
      duelInvitations.delete(target.id);
      io.to(challenger.id).emit("duelInvitationExpired", { targetId: target.id });
    }, duelInvitationDurationMs);
  });

  socket.on("acceptDuel", (challengerId) => {
    const target = players[socket.id];
    const invitation = duelInvitations.get(socket.id);
    const challenger = typeof challengerId === "string" ? players[challengerId] : null;
    if (!target || !invitation || invitation.challengerId !== challengerId
      || invitation.expiresAt <= Date.now() || !challenger) {
      duelInvitations.delete(socket.id);
      socket.emit("duelRejected", { reason: "invitation-expired" });
      return;
    }
    duelInvitations.delete(socket.id);
    const result = createDuel(challenger, target);
    if (typeof result === "string") {
      socket.emit("duelRejected", { reason: result });
      io.to(challenger.id).emit("duelRejected", { reason: result });
      return;
    }
    socket.emit("duelAccepted", { id: result.id, challengerId });
  });

  socket.on("move", (state) => {
    if (!state || !isCoordinate(state.x) || !isCoordinate(state.y) || !Number.isFinite(state.angle)) return;
    const player = players[socket.id];
    if (!player) return;
    if (Date.now() < player.stunnedUntil) return;
    const position = constrainPlayerPosition(player, state.x, state.y);
    player.x = position.x;
    player.y = position.y;
    player.angle = state.angle;
    const now = Date.now();
    player.positionHistory.push({ x: player.x, y: player.y, hp: player.hp, at: now });
    player.positionHistory = player.positionHistory.filter((entry) => now - entry.at <= 3500);
  });

  socket.on("enemyContact", () => {
    const player = players[socket.id];
    const now = Date.now();
    if (!player || getPlayerDuel(player) || isPlayerInSafeZone(player)
      || now < player.enemyContactCooldownUntil) return;
    if (now < (player.invulnerableUntil ?? 0)) return;
    if (hasActiveBuff(player, "shield", now)) {
      player.enemyContactCooldownUntil = now + enemyContactCooldownMs;
      consumeShield(player);
      return;
    }

    player.enemyContactCooldownUntil = now + enemyContactCooldownMs;
    dismountForCombat(player, now);
    const wasAlive = player.hp > 0;
    player.hp = Math.max(0, player.hp - enemyContactDamage);
    if (wasAlive && player.hp === 0) incrementPlayerStat(player, "deaths");
    saveAccountProgress(player);
    io.emit("playerDamaged", {
      attackerId: "enemy",
      targetId: player.id,
      damage: enemyContactDamage,
      source: "enemy",
      targetHp: player.hp,
      targetXp: player.xp,
      targetLevel: player.level,
      targetX: player.x,
      targetY: player.y,
      defeated: player.hp === 0,
    });
  });

  socket.on("dash", (dash) => {
    if (!dash
      || !Number.isSafeInteger(dash.id)
      || !isCoordinate(dash.startX)
      || !isCoordinate(dash.startY)
      || !isCoordinate(dash.endX)
      || !isCoordinate(dash.endY)) return;

    const attacker = players[socket.id];
    const now = Date.now();
    const hasTripleDash = attacker
      && now < attacker.tripleDashUntil
      && attacker.tripleDashCharges > 0;
    if (!attacker
      || now < attacker.stunnedUntil
      || dash.id <= attacker.lastDashId
      || (now < attacker.dashCooldownUntil && !hasTripleDash)) return;

    const startOffsetX = dash.startX - attacker.x;
    const startOffsetY = dash.startY - attacker.y;
    const dashLength = Math.hypot(dash.endX - dash.startX, dash.endY - dash.startY);
    const maxDashDistance = CLASSES[attacker.playerClass].stats.dashDistance
      * (hasActiveBuff(attacker, "giant", now) ? 1.5 : 1);
    if (startOffsetX * startOffsetX + startOffsetY * startOffsetY > 60 ** 2
      || dashLength > maxDashDistance + 4) return;

    const endPosition = constrainPlayerPosition(attacker, dash.endX, dash.endY);
    const acceptedDash = { ...dash, endX: endPosition.x, endY: endPosition.y };
    attacker.lastDashId = dash.id;
    if (hasTripleDash) {
      attacker.tripleDashCharges--;
      attacker.dashCooldownUntil = attacker.tripleDashCharges > 0 ? 0 : now + playerDashCooldownMs(attacker);
    } else {
      attacker.dashCooldownUntil = now + playerDashCooldownMs(attacker);
    }
    const activeDash = { ...acceptedDash, startedAt: now, clashed: false };
    attacker.activeDashes.push(activeDash);
    io.emit("dash", {
      id: socket.id,
      dashId: dash.id,
      startX: acceptedDash.startX,
      startY: acceptedDash.startY,
      endX: acceptedDash.endX,
      endY: acceptedDash.endY,
    });

    for (const target of Object.values(players)) {
      if (target.id === attacker.id || !canPlayersFight(attacker, target)) continue;
      const opposingDash = target.activeDashes.find((candidate) =>
        !candidate.clashed
        && now - candidate.startedAt <= dashClashWindowMs
        && reciprocalDashesMeet(activeDash, candidate));
      if (opposingDash) {
        resolveDashClash(attacker, activeDash, target, opposingDash);
        return;
      }
    }

    setTimeout(() => {
      attacker.activeDashes = attacker.activeDashes.filter((candidate) => candidate !== activeDash);
      if (!activeDash.clashed) resolveDashHit(attacker, activeDash);
    }, dashClashWindowMs);
  });

  socket.on("useAbility", (request) => {
    const player = players[socket.id];
    const skill = request?.skill;
    const definition = typeof skill === "string" && Object.hasOwn(skillDefinitions, skill)
      ? skillDefinitions[skill]
      : null;
    if (!player || !definition) {
      socket.emit("abilityRejected", { skill, reason: "unknown" });
      return;
    }

    const now = Date.now();
    if (player.level < definition.level || (player.skillCooldowns[skill] ?? 0) > now) {
      socket.emit("abilityRejected", { skill, reason: "unavailable" });
      return;
    }

    const cooldownMs = playerSkillCooldownMs(player, definition.cooldownMs);
    player.skillCooldowns[skill] = now + cooldownMs;
    if (skill === "mirrorShield") player.mirrorShieldUntil = now + definition.activeMs;
    if (skill === "tripleDash") {
      player.tripleDashUntil = now + definition.activeMs;
      player.tripleDashCharges = 3;
      player.dashCooldownUntil = 0;
    }
    io.emit("skillActivated", {
      playerId: socket.id,
      skill,
      x: player.x,
      y: player.y,
      cooldownMs,
      activeMs: definition.activeMs,
    });

    if (skill === "shockwave") {
      for (const target of Object.values(players)) {
        if (target.id === player.id
          || !canPlayersFight(player, target)
          || (target.x - player.x) ** 2 + (target.y - player.y) ** 2 > 220 ** 2) continue;
        emitPlayerDamage(player, target, 15, "shockwave", 150);
      }
    }
  });

  socket.on("unlockSkill", (skillId) => {
    const player = players[socket.id];
    const skill = player && getClassSkill(player, skillId);
    if (!player || !skill
      || player.level < skill.level
      || player.skillPoints < skill.skillPointCost
      || hasUnlockedSkill(player, skill.id)) {
      socket.emit("skillRejected", { skillId, reason: "unavailable" });
      return;
    }

    player.skillPoints -= skill.skillPointCost;
    player.unlockedSkills.push(skill.id);
    saveAccountProgress(player);
    socket.emit("skillUnlocked", {
      playerClass: player.playerClass,
      skillId: skill.id,
      skillPoints: player.skillPoints,
      unlockedSkills: [...player.unlockedSkills],
    });
    io.emit("players", Object.values(players));
  });

  socket.on("useSkill", (request) => {
    const player = players[socket.id];
    const skill = player && getClassSkill(player, request?.skillId);
    if (!player || !skill || skill.type !== "active"
      || !hasUnlockedSkill(player, skill.id)
      || !isCoordinate(request?.x)
      || !isCoordinate(request?.y)
      || !Number.isFinite(request?.angle)
      || Date.now() < player.stunnedUntil) {
      socket.emit("skillRejected", { skillId: request?.skillId, reason: "unavailable" });
      return;
    }

    const distance = Math.hypot(request.x - player.x, request.y - player.y);
    const maxCastDistance = skill.id === "teleportation" ? 250
      : skill.id === "meteor" ? 450
        : null;
    if (maxCastDistance !== null && distance > maxCastDistance) {
      socket.emit("skillRejected", { skillId: skill.id, reason: "out-of-range" });
      return;
    }

    const now = Date.now();
    if ((player.skillCooldowns[skill.id] ?? 0) > now) {
      socket.emit("skillRejected", { skillId: skill.id, reason: "cooldown" });
      return;
    }
    const cooldownMs = playerSkillCooldownMs(player, skill.cooldownSeconds * 1000);
    player.skillCooldowns[skill.id] = now + cooldownMs;
    applySkillEffect(player, skill, request.x, request.y, request.angle, cooldownMs);
  });

  socket.on("collectOrb", (orbId) => {
    if (typeof orbId !== "string") return;
    const player = players[socket.id];
    const orbIndex = orbs.findIndex((orb) => orb.id === orbId);
    if (!player || orbIndex === -1) return;

    const orb = orbs[orbIndex];
    if ((player.x - orb.x) ** 2 + (player.y - orb.y) ** 2 > 55 ** 2) return;
    collectOrbForPlayer(player, orbIndex);
  });

  socket.on("disconnect", () => {
    const player = players[socket.id];
    const duel = getPlayerDuel(player);
    if (duel) {
      const opponentId = duel.playerIds.find((id) => id !== socket.id);
      finishDuel(duel, players[opponentId], "forfeit");
    }
    for (const [targetId, invitation] of duelInvitations) {
      if (invitation.challengerId !== socket.id && targetId !== socket.id) continue;
      duelInvitations.delete(targetId);
      if (targetId !== socket.id) {
        io.to(targetId).emit("duelInvitationExpired", { challengerId: socket.id });
      } else {
        io.to(invitation.challengerId).emit("duelInvitationExpired", { targetId });
      }
    }
    delete players[socket.id];
    io.emit("players", Object.values(players));
  });
});

setInterval(() => {
  const now = Date.now();
  const elapsedSeconds = Math.min(0.2, Math.max(0, (now - lastServerTickAt) / 1000));
  lastServerTickAt = now;
  updateWeatherZones(now);
  updateTemporaryBuffs(now);
  updateMagnetOrbs();
  regenerateInSafeZone(elapsedSeconds);
  regenerateInSanctuary(elapsedSeconds);
  updateWorldBoss(now);
  updateBots(players, orbs, io, safeZone, emitPlayerDamage, {
    chests,
    weatherZones,
    worldBoss,
    handleChestHit: resolveChestHits,
    handleBossHit: damageWorldBoss,
  });
  if (now - lastWeatherBroadcastAt >= 100) {
    lastWeatherBroadcastAt = now;
    io.emit("weatherZones", weatherZoneSnapshot());
  }
  io.emit("players", Object.values(players));
}, 50);

httpServer.listen(port, () => {
  console.log(`Dash Slash server listening on port ${port}`);
});
