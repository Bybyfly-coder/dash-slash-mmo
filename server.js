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
const publicDir = path.join(__dirname, "public");
const staticDir = existsSync(publicDir) ? publicDir : __dirname;
const port = Number(process.env.PORT) || 3000;
const players = Object.create(null);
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

io.on("connection", (socket) => {
  const requestedPseudo = socket.handshake.auth?.pseudo ?? socket.handshake.query?.pseudo;
  const pseudo = typeof requestedPseudo === "string"
    ? requestedPseudo.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20) || "Joueur"
    : "Joueur";
  const position = randomPosition();

  players[socket.id] = {
    id: socket.id,
    pseudo,
    ...position,
    angle: 0,
    hp: 100,
    score: 0,
    color: `hsl(${Math.floor(Math.random() * 360)} 80% 60%)`,
  };
  socket.emit("orbs", orbs);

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
      || !isCoordinate(dash.startX)
      || !isCoordinate(dash.startY)
      || !isCoordinate(dash.endX)
      || !isCoordinate(dash.endY)) return;
    io.emit("dash", {
      id: socket.id,
      startX: dash.startX,
      startY: dash.startY,
      endX: dash.endX,
      endY: dash.endY,
    });
  });

  socket.on("hit", (hit) => {
    if (!hit || typeof hit !== "object") return;
    const { targetId, damage } = hit;
    if (typeof targetId !== "string"
      || targetId === socket.id
      || !Number.isFinite(damage)
      || damage <= 0
      || damage > 100) return;

    const target = players[targetId];
    const attacker = players[socket.id];
    if (!target || !attacker || target.hp <= 0) return;

    target.hp = Math.max(0, target.hp - damage);
    const defeated = target.hp === 0;
    if (defeated) {
      Object.assign(target, randomPosition(), { hp: 100 });
      attacker.score += 100;
    }

    io.emit("hit", { targetId, damage, attackerId: socket.id, defeated });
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
