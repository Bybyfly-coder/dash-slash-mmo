import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
const arenaSize = 3000;
const maxHp = 100;
const dashCooldownMs = 1000;
const publicDir = path.join(__dirname, "public");
const staticDir = existsSync(publicDir) ? publicDir : __dirname;
const port = Number(process.env.PORT) || 3000;
const players = Object.create(null);
const accounts = Object.create(null);
let nextOrbId = 0;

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

function saveAccountProgress(player) {
  const account = accounts[player.pseudo];
  if (!account) return;
  account.score = player.score;
  account.xp = player.xp;
  account.level = player.level;
  account.color = player.color;
}

function addExperience(player, amount) {
  player.xp += amount;
  while (player.xp >= player.level * 100) {
    player.level++;
    player.hp = maxHp;
  }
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

io.use((socket, next) => {
  const requestedPseudo = socket.handshake.auth?.pseudo ?? socket.handshake.query?.pseudo;
  const pseudo = sanitizePseudo(requestedPseudo);
  const pin = socket.handshake.auth?.pin ?? socket.handshake.query?.pin;

  if (pin !== undefined && (typeof pin !== "string" || !/^\d{4}$/.test(pin))) {
    next(new Error("Le PIN doit contenir exactement 4 chiffres."));
    return;
  }

  const account = accounts[pseudo];
  if (account && pin !== account.pin) {
    next(new Error("PIN incorrect pour ce pseudo."));
    return;
  }

  if (!account && pin !== undefined) {
    accounts[pseudo] = { pseudo, pin, score: 0, xp: 0, level: 1, color: randomColor() };
  }

  socket.data.pseudo = pseudo;
  next();
});

io.on("connection", (socket) => {
  const pseudo = socket.data.pseudo;
  const account = accounts[pseudo];
  const position = randomPosition();

  players[socket.id] = {
    id: socket.id,
    pseudo,
    ...position,
    angle: 0,
    hp: maxHp,
    score: account?.score ?? 0,
    xp: account?.xp ?? 0,
    level: account?.level ?? 1,
    color: account?.color ?? randomColor(),
    lastDashId: 0,
    dashCooldownUntil: 0,
  };
  socket.emit("orbs", orbs);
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
    if (player) io.emit("chatBroadcast", { pseudo: player.pseudo, text, color: player.color });
  });

  socket.on("move", (state) => {
    if (!state || !isCoordinate(state.x) || !isCoordinate(state.y) || !Number.isFinite(state.angle)) return;
    const player = players[socket.id];
    if (!player) return;
    player.x = state.x;
    player.y = state.y;
    player.angle = state.angle;
  });

  socket.on("dash", (dash) => {
    if (!dash
      || !Number.isSafeInteger(dash.id)
      || !isCoordinate(dash.startX)
      || !isCoordinate(dash.startY)
      || !isCoordinate(dash.endX)
      || !isCoordinate(dash.endY)) return;

    const attacker = players[socket.id];
    if (!attacker
      || dash.id <= attacker.lastDashId
      || Date.now() < attacker.dashCooldownUntil) return;

    const startOffsetX = dash.startX - attacker.x;
    const startOffsetY = dash.startY - attacker.y;
    const dashLength = Math.hypot(dash.endX - dash.startX, dash.endY - dash.startY);
    if (startOffsetX * startOffsetX + startOffsetY * startOffsetY > 60 ** 2 || dashLength > 220) return;

    attacker.lastDashId = dash.id;
    attacker.dashCooldownUntil = Date.now() + dashCooldownMs;
    io.emit("dash", {
      id: socket.id,
      dashId: dash.id,
      startX: dash.startX,
      startY: dash.startY,
      endX: dash.endX,
      endY: dash.endY,
    });

    let hitTarget = false;
    for (const target of Object.values(players)) {
      if (target.id === socket.id
        || distanceToSegmentSquared(
          target.x,
          target.y,
          dash.startX,
          dash.startY,
          dash.endX,
          dash.endY,
        ) > (16 + 6) ** 2) continue;

      hitTarget = true;
      const damage = 25 + attacker.level * 2;
      target.hp = Math.max(0, target.hp - damage);
      let knockbackX = target.x - attacker.x;
      let knockbackY = target.y - attacker.y;
      let knockbackLength = Math.hypot(knockbackX, knockbackY);
      if (knockbackLength === 0) {
        knockbackX = dash.endX - dash.startX;
        knockbackY = dash.endY - dash.startY;
        knockbackLength = Math.hypot(knockbackX, knockbackY) || 1;
      }
      target.x = Math.max(16, Math.min(arenaSize - 16, target.x + knockbackX / knockbackLength * 80));
      target.y = Math.max(16, Math.min(arenaSize - 16, target.y + knockbackY / knockbackLength * 80));

      const defeated = target.hp === 0;
      if (defeated) {
        Object.assign(target, randomPosition(), { hp: maxHp });
        attacker.score += 100;
        addExperience(attacker, 50);
      }

      attacker.dashCooldownUntil = 0;
      saveAccountProgress(attacker);
      io.emit("playerDamaged", {
        attackerId: socket.id,
        targetId: target.id,
        damage,
        targetHp: target.hp,
        targetXp: target.xp,
        targetLevel: target.level,
        targetX: target.x,
        targetY: target.y,
        attackerHp: attacker.hp,
        attackerXp: attacker.xp,
        attackerLevel: attacker.level,
        attackerDashReady: true,
        defeated,
      });
    }

    if (hitTarget) attacker.dashCooldownUntil = 0;
  });

  socket.on("collectOrb", (orbId) => {
    if (typeof orbId !== "string") return;
    const player = players[socket.id];
    const orbIndex = orbs.findIndex((orb) => orb.id === orbId);
    if (!player || orbIndex === -1) return;

    const orb = orbs[orbIndex];
    if ((player.x - orb.x) ** 2 + (player.y - orb.y) ** 2 > 55 ** 2) return;

    orbs.splice(orbIndex, 1);
    player.score += 10;
    addExperience(player, 10);
    saveAccountProgress(player);
    io.emit("orbCollected", orbId);
    io.emit("orbs", orbs);
    setTimeout(() => {
      orbs.push(createOrb());
      io.emit("orbs", orbs);
    }, 2500);
  });

  socket.on("disconnect", () => {
    delete players[socket.id];
  });
});

setInterval(() => {
  io.emit("players", Object.values(players));
}, 50);

httpServer.listen(port, () => {
  console.log(`Dash Slash server listening on port ${port}`);
});
