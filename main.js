import { Player } from "./player.js";
import { Enemy } from "./enemies.js";
import { Network } from "./network.js";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const lobby = document.querySelector("#lobby");
const pseudoInput = document.querySelector("#pseudo");
const pinInput = document.querySelector("#pin");
const statusMessage = document.querySelector("#connection-status");
const gameFrame = document.querySelector("#game-frame");
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatMessages = document.querySelector("#chat-messages");
const chatHint = document.querySelector("#chat-hint");
const WORLD_SIZE = 3000;
const GRID_SIZE = 100;
const player = new Player(WORLD_SIZE / 2, WORLD_SIZE / 2);
const enemies = [];
const particles = [];
const keys = new Set();
let mouse = { x: canvas.width / 2, y: canvas.height / 2 };
let previousTime = 0;
let score = 0;
let combo = 0;
let wave = 1;
let waveSize = 3 + wave;
let remainingToSpawn = waveSize;
let spawnTimer = 0.6;
let intermission = 0;
let hitstop = 0;
let shake = 0;
let gameOver = false;
let activeDashId = null;
let dashHadKill = false;
let network = null;
let localPlayerId = null;
let onlinePlayers = [];
let orbs = [];
let pendingOrbIds = new Set();
let sendTimer = 0;
let joined = false;
let chatOpen = false;
const replayButton = { x: 350, y: 335, width: 200, height: 54 };

pseudoInput.value = localStorage.getItem("dash-slash-pseudo") ?? "";
pinInput.value = localStorage.getItem("dash-slash-pin") ?? "";

function resetGame() {
  player.x = WORLD_SIZE / 2;
  player.y = WORLD_SIZE / 2;
  player.hp = 100;
  player.cooldownRemaining = 0;
  player.dash = null;
  enemies.length = 0;
  particles.length = 0;
  score = 0;
  combo = 0;
  wave = 1;
  waveSize = 3 + wave;
  remainingToSpawn = waveSize;
  spawnTimer = 0.6;
  intermission = 0;
  hitstop = 0;
  shake = 0;
  activeDashId = null;
  dashHadKill = false;
  gameOver = false;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

function burst(x, y) {
  const colors = ["#35efff", "#ff982e", "#ff3658", "#bd63ff"];
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 150;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.38,
      color: colors[i % colors.length],
    });
  }
}

function enemyTypeForWave(waveNumber, index, size) {
  if (waveNumber >= 3 && index === size - 1) return "guardian";
  if (waveNumber >= 2 && index % 3 === 2) return "charger";
  return "hunter";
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

function cameraPosition() {
  return {
    x: Math.max(0, Math.min(WORLD_SIZE - canvas.width, player.x - canvas.width / 2)),
    y: Math.max(0, Math.min(WORLD_SIZE - canvas.height, player.y - canvas.height / 2)),
  };
}

function drawGrid(camera) {
  ctx.fillStyle = "#0b111c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  ctx.strokeStyle = "rgba(89, 143, 169, 0.13)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.floor(camera.x / GRID_SIZE) * GRID_SIZE; x <= camera.x + canvas.width; x += GRID_SIZE) {
    ctx.moveTo(x, camera.y);
    ctx.lineTo(x, camera.y + canvas.height);
  }
  for (let y = Math.floor(camera.y / GRID_SIZE) * GRID_SIZE; y <= camera.y + canvas.height; y += GRID_SIZE) {
    ctx.moveTo(camera.x, y);
    ctx.lineTo(camera.x + canvas.width, y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(53, 239, 255, 0.48)";
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);
  ctx.restore();
}

function drawOrb(orb) {
  ctx.save();
  ctx.shadowColor = "#8bff6b";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#a8ff75";
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e9ffd5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlayerLabel(x, y, pseudo, hp, color, radius = 16, level = 1) {
  ctx.textAlign = "center";
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = "#f0fbff";
  ctx.fillText(`${pseudo} · N${level}`, x, y - radius - 15);
  const barWidth = 42;
  ctx.fillStyle = "#182430";
  ctx.fillRect(x - barWidth / 2, y - radius - 10, barWidth, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x - barWidth / 2, y - radius - 10, barWidth * Math.max(0, Math.min(1, hp / 100)), 4);
}

function drawRemotePlayer(remote) {
  ctx.save();
  ctx.shadowColor = remote.color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = remote.color;
  ctx.beginPath();
  ctx.arc(remote.x, remote.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(remote.x, remote.y);
  ctx.lineTo(remote.x + Math.cos(remote.angle) * 28, remote.y + Math.sin(remote.angle) * 28);
  ctx.stroke();
  drawPlayerLabel(remote.x, remote.y, remote.pseudo, remote.hp, "#65f58c", 16, remote.level);
}

function drawLeaderboard() {
  const x = canvas.width - 206;
  const y = 62;
  const leaders = [...onlinePlayers].sort((a, b) => b.score - a.score).slice(0, 5);
  ctx.fillStyle = "rgba(5, 12, 21, 0.86)";
  ctx.fillRect(x, y, 192, 154);
  ctx.strokeStyle = "rgba(53, 239, 255, 0.5)";
  ctx.strokeRect(x, y, 192, 154);
  ctx.textAlign = "left";
  ctx.fillStyle = "#65f6ff";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("TOP 5  •  CLASSEMENT", x + 10, y + 20);
  ctx.font = "12px system-ui, sans-serif";
  leaders.forEach((entry, index) => {
    ctx.fillStyle = entry.id === localPlayerId ? "#65f6ff" : "#e8faff";
    const name = entry.pseudo.length > 17 ? `${entry.pseudo.slice(0, 16)}…` : entry.pseudo;
    ctx.fillText(`${index + 1}. ${name}`, x + 10, y + 44 + index * 21);
    ctx.textAlign = "right";
    ctx.fillStyle = "#a8ff75";
    ctx.fillText(`${entry.score} ✦`, x + 181, y + 44 + index * 21);
    ctx.textAlign = "left";
  });
}

function drawMinimap() {
  const width = 156;
  const height = 112;
  const x = canvas.width - width - 18;
  const y = canvas.height - height - 18;
  ctx.fillStyle = "rgba(5, 12, 21, 0.86)";
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "rgba(53, 239, 255, 0.65)";
  ctx.strokeRect(x, y, width, height);
  ctx.fillStyle = "rgba(100, 150, 170, 0.14)";
  ctx.fillRect(x + 5, y + 5, width - 10, height - 10);
  for (const remote of onlinePlayers) {
    if (remote.id === localPlayerId) continue;
    ctx.fillStyle = remote.color;
    ctx.beginPath();
    ctx.arc(x + 5 + remote.x / WORLD_SIZE * (width - 10), y + 5 + remote.y / WORLD_SIZE * (height - 10), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x + 5 + player.x / WORLD_SIZE * (width - 10), y + 5 + player.y / WORLD_SIZE * (height - 10), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = "#a9c5d0";
  ctx.font = "10px system-ui, sans-serif";
  ctx.fillText("CARTE", x + 7, y + height - 7);
}

function joinArena(event) {
  event.preventDefault();
  if (network) return;
  const pseudo = pseudoInput.value.trim().slice(0, 20) || "Joueur";
  const pin = pinInput.value;
  if (!/^\d{4}$/.test(pin)) {
    statusMessage.textContent = "Le PIN doit contenir exactement 4 chiffres.";
    pinInput.focus();
    return;
  }
  pseudoInput.value = pseudo;
  localStorage.setItem("dash-slash-pseudo", pseudo);
  localStorage.setItem("dash-slash-pin", pin);
  statusMessage.textContent = "Connexion à l'arène…";
  network = new Network(pseudo, pin, {
    connect: () => {
      localPlayerId = network.id;
      statusMessage.textContent = "Connecté. Chargement du monde…";
    },
    connectError: (error) => {
      statusMessage.textContent = `Connexion impossible : ${error.message}`;
    },
    players: (players) => {
      onlinePlayers = players;
      const local = players.find((entry) => entry.id === localPlayerId);
      if (!local) return;
      if (!joined) {
        player.x = local.x;
        player.y = local.y;
        joined = true;
        lobby.hidden = true;
        gameFrame.hidden = false;
        canvas.focus();
      }
      player.hp = local.hp;
    },
    orbs: (nextOrbs) => {
      orbs = nextOrbs;
      pendingOrbIds = new Set([...pendingOrbIds].filter((id) => orbs.some((orb) => orb.id === id)));
    },
    orbCollected: (orbId) => {
      pendingOrbIds.delete(orbId);
    },
    chatBroadcast: (message) => displayChatMessage(message),
    playerDamaged: (message) => applyPlayerDamage(message),
    disconnect: () => {
      if (joined) statusMessage.textContent = "Connexion interrompue. Rechargez la page pour revenir.";
    },
  });
}

lobby.addEventListener("submit", joinArena);

function applyPlayerDamage(message) {
  if (!message || typeof message !== "object") return;
  if (message.targetId === localPlayerId) {
    player.hp = message.targetHp;
    player.x = message.targetX;
    player.y = message.targetY;
  }
  if (message.attackerId === localPlayerId) {
    player.hp = message.attackerHp;
    if (message.attackerDashReady) player.cooldownRemaining = 0;
  }

  onlinePlayers = onlinePlayers.map((entry) => {
    if (entry.id === message.targetId) {
      return {
        ...entry,
        hp: message.targetHp,
        xp: message.targetXp,
        level: message.targetLevel,
        x: message.targetX,
        y: message.targetY,
      };
    }
    if (entry.id === message.attackerId) {
      return {
        ...entry,
        hp: message.attackerHp,
        xp: message.attackerXp,
        level: message.attackerLevel,
      };
    }
    return entry;
  });
}

function displayChatMessage(message) {
  if (!message || typeof message.pseudo !== "string" || typeof message.text !== "string") return;
  const row = document.createElement("p");
  row.className = "chat-message";
  const name = document.createElement("strong");
  name.textContent = `${message.pseudo}: `;
  if (typeof message.color === "string") name.style.color = message.color;
  row.append(name, document.createTextNode(message.text));
  chatMessages.append(row);
  while (chatMessages.childElementCount > 5) chatMessages.firstElementChild.remove();
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function openChat() {
  chatOpen = true;
  keys.clear();
  chatForm.hidden = false;
  chatHint.hidden = true;
  chatInput.focus();
}

function closeChat() {
  chatOpen = false;
  chatForm.hidden = true;
  chatHint.hidden = false;
  chatInput.value = "";
  canvas.focus();
}

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (text) network.sendChatMessage(text);
  closeChat();
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (joined && event.key === "Enter" && !chatOpen) {
    event.preventDefault();
    openChat();
    return;
  }
  if (chatOpen) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeChat();
    } else if (["z", "q", "s", "d", "w", "a", "arrowup", "arrowleft", "arrowdown", "arrowright"].includes(key)) {
      event.preventDefault();
    }
    keys.clear();
    return;
  }
  if (["z", "q", "s", "d", "w", "a", "arrowup", "arrowleft", "arrowdown", "arrowright"].includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

canvas.addEventListener("mousemove", (event) => {
  mouse = canvasPoint(event);
});

canvas.addEventListener("mousedown", (event) => {
  if (event.button !== 0 || !joined || gameOver || chatOpen) return;
  mouse = canvasPoint(event);
  const camera = cameraPosition();
  const worldX = mouse.x + camera.x;
  const worldY = mouse.y + camera.y;
  player.aim(worldX, worldY);
  if (player.startDash(worldX, worldY, WORLD_SIZE, WORLD_SIZE)) {
    network.sendDash(player.dash);
  }
});

function frame(time) {
  const frameDt = Math.min((time - previousTime) / 1000, 0.05);
  previousTime = time;
  let dt = frameDt;
  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - frameDt);
    dt = 0;
  }

  if (joined && !gameOver && dt > 0) {
    if (remainingToSpawn > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const index = waveSize - remainingToSpawn;
        const type = enemyTypeForWave(wave, index, waveSize);
        enemies.push(new Enemy(WORLD_SIZE, WORLD_SIZE, player.x, player.y, type));
        remainingToSpawn--;
        spawnTimer = Math.max(0.45, 1.1 - wave * 0.03);
      }
    } else if (enemies.length === 0) {
      intermission += dt;
      if (intermission >= 2) {
        wave++;
        waveSize = 3 + wave;
        remainingToSpawn = waveSize;
        spawnTimer = 0;
        intermission = 0;
      }
    }

    if (player.dash && player.dash.id !== activeDashId) {
      activeDashId = player.dash.id;
      dashHadKill = false;
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      enemy.update(dt, player, WORLD_SIZE, WORLD_SIZE);

      if (player.dash && enemy.lastDashId !== player.dash.id && distanceToSegmentSquared(
        enemy.x,
        enemy.y,
        player.dash.startX,
        player.dash.startY,
        player.dash.endX,
        player.dash.endY,
      ) <= (enemy.radius + 6) ** 2) {
        const hit = enemy.hitByDash(player.dash);
        if (hit === "killed") {
          enemies.splice(i, 1);
          player.cooldownRemaining = 0;
          combo++;
          score += combo;
          dashHadKill = true;
          hitstop = 0.04;
          shake = 5;
          burst(enemy.x, enemy.y);
          continue;
        }
        if (hit === "damaged") enemy.repelFrom(player.x, player.y);
      }

      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      if (!player.invulnerable && enemy.touchCooldown === 0
        && dx * dx + dy * dy <= (enemy.radius + player.radius) ** 2) {
        player.hp = Math.max(0, player.hp - 20);
        enemy.repelFrom(player.x, player.y);
      }
    }

    player.update(dt, keys, WORLD_SIZE, WORLD_SIZE);
    const camera = cameraPosition();
    player.aim(mouse.x + camera.x, mouse.y + camera.y);

    for (const orb of orbs) {
      const dx = orb.x - player.x;
      const dy = orb.y - player.y;
      if (!pendingOrbIds.has(orb.id) && dx * dx + dy * dy <= 30 ** 2) {
        pendingOrbIds.add(orb.id);
        network.collectOrb(orb.id);
      }
    }

    sendTimer += dt;
    if (sendTimer >= 0.05) {
      network.sendMove(player.x, player.y, player.angle);
      sendTimer = 0;
    }

    if (!player.dash && activeDashId !== null) {
      if (!dashHadKill && player.cooldownRemaining > 0) combo = 0;
      activeDashId = null;
      dashHadKill = false;
    }

    if (player.hp === 0) gameOver = true;
  }

  shake = Math.max(0, shake - frameDt * 30);
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.life -= dt;
    if (particle.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.exp(-5 * dt);
    particle.vy *= Math.exp(-5 * dt);
  }

  const camera = cameraPosition();
  drawGrid(camera);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  ctx.translate(-camera.x, -camera.y);
  for (const orb of orbs) drawOrb(orb);
  for (const enemy of enemies) enemy.draw(ctx);
  for (const remote of onlinePlayers) {
    if (remote.id !== localPlayerId) drawRemotePlayer(remote);
  }
  player.draw(ctx);
  const local = onlinePlayers.find((entry) => entry.id === localPlayerId);
  drawPlayerLabel(player.x, player.y, local?.pseudo ?? pseudoInput.value, player.hp, "#35efff", 16, local?.level);
  for (const particle of particles) {
    ctx.globalAlpha = particle.life / 0.38;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = "rgba(5, 12, 21, 0.9)";
  ctx.fillRect(0, 0, canvas.width, 48);
  ctx.fillStyle = "#b9d1da";
  ctx.textAlign = "left";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText(`PV ${player.hp}`, 18, 27);
  ctx.fillText(`Vague ${wave}`, 145, 27);
  ctx.fillText(`Score ${score + (local?.score ?? 0)}`, 270, 27);
  ctx.fillText(`Combo x${combo}`, 410, 27);
  ctx.fillText(`Joueurs ${onlinePlayers.length}`, 540, 27);
  ctx.fillText(`N${local?.level ?? 1} · XP ${local?.xp ?? 0}`, 675, 27);
  drawLeaderboard();
  drawMinimap();

  if (gameOver) {
    ctx.fillStyle = "rgba(4, 8, 15, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff5570";
    ctx.font = "bold 48px system-ui, sans-serif";
    ctx.fillText("GAME OVER", canvas.width / 2, 275);
    ctx.fillStyle = "#12303b";
    ctx.strokeStyle = "#35efff";
    ctx.lineWidth = 2;
    ctx.fillRect(replayButton.x, replayButton.y, replayButton.width, replayButton.height);
    ctx.strokeRect(replayButton.x, replayButton.y, replayButton.width, replayButton.height);
    ctx.fillStyle = "#e8faff";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillText("Rejouer", canvas.width / 2, replayButton.y + 35);
  }

  requestAnimationFrame(frame);
}

canvas.addEventListener("click", (event) => {
  if (!gameOver) return;
  const point = canvasPoint(event);
  const { x, y, width, height } = replayButton;
  if (point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height) resetGame();
});

requestAnimationFrame(frame);
