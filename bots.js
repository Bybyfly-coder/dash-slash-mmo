import { CLASSES } from "./classes.js";
import { MOUNTS, SKINS } from "./cosmetics.js";

const MAX_BOTS = 4;
const MIN_COMBATANTS = 5;
const UPDATE_INTERVAL_MS = 100;
const BOT_RESPAWN_MS = 3000;
const PLAYER_TARGET_RANGE = 500;
const DASH_TARGET_RANGE = 230;
const BOT_DASH_COOLDOWN_MS = 2800;
const BOT_PLAYER_REACTION_MS = 600;
const BOT_DASH_DAMAGE = 15;
const CHEST_TARGET_RANGE = 500;
const BOT_CLANS = ["FOX", "ZEN", "NOVA"];
const BOT_CHAT_MESSAGES = ["gg", "bien joué", "omg", "chaud le boss", "1v1 ?"];
const BOT_NAMES = [
  "Kairo",
  "Vex",
  "Luna",
  "Sora",
  "Zed",
  "Nyx",
  "Riven",
  "Astra",
  "Kael",
  "Mira",
  "Orin",
  "Echo",
  "Juno",
  "Rook",
  "Vale",
];
const BOT_CLASSES = ["assassin", "titan", "mageArcanique"];
const botStates = new Map();
let nextBotId = 0;
let nextBotDashId = 0;
let nextBotOrbId = 0;
let lastUpdateAt = 0;

function isInSafeZone(player, safeZone) {
  return (player.x - safeZone.x) ** 2 + (player.y - safeZone.y) ** 2
    <= safeZone.radius ** 2;
}

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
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

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function safeEdgePosition(safeZone) {
  const angle = Math.random() * Math.PI * 2;
  const distance = safeZone.radius + 24;
  return {
    x: Math.max(16, Math.min(2984, safeZone.x + Math.cos(angle) * distance)),
    y: Math.max(16, Math.min(2984, safeZone.y + Math.sin(angle) * distance)),
  };
}

function createBot(safeZone) {
  const playerClass = pickRandom(BOT_CLASSES);
  const classData = CLASSES[playerClass];
  const level = 1 + Math.floor(Math.random() * 3);
  const equippedSkin = pickRandom(Object.keys(SKINS));
  const equippedMount = Math.random() < 0.4 ? pickRandom(Object.keys(MOUNTS)) : null;
  const usedNames = new Set([...botStates.values()].map((bot) => bot.pseudo));
  const availableNames = BOT_NAMES.filter((name) => !usedNames.has(name));
  const id = `bot_${++nextBotId}`;
  const bot = {
    id,
    isBot: true,
    pseudo: pickRandom(availableNames.length ? availableNames : BOT_NAMES),
    ...safeEdgePosition(safeZone),
    angle: Math.random() * Math.PI * 2,
    hp: classData.stats.hp,
    score: 0,
    xp: (level - 1) * 100,
    level,
    playerClass,
    skillPoints: level - 1,
    unlockedSkills: [],
    clanTag: Math.random() < 0.45 ? pickRandom(BOT_CLANS) : "",
    color: classData.color,
    gold: 0,
    ownedSkins: [equippedSkin],
    equippedSkin,
    ownedMounts: equippedMount ? [equippedMount] : [],
    equippedMount,
    stats: { kills: 0, deaths: 0, bossKills: 0, duelsWon: 0, chestsOpened: 0 },
    achievements: [],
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
    stunnedUntil: 0,
    mirrorShieldUntil: 0,
    tripleDashUntil: 0,
    tripleDashCharges: 0,
    skillCooldowns: Object.create(null),
    activeDashes: [],
    positionHistory: [],
    botRespawnAt: 0,
    retreating: false,
    strafePhase: Math.random() * Math.PI * 2,
    strafeSpeed: 2 + Math.random() * 1.5,
    strafeAmount: 0.12 + Math.random() * 0.12,
    attackTargetId: null,
    attackReadyAt: 0,
    lastBotChatAt: 0,
    deathChatSent: false,
  };
  botStates.set(id, bot);
  return bot;
}

function resetBot(bot, safeZone) {
  Object.assign(bot, safeEdgePosition(safeZone), {
    angle: Math.random() * Math.PI * 2,
    hp: CLASSES[bot.playerClass].stats.hp,
    botRespawnAt: 0,
    retreating: false,
    isMounted: false,
    moveSpeedMultiplier: 1,
    mountDisabledUntil: 0,
    dashCooldownUntil: 0,
    lastDashId: 0,
    stunnedUntil: 0,
    activeDashes: [],
    attackTargetId: null,
    attackReadyAt: 0,
    killStreak: 0,
    bounty: 0,
    deathChatSent: false,
  });
}

function awardBotExperience(bot, amount) {
  bot.xp += amount;
  while (bot.level < 3 && bot.xp >= bot.level * 100) {
    bot.level++;
    bot.skillPoints++;
    bot.hp = CLASSES[bot.playerClass].stats.hp;
  }
}

function collectBotOrb(bot, orbs, orbIndex, io) {
  const [orb] = orbs.splice(orbIndex, 1);
  bot.score += 10;
  awardBotExperience(bot, 10);
  io.emit("orbCollected", orb.id);
  io.emit("orbs", orbs);

  setTimeout(() => {
    orbs.push({
      id: `bot-orb-${++nextBotOrbId}`,
      x: 40 + Math.random() * 2920,
      y: 40 + Math.random() * 2920,
    });
    io.emit("orbs", orbs);
  }, 2500);
}

function nearestOrb(bot, orbs, safeZone) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const orb of orbs) {
    if (isInSafeZone(orb, safeZone)) continue;
    const distance = distanceBetween(bot, orb);
    if (distance < nearestDistance) {
      nearest = orb;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function isEnemy(bot, candidate, safeZone) {
  return candidate.id !== bot.id
    && candidate.hp > 0
    && !isInSafeZone(candidate, safeZone)
    && !candidate.duelId
    && !(bot.clanTag && candidate.clanTag === bot.clanTag);
}

function nearestEnemyDistance(bot, players, safeZone) {
  let nearestDistance = Infinity;
  for (const candidate of Object.values(players)) {
    if (!isEnemy(bot, candidate, safeZone)) continue;
    nearestDistance = Math.min(nearestDistance, distanceBetween(bot, candidate));
  }
  return nearestDistance;
}

function nearestPlayer(bot, players, safeZone) {
  let nearest = null;
  let nearestDistance = PLAYER_TARGET_RANGE;
  for (const target of Object.values(players)) {
    if (!isEnemy(bot, target, safeZone)) continue;
    const distance = distanceBetween(bot, target);
    if (distance < nearestDistance) {
      nearest = target;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function recoveryTarget(bot, safeZone, weatherZones) {
  const targets = [
    { ...safeZone, type: "safe" },
    ...weatherZones
      .filter((zone) => zone.type === "sanctuary")
      .map((zone) => ({ ...zone, type: "sanctuary" })),
  ];
  return targets
    .map((target) => ({
      ...target,
      distance: distanceBetween(bot, target),
      distanceToReach: Math.max(0, distanceBetween(bot, target) - target.radius),
    }))
    .sort((a, b) => a.distanceToReach - b.distanceToReach)[0];
}

function nearestObjective(bot, chests, worldBoss) {
  const chest = chests
    .map((candidate) => ({ ...candidate, kind: "chest", distance: distanceBetween(bot, candidate) }))
    .filter((candidate) => candidate.distance <= CHEST_TARGET_RANGE)
    .sort((a, b) => a.distance - b.distance)[0];
  if (chest) return chest;
  if (worldBoss) return { ...worldBoss, kind: "boss", distance: distanceBetween(bot, worldBoss) };
  return null;
}

function moveBot(bot, target, deltaSeconds, safeZone) {
  let dx = target.x - bot.x;
  let dy = target.y - bot.y;
  let distance = Math.hypot(dx, dy);
  if (distance === 0) return;

  if (isInSafeZone(bot, safeZone) && !bot.retreating) {
    dx = bot.x - safeZone.x;
    dy = bot.y - safeZone.y;
    distance = Math.hypot(dx, dy);
    if (distance === 0) {
      dx = 1;
      distance = 1;
    }
    const escapeDistance = safeZone.radius + 18;
    bot.x = safeZone.x + dx / distance * escapeDistance;
    bot.y = safeZone.y + dy / distance * escapeDistance;
    return;
  }

  bot.strafePhase += deltaSeconds * bot.strafeSpeed;
  const strafe = Math.sin(bot.strafePhase) * bot.strafeAmount;
  const directionX = dx / distance - dy / distance * strafe;
  const directionY = dy / distance + dx / distance * strafe;
  const directionLength = Math.hypot(directionX, directionY);
  const speed = CLASSES[bot.playerClass].stats.speed * 0.8 * bot.moveSpeedMultiplier;
  const travelDistance = Math.min(distance, speed * deltaSeconds);
  const nextX = bot.x + directionX / directionLength * travelDistance;
  const nextY = bot.y + directionY / directionLength * travelDistance;
  const nextDistanceFromSafeCenter = Math.hypot(nextX - safeZone.x, nextY - safeZone.y);
  if (nextDistanceFromSafeCenter <= safeZone.radius && !bot.retreating) {
    const currentAngle = Math.atan2(bot.y - safeZone.y, bot.x - safeZone.x);
    const targetAngle = Math.atan2(target.y - safeZone.y, target.x - safeZone.x);
    const angleDifference = Math.atan2(
      Math.sin(targetAngle - currentAngle),
      Math.cos(targetAngle - currentAngle),
    );
    const direction = Math.sign(angleDifference) || 1;
    const nextAngle = currentAngle + direction * travelDistance / (safeZone.radius + 18);
    bot.x = safeZone.x + Math.cos(nextAngle) * (safeZone.radius + 18);
    bot.y = safeZone.y + Math.sin(nextAngle) * (safeZone.radius + 18);
    bot.angle = nextAngle + direction * Math.PI / 2;
    return;
  }
  bot.x = nextX;
  bot.y = nextY;
  bot.x = Math.max(16, Math.min(2984, bot.x));
  bot.y = Math.max(16, Math.min(2984, bot.y));
  bot.angle = Math.atan2(directionY, directionX);
}

function updateMountState(bot, players, safeZone, objective, now) {
  const enemyDistance = nearestEnemyDistance(bot, players, safeZone);
  const objectiveDistance = objective ? distanceBetween(bot, objective) : Infinity;
  const outOfCombat = enemyDistance > 400 && objectiveDistance > 400;
  bot.isMounted = Boolean(
    bot.equippedMount
      && now >= bot.mountDisabledUntil
      && outOfCombat,
  );
  bot.moveSpeedMultiplier = bot.isMounted ? 1.5 : 1;
}

function maybeSendBotChat(bot, io, now) {
  if (now - bot.lastBotChatAt < 45_000 || Math.random() > 0.35) return;
  bot.lastBotChatAt = now;
  io.emit("chatBroadcast", {
    pseudo: bot.pseudo,
    text: pickRandom(BOT_CHAT_MESSAGES),
    color: bot.color,
  });
}

function dashAtTarget(bot, target, players, io, handleHit, now, objectives) {
  const distance = distanceBetween(bot, target);
  if (distance > DASH_TARGET_RANGE) {
    if (bot.attackTargetId === target.id) {
      bot.attackTargetId = null;
      bot.attackReadyAt = 0;
    }
    return;
  }
  if (bot.attackTargetId !== target.id) {
    bot.attackTargetId = target.id;
    bot.attackReadyAt = now + (target.kind
      ? 200 + Math.random() * 200
      : BOT_PLAYER_REACTION_MS);
    return;
  }
  if (now < bot.attackReadyAt || now < bot.dashCooldownUntil) return;

  const classData = CLASSES[bot.playerClass];
  const startX = bot.x;
  const startY = bot.y;
  const dashLength = Math.min(classData.stats.dashDistance, distance + 16);
  const aimAngle = Math.atan2(target.y - startY, target.x - startX);
  const angle = aimAngle + (Math.random() * 50 - 25) * Math.PI / 180;
  const endX = Math.max(16, Math.min(2984, startX + Math.cos(angle) * dashLength));
  const endY = Math.max(16, Math.min(2984, startY + Math.sin(angle) * dashLength));
  const dashId = ++nextBotDashId;
  bot.lastDashId = dashId;
  bot.dashCooldownUntil = now + BOT_DASH_COOLDOWN_MS;
  bot.angle = angle;
  bot.x = endX;
  bot.y = endY;

  io.emit("dash", { id: bot.id, dashId, startX, startY, endX, endY });
  const dash = { startX, startY, endX, endY };
  const killsBefore = bot.stats.kills;
  for (const candidate of Object.values(players)) {
    if (!candidate || candidate.id === bot.id || candidate.hp <= 0) continue;
    if (distanceToSegmentSquared(candidate.x, candidate.y, startX, startY, endX, endY) > 22 ** 2) continue;
    handleHit(
      bot,
      candidate,
      BOT_DASH_DAMAGE,
      "dash",
      (classData.stats.knockbackMultiplier ?? 1) * 80,
    );
    if (candidate.isBot && candidate.hp <= 0 && candidate.botRespawnAt <= now) {
      candidate.botRespawnAt = now + BOT_RESPAWN_MS;
    }
  }
  if (bot.stats.kills > killsBefore) maybeSendBotChat(bot, io, now);
  objectives.handleChestHit?.(bot, dash);

  const boss = objectives.worldBoss;
  if (boss && distanceToSegmentSquared(
    boss.x,
    boss.y,
    startX,
    startY,
    endX,
    endY,
  ) <= (boss.radius + 22) ** 2) {
    objectives.handleBossHit?.(bot, BOT_DASH_DAMAGE);
  }
}

export function updateBots(
  players,
  orbs,
  io,
  safeZone,
  handleHit,
  { chests = [], weatherZones = [], worldBoss = null, handleChestHit, handleBossHit } = {},
) {
  const now = Date.now();
  if (now - lastUpdateAt < UPDATE_INTERVAL_MS) return;
  const deltaSeconds = lastUpdateAt
    ? Math.min((now - lastUpdateAt) / 1000, 0.2)
    : UPDATE_INTERVAL_MS / 1000;
  lastUpdateAt = now;

  const realPlayers = Object.values(players).filter((player) => !player.id.startsWith("bot_"));
  const targetBotCount = Math.min(MAX_BOTS, Math.max(0, MIN_COMBATANTS - realPlayers.length));
  for (const [id, bot] of botStates) {
    if (botStates.size <= targetBotCount) break;
    delete players[id];
    botStates.delete(id);
  }
  while (botStates.size < targetBotCount) {
    const bot = createBot(safeZone);
    players[bot.id] = bot;
  }

  for (const bot of botStates.values()) {
    if (bot.hp <= 0) {
      if (!bot.deathChatSent) {
        maybeSendBotChat(bot, io, now);
        bot.deathChatSent = true;
      }
      if (now >= bot.botRespawnAt) resetBot(bot, safeZone);
      continue;
    }

    const hpRatio = bot.hp / CLASSES[bot.playerClass].stats.hp;
    bot.retreating = bot.retreating ? hpRatio < 0.6 : hpRatio < 0.35;
    if (bot.retreating) {
      bot.attackTargetId = null;
      bot.attackReadyAt = 0;
      updateMountState(bot, players, safeZone, null, now);
      const recovery = recoveryTarget(bot, safeZone, weatherZones);
      if (recovery.distance > recovery.radius - 24) {
        moveBot(bot, recovery, deltaSeconds, safeZone);
      }
      continue;
    }

    if (isInSafeZone(bot, safeZone)) {
      bot.attackTargetId = null;
      bot.attackReadyAt = 0;
      updateMountState(bot, players, safeZone, null, now);
      moveBot(bot, { x: safeZone.x + safeZone.radius + 18, y: safeZone.y }, deltaSeconds, safeZone);
      continue;
    }

    const objective = nearestObjective(bot, chests, worldBoss);
    const playerTarget = objective ? null : nearestPlayer(bot, players, safeZone);
    const target = objective ?? playerTarget;
    updateMountState(bot, players, safeZone, target, now);
    const destination = target ?? nearestOrb(bot, orbs, safeZone);
    if (!destination) continue;
    moveBot(bot, destination, deltaSeconds, safeZone);

    if (target) {
      dashAtTarget(bot, target, players, io, handleHit, now, {
        worldBoss,
        handleChestHit,
        handleBossHit,
      });
      continue;
    }

    bot.attackTargetId = null;
    bot.attackReadyAt = 0;
    const orbIndex = orbs.findIndex((orb) => distanceBetween(bot, orb) <= 30);
    if (orbIndex !== -1) collectBotOrb(bot, orbs, orbIndex, io);
  }
}
