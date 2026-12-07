import { Player } from "./player.js";
import { Enemy } from "./enemies.js";
import { Network } from "./network.js";
import { MobileControls } from "./mobile.js";
import { CLASSES } from "./classes.js";
import { MOUNTS, SKINS } from "./cosmetics.js";
import {
  drawArenaGround,
  drawBuffEffect,
  drawBountyAura,
  drawBountyMinimapMarker,
  drawCharacter,
  drawEnergyCrystal,
  drawJumpPads,
  drawJumpTrail,
  drawPillars,
  drawPortals,
  drawSafeZone,
  drawTreasureChest,
  drawWeatherZones,
  drawWorldBoss,
  drawWorldBossHealthBar,
  drawWorldBossWarning,
  JUMP_PADS,
  PORTALS,
  SAFE_ZONE,
} from "./graphics.js";
import { SoundFX } from "./sound.js";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const lobby = document.querySelector("#lobby");
const pseudoInput = document.querySelector("#pseudo");
const pinInput = document.querySelector("#pin");
const statusMessage = document.querySelector("#connection-status");
const gameFrame = document.querySelector("#game-frame");
const soundToggle = document.querySelector("#sound-toggle");
const spectateButton = document.querySelector("#spectate-button");
const spectatorJoinButton = document.querySelector("#spectator-join");
const spectatorControls = document.querySelector("#spectator-controls");
const spectatorStatus = document.querySelector("#spectator-status");
const spectatorPrevious = document.querySelector("#spectator-previous");
const spectatorNext = document.querySelector("#spectator-next");
const pauseToggle = document.querySelector("#pause-toggle");
const pauseMenu = document.querySelector("#pause-menu");
const pauseClose = document.querySelector("#pause-close");
const pauseResume = document.querySelector("#pause-resume");
const clanToggle = document.querySelector("#clan-toggle");
const clanPanel = document.querySelector("#clan-panel");
const clanClose = document.querySelector("#clan-close");
const clanForm = document.querySelector("#clan-form");
const clanTagInput = document.querySelector("#clan-tag");
const clanLeaveButton = document.querySelector("#clan-leave");
const clanStatus = document.querySelector("#clan-status");
const chatPanel = document.querySelector("#chat-panel");
const classCards = document.querySelector("#class-cards");
const skillTree = document.querySelector("#skill-tree");
const skillTreeToggle = document.querySelector("#skill-tree-toggle");
const skillTreeClose = document.querySelector("#skill-tree-close");
const skillTreeBranches = document.querySelector("#skill-tree-branches");
const skillPointsLabel = document.querySelector("#skill-points");
const shopToggle = document.querySelector("#shop-toggle");
const goldCounter = document.querySelector("#gold-counter");
const goldCount = document.querySelector("#gold-count");
const shopPanel = document.querySelector("#shop-panel");
const shopClose = document.querySelector("#shop-close");
const shopTabs = document.querySelector(".shop-tabs");
const shopStatus = document.querySelector("#shop-status");
const shopItems = document.querySelector("#shop-items");
const profileToggle = document.querySelector("#profile-toggle");
const profilePanel = document.querySelector("#profile-panel");
const profileClose = document.querySelector("#profile-close");
const profilePseudo = document.querySelector("#profile-pseudo");
const profileClass = document.querySelector("#profile-class");
const profileClan = document.querySelector("#profile-clan");
const profileStats = document.querySelector("#profile-stats");
const profileAchievements = document.querySelector("#profile-achievements");
const achievementToast = document.querySelector("#achievement-toast");
const achievementToastTitle = document.querySelector("#achievement-toast-title");
const achievementToastReward = document.querySelector("#achievement-toast-reward");
const skillTreeStatus = document.createElement("p");
skillTreeStatus.className = "skill-tree-status";
skillTreeBranches.after(skillTreeStatus);
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatMessages = document.querySelector("#chat-messages");
const chatHint = document.querySelector("#chat-hint");
const WORLD_SIZE = 3000;
const BUFF_LABELS = {
  giant: "LAME GÉANTE",
  magnet: "AIMANT",
  shield: "BOUCLIER DORÉ",
  haste: "FRÉNÉSIE",
};
const BUFF_COLORS = {
  giant: "#ffc85b",
  magnet: "#75ffd3",
  shield: "#ffe28a",
  haste: "#8efaff",
};
const BUFF_DURATION_MS = 15_000;
const WEATHER_BADGES = {
  storm: { label: "ORAGE", color: "#75dfff" },
  fog: { label: "BRUME", color: "#d0dbe7" },
  sanctuary: { label: "SOURCE SACRÉE", color: "#f5d274" },
};
const ACHIEVEMENTS = [
  { id: "first_blood", title: "Premier Sang", requirement: "1 élimination", rewardGold: 50 },
  { id: "slayer", title: "Sans Pitié", requirement: "25 éliminations", rewardGold: 200 },
  { id: "boss_hunter", title: "Tueur de Colosse", requirement: "Vaincre un boss", rewardGold: 150 },
  { id: "duelist", title: "Maître Duelliste", requirement: "5 duels gagnés", rewardGold: 200 },
  { id: "treasure", title: "Chasseur de Trésors", requirement: "15 coffres ouverts", rewardGold: 150 },
  { id: "veteran", title: "Légende de l'Arène", requirement: "Atteindre le niveau 10", rewardGold: 500 },
];
const player = new Player(WORLD_SIZE / 2, WORLD_SIZE / 2);
const enemies = [];
const particles = [];
const skillEffects = [];
const slashEffects = [];
const floatingTexts = [];
const keys = new Set();
const noKeys = new Set();
let mouse = { x: canvas.width / 2, y: canvas.height / 2 };
function resizeGameCanvas() {
  const width = Math.max(320, window.innerWidth);
  const height = Math.max(240, window.innerHeight);
  const mobileLayout = width <= 900;
  gameFrame.classList.toggle("mobile-layout", mobileLayout);
  canvas.width = mobileLayout ? width : 900;
  canvas.height = mobileLayout ? height : 600;
  mouse = { x: canvas.width / 2, y: canvas.height / 2 };
}

window.addEventListener("resize", resizeGameCanvas);
resizeGameCanvas();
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
let jumpFlight = null;
let jumpPadCooldownUntil = 0;
const portalCooldowns = new Map();
let activePortalId = null;
let cameraZoom = 1;
let network = null;
let localPlayerId = null;
let onlinePlayers = [];
let worldBoss = null;
let worldBossWarning = null;
let chests = [];
let weatherZones = [];
let spectatorMode = false;
let spectatorFreeCamera = false;
let spectatorAutoFollowLeader = true;
let spectatorTargetId = null;
let spectatorCameraX = WORLD_SIZE / 2;
let spectatorCameraY = WORLD_SIZE / 2;
let orbs = [];
let pendingOrbIds = new Set();
let sendTimer = 0;
let joined = false;
let chatOpen = false;
let skillTreeOpen = false;
let clanPanelOpen = false;
let pauseMenuOpen = false;
let shopOpen = false;
let profileOpen = false;
let shopTab = "skin";
let shopSnapshotKey = "";
let profileSnapshotKey = "";
let achievementToastTimer = null;
const achievementToastQueue = [];
let pendingClanTag = null;
const pendingCosmeticPurchases = new Set();
let selectedClass = Object.hasOwn(CLASSES, localStorage.getItem("dash-slash-class"))
  ? localStorage.getItem("dash-slash-class")
  : "assassin";
let localPlayerData = null;
let skillPoints = 0;
let unlockedSkills = new Set();
const pendingUnlocks = new Set();
const skillCooldowns = new Map();
const replayButton = { width: 200, height: 54 };
const mobileControls = new MobileControls({
  onDash: (direction, joystickActive) => startMobileDash(direction, joystickActive),
  onSkill: (key) => useMobileSkill(key),
});

pseudoInput.value = localStorage.getItem("dash-slash-pseudo") ?? "";
pinInput.value = localStorage.getItem("dash-slash-pin") ?? "";
soundToggle.textContent = SoundFX.muted ? "🔇" : "🔊";
soundToggle.setAttribute("aria-label", SoundFX.muted ? "Activer le son" : "Couper le son");
soundToggle.setAttribute("aria-pressed", String(SoundFX.muted));
soundToggle.addEventListener("click", () => {
  const muted = SoundFX.toggleMute();
  soundToggle.textContent = muted ? "🔇" : "🔊";
  soundToggle.setAttribute("aria-label", muted ? "Activer le son" : "Couper le son");
  soundToggle.setAttribute("aria-pressed", String(muted));
  if (joined) {
    displayChatMessage({
      pseudo: "Arène",
      text: muted ? "Son désactivé." : "Son activé.",
      color: muted ? "#d7b86e" : "#62efff",
    });
  }
});

function resetGame() {
  pauseMenuOpen = false;
  pauseMenu.hidden = true;
  pauseToggle.setAttribute("aria-expanded", "false");
  player.x = WORLD_SIZE / 2;
  player.y = WORLD_SIZE / 2;
  jumpFlight = null;
  jumpPadCooldownUntil = 0;
  portalCooldowns.clear();
  activePortalId = null;
  cameraZoom = 1;
  player.hp = 100;
  player.cooldownRemaining = 0;
  player.dash = null;
  enemies.length = 0;
  particles.length = 0;
  slashEffects.length = 0;
  floatingTexts.length = 0;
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
  keys.clear();
  closeChat();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

function burst(x, y, angle = 0, color = null, count = 12) {
  const colors = color ? [color] : ["#35efff", "#ff982e", "#ff3658", "#bd63ff"];
  for (let i = 0; i < count; i++) {
    const direction = angle + (Math.random() - 0.5) * 1.6;
    const speed = 90 + Math.random() * 210;
    const life = 0.3 + Math.random() * 0.24;
    particles.push({
      x,
      y,
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed,
      life,
      duration: life,
      color: colors[i % colors.length],
      size: 1.5 + Math.random() * 2,
    });
  }
}

function togglePause(open = !pauseMenuOpen) {
  if (open && profileOpen) toggleProfile(false);
  if (open && shopOpen) toggleShop(false);
  pauseMenuOpen = joined && open;
  pauseMenu.hidden = !pauseMenuOpen;
  pauseToggle.setAttribute("aria-expanded", String(pauseMenuOpen));
  keys.clear();
  mobileControls.setGameActive(
    joined && !spectatorMode && !skillTreeOpen && !chatOpen && !clanPanelOpen && !pauseMenuOpen && !shopOpen && !profileOpen,
  );
  if (pauseMenuOpen) {
    pauseResume.focus();
  } else {
    pauseToggle.focus();
  }
}

function getSpatialVolume(x, y) {
  const camera = cameraPosition();
  const centerX = camera.x + canvas.width / (2 * camera.scale);
  const centerY = camera.y + canvas.height / (2 * camera.scale);
  const distance = Math.hypot(centerX - x, centerY - y);
  return distance >= 900 ? 0 : 1 - distance / 900;
}

function addSlashEffect(dash, color, remote = false, giant = false) {
  const angle = Math.atan2(dash.endY - dash.startY, dash.endX - dash.startX);
  slashEffects.push({
    startX: dash.startX,
    startY: dash.startY,
    endX: dash.endX,
    endY: dash.endY,
    angle,
    color,
    giant,
    life: 0.34,
    duration: 0.34,
  });
  const volume = remote ? getSpatialVolume(dash.startX, dash.startY) : 1;
  if (volume > 0) SoundFX.playDash(volume);
  burst(dash.startX, dash.startY, angle, color, 9);
  burst(dash.endX, dash.endY, angle, color, 5);
}

function addFloatingText(text, x, y, color, size = 14) {
  floatingTexts.push({
    text,
    x,
    y,
    color,
    size,
    life: 1,
    duration: 1,
    drift: (Math.random() - 0.5) * 12,
  });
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
  const scale = cameraZoom;
  const viewWidth = canvas.width / scale;
  const viewHeight = canvas.height / scale;
  const target = spectatorMode && !spectatorFreeCamera ? getSpectatorTarget() : null;
  const focusX = spectatorMode
    ? spectatorFreeCamera ? spectatorCameraX : target?.x ?? WORLD_SIZE / 2
    : player.x;
  const focusY = spectatorMode
    ? spectatorFreeCamera ? spectatorCameraY : target?.y ?? WORLD_SIZE / 2
    : player.y;
  return {
    x: Math.max(0, Math.min(WORLD_SIZE - viewWidth, focusX - viewWidth / 2)),
    y: Math.max(0, Math.min(WORLD_SIZE - viewHeight, focusY - viewHeight / 2)),
    scale,
  };
}

function rankedPlayers() {
  return [...onlinePlayers].sort((a, b) => b.score - a.score);
}

function rankedClans() {
  const clans = new Map();
  for (const entry of onlinePlayers) {
    const tag = typeof entry.clanTag === "string" ? entry.clanTag.trim().toUpperCase() : "";
    if (!tag) continue;
    const clan = clans.get(tag) ?? { tag, score: 0 };
    clan.score += Number.isFinite(entry.score) ? entry.score : 0;
    clans.set(tag, clan);
  }
  return [...clans.values()]
    .sort((a, b) => b.score - a.score || a.tag.localeCompare(b.tag))
    .slice(0, 3);
}

function isPositionInWeatherZone(position, type) {
  return weatherZones.some((zone) =>
    zone.type === type
    && (position.x - zone.x) ** 2 + (position.y - zone.y) ** 2 <= zone.radius ** 2);
}

function isPositionInSafeZone(position) {
  return Boolean(position)
    && (position.x - SAFE_ZONE.x) ** 2 + (position.y - SAFE_ZONE.y) ** 2 <= SAFE_ZONE.radius ** 2;
}

function drawWeatherBadge(position, time) {
  if (!position) return;
  const safe = isPositionInSafeZone(position);
  const zone = weatherZones.find((candidate) =>
    (position.x - candidate.x) ** 2 + (position.y - candidate.y) ** 2 <= candidate.radius ** 2);
  const badge = safe
    ? { label: "En sécurité", color: "#69ffb5", shield: true }
    : WEATHER_BADGES[zone?.type];
  if (!badge) return;

  ctx.save();
  ctx.font = "bold 10px system-ui, sans-serif";
  const width = ctx.measureText(badge.label).width + 34;
  const height = 26;
  const centerX = canvas.width < 640
    ? canvas.width / 2
    : safe ? canvas.width * 2 / 3 : canvas.width - 66;
  const x = centerX - width / 2;
  const y = safe ? 54 : 9;
  ctx.fillStyle = "rgba(5, 12, 21, 0.88)";
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = badge.color;
  ctx.globalAlpha = 0.78;
  ctx.strokeRect(x, y, width, height);
  ctx.globalAlpha = 1;
  ctx.fillStyle = badge.color;
  ctx.shadowColor = badge.color;
  ctx.shadowBlur = 8 + Math.sin(time * 4) * 2;
  if (badge.shield) {
    ctx.beginPath();
    ctx.moveTo(x + 11, y + 5);
    ctx.lineTo(x + 17, y + 7);
    ctx.lineTo(x + 16, y + 14);
    ctx.lineTo(x + 11, y + 19);
    ctx.lineTo(x + 6, y + 14);
    ctx.lineTo(x + 5, y + 7);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x + 11, y + height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.textAlign = "left";
  ctx.fillText(badge.label, x + 20, y + 17);
  ctx.restore();
}

function getSpectatorTarget() {
  return rankedPlayers().find((entry) => entry.id === spectatorTargetId) ?? null;
}

function updateSpectatorStatus() {
  if (!spectatorMode) return;
  const ranked = rankedPlayers();
  const index = ranked.findIndex((entry) => entry.id === spectatorTargetId);
  if (spectatorFreeCamera) {
    spectatorStatus.textContent = "Caméra libre";
  } else if (index >= 0) {
    spectatorStatus.textContent = `Joueur ${index + 1}/${ranked.length} · ${ranked[index].pseudo}`;
  } else {
    spectatorStatus.textContent = "En attente de joueurs";
  }
}

function syncSpectatorTarget() {
  const ranked = rankedPlayers();
  if (spectatorAutoFollowLeader) {
    spectatorTargetId = ranked[0]?.id ?? null;
  } else if (!ranked.some((entry) => entry.id === spectatorTargetId)) {
    spectatorTargetId = ranked[0]?.id ?? null;
  }
  updateSpectatorStatus();
}

function cycleSpectatorTarget(direction) {
  const ranked = rankedPlayers();
  if (ranked.length === 0) return;
  let index = ranked.findIndex((entry) => entry.id === spectatorTargetId);
  index = index < 0
    ? direction > 0 ? 0 : ranked.length - 1
    : (index + direction + ranked.length) % ranked.length;
  spectatorTargetId = ranked[index].id;
  spectatorAutoFollowLeader = false;
  spectatorFreeCamera = false;
  updateSpectatorStatus();
}

function screenToWorld(point, camera) {
  return {
    x: camera.x + point.x / camera.scale,
    y: camera.y + point.y / camera.scale,
  };
}

function emitJumpTrail(x, y, angle) {
  for (let i = 0; i < 2; i++) {
    const direction = angle + Math.PI + (Math.random() - 0.5) * 0.75;
    const speed = 35 + Math.random() * 100;
    const life = 0.22 + Math.random() * 0.08;
    particles.push({
      x,
      y,
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed,
      life,
      duration: life,
      color: "#ffd36b",
      size: 2 + Math.random() * 2,
    });
  }
}

function beginJumpPad(pad) {
  if (jumpFlight || player.stunnedRemaining > 0 || performance.now() < jumpPadCooldownUntil) return;
  const distance = 500;
  const endX = Math.max(player.radius, Math.min(WORLD_SIZE - player.radius, player.x + Math.cos(pad.angle) * distance));
  const endY = Math.max(player.radius, Math.min(WORLD_SIZE - player.radius, player.y + Math.sin(pad.angle) * distance));
  const duration = 0.38;
  jumpFlight = {
    startX: player.x,
    startY: player.y,
    endX,
    endY,
    x: player.x,
    y: player.y,
    angle: pad.angle,
    elapsed: 0,
    duration,
  };
  player.angle = pad.angle;
  player.dash = null;
  player.invulnerableRemaining = Math.max(player.invulnerableRemaining, duration + 0.18);
  jumpPadCooldownUntil = performance.now() + 700;
  skillEffects.push({ x: player.x, y: player.y, radius: 54, color: "#ffd36b", life: 0.42, duration: 0.42 });
  burst(player.x, player.y, pad.angle, "#ffe8a3", 14);
}

function updateJumpFlight(dt) {
  if (!jumpFlight) return;
  jumpFlight.elapsed = Math.min(jumpFlight.duration, jumpFlight.elapsed + dt);
  const progress = jumpFlight.elapsed / jumpFlight.duration;
  const eased = 1 - (1 - progress) ** 2;
  jumpFlight.x = jumpFlight.startX + (jumpFlight.endX - jumpFlight.startX) * eased;
  jumpFlight.y = jumpFlight.startY + (jumpFlight.endY - jumpFlight.startY) * eased;
  player.x = jumpFlight.x;
  player.y = jumpFlight.y;
  emitJumpTrail(player.x, player.y, jumpFlight.angle);
  if (progress === 1) {
    skillEffects.push({
      x: player.x,
      y: player.y,
      radius: 64,
      color: "#ffe8a3",
      life: 0.44,
      duration: 0.44,
    });
    jumpFlight = null;
  }
}

function checkPortal() {
  const now = performance.now();
  const entrance = PORTALS.find((portal) =>
    (portal.x - player.x) ** 2 + (portal.y - player.y) ** 2 <= 52 ** 2);
  if (!entrance) {
    activePortalId = null;
    return false;
  }
  if (entrance.id === activePortalId || (portalCooldowns.get(entrance.id) ?? 0) > now) return false;

  const exit = PORTALS.find((portal) => portal.id === entrance.pairId);
  if (!exit) return false;
  const fromX = player.x;
  const fromY = player.y;
  player.x = exit.x;
  player.y = exit.y;
  player.dash = null;
  player.angle = Math.atan2(exit.y - fromY, exit.x - fromX);
  activePortalId = exit.id;
  const cooldownUntil = now + 3000;
  portalCooldowns.set(entrance.id, cooldownUntil);
  portalCooldowns.set(exit.id, cooldownUntil);
  network.sendMove(player.x, player.y, player.angle);
  for (const point of [{ x: fromX, y: fromY }, { x: exit.x, y: exit.y }]) {
    skillEffects.push({ ...point, radius: 78, color: "#e7c2ff", life: 0.52, duration: 0.52 });
    burst(point.x, point.y, player.angle, "#bd8bff", 18);
    burst(point.x, point.y, player.angle + Math.PI, "#74f4ff", 12);
  }
  return true;
}

function checkJumpPad() {
  if (jumpFlight || player.stunnedRemaining > 0 || performance.now() < jumpPadCooldownUntil) return;
  const pad = JUMP_PADS.find((candidate) =>
    (candidate.x - player.x) ** 2 + (candidate.y - player.y) ** 2 <= 58 ** 2);
  if (pad) beginJumpPad(pad);
}

function clanTagColor(tag) {
  const hue = [...tag].reduce((value, character) => (value * 31 + character.charCodeAt(0)) % 360, 0);
  return `hsl(${hue} 82% 68%)`;
}

function drawPlayerLabel(x, y, pseudo, hp, color, radius = 16, level = 1, maxHp = 100, clanTag = "") {
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
  ctx.shadowBlur = 4;
  const labelY = y - radius - 15;
  const levelLabel = `${pseudo} · Niv. ${level}`;
  if (clanTag) {
    const tagLabel = `[${clanTag}] `;
    const tagWidth = ctx.measureText(tagLabel).width;
    const labelWidth = ctx.measureText(levelLabel).width;
    const labelX = x - (tagWidth + labelWidth) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = clanTagColor(clanTag);
    ctx.fillText(tagLabel, labelX, labelY);
    ctx.fillStyle = "#f0fbff";
    ctx.fillText(levelLabel, labelX + tagWidth, labelY);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = "#f0fbff";
    ctx.fillText(levelLabel, x, labelY);
  }
  ctx.shadowBlur = 0;
  ctx.textAlign = "center";
  const barWidth = 42;
  const barX = x - barWidth / 2;
  const barY = y - radius - 10;
  ctx.fillStyle = "#090e15";
  ctx.fillRect(barX - 1, barY - 1, barWidth + 2, 6);
  ctx.strokeStyle = "rgba(222, 190, 117, 0.72)";
  ctx.lineWidth = 1;
  ctx.strokeRect(barX - 1, barY - 1, barWidth + 2, 6);
  const health = ctx.createLinearGradient(0, barY, 0, barY + 4);
  health.addColorStop(0, "#e5fff0");
  health.addColorStop(0.25, color);
  health.addColorStop(1, "#176c57");
  ctx.fillStyle = health;
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.fillRect(barX, barY, barWidth * Math.max(0, Math.min(1, hp / maxHp)), 4);
  ctx.shadowBlur = 0;
}

function drawSlashEffect(effect) {
  const progress = 1 - effect.life / effect.duration;
  const travel = Math.min(1, progress * 1.7);
  const x = effect.startX + (effect.endX - effect.startX) * travel;
  const y = effect.startY + (effect.endY - effect.startY) * travel;
  const radius = 35 + Math.sin(progress * Math.PI) * 14;
  const sweep = effect.angle + progress * 0.9;
  const alpha = Math.min(1, effect.life / 0.12);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  const gradient = ctx.createLinearGradient(
    x + Math.cos(sweep - 1) * radius,
    y + Math.sin(sweep - 1) * radius,
    x + Math.cos(sweep + 1) * radius,
    y + Math.sin(sweep + 1) * radius,
  );
  gradient.addColorStop(0, "rgba(255,255,255,0.12)");
  gradient.addColorStop(0.35, effect.color);
  gradient.addColorStop(1, "rgba(255,255,255,0.94)");
  ctx.strokeStyle = gradient;
  ctx.shadowColor = effect.color;
  ctx.shadowBlur = 24;
  ctx.lineWidth = 10 * (effect.giant ? 1.5 : 1) * (1 - progress * 0.45);
  ctx.beginPath();
  ctx.arc(x, y, radius, sweep - 1.05, sweep + 0.78);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.88)";
  ctx.shadowBlur = 7;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius - 5, sweep - 0.92, sweep + 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawFloatingText(effect) {
  const progress = 1 - effect.life / effect.duration;
  ctx.save();
  ctx.globalAlpha = Math.min(1, effect.life / 0.25);
  ctx.textAlign = "center";
  ctx.font = `900 ${effect.size}px system-ui, sans-serif`;
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(7, 9, 14, 0.9)";
  ctx.shadowColor = effect.color;
  ctx.shadowBlur = 12;
  ctx.strokeText(effect.text, effect.x + effect.drift * progress, effect.y - progress * 42);
  ctx.fillStyle = effect.color;
  ctx.fillText(effect.text, effect.x + effect.drift * progress, effect.y - progress * 42);
  ctx.restore();
}

function drawRemotePlayer(remote, time) {
  const invisible = (remote.invisibleUntil ?? 0) > Date.now();
  const hasBounty = (remote.bounty ?? 0) > 0;
  const activeBuff = (remote.buffEndTime ?? 0) > Date.now() ? remote.activeBuff : null;
  if (invisible && !hasBounty) return;
  const classColor = CLASSES[remote.playerClass]?.color ?? remote.color;
  if (!invisible) {
    drawBuffEffect(ctx, {
      x: remote.x,
      y: remote.y,
      buff: activeBuff,
      time,
      angle: remote.angle,
    });
    drawCharacter(ctx, {
      x: remote.x,
      y: remote.y,
      angle: remote.angle,
      classId: remote.playerClass,
      color: classColor,
      time,
      dash: Boolean(remote.isDashing),
      shield: (remote.mirrorShieldUntil ?? 0) > Date.now(),
      giant: activeBuff === "giant",
    });
  }
  if (hasBounty) drawBountyAura(ctx, remote.x, remote.y, time);
  drawPlayerLabel(
    remote.x,
    remote.y,
    remote.pseudo,
    remote.hp,
    "#65f58c",
    16,
    remote.level,
    CLASSES[remote.playerClass]?.stats.hp ?? 100,
    remote.clanTag ?? "",
  );
}

function drawLeaderboard() {
  const x = canvas.width - 206;
  const y = mobileControls.active && worldBoss
    ? canvas.width < 640 ? 153 : 108
    : 62;
  const leaders = rankedPlayers().slice(0, 5);
  const clanLeaders = rankedClans();
  const height = 228;
  ctx.fillStyle = "rgba(5, 12, 21, 0.86)";
  ctx.fillRect(x, y, 192, height);
  ctx.strokeStyle = "rgba(53, 239, 255, 0.5)";
  ctx.strokeRect(x, y, 192, height);
  ctx.textAlign = "left";
  ctx.fillStyle = "#65f6ff";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("TOP 5  •  CLASSEMENT", x + 10, y + 20);
  ctx.font = "12px system-ui, sans-serif";
  leaders.forEach((entry, index) => {
    ctx.fillStyle = entry.id === localPlayerId
      ? "#65f6ff"
      : spectatorMode && entry.id === spectatorTargetId ? "#f4d783" : "#e8faff";
    const name = entry.pseudo.length > 10 ? `${entry.pseudo.slice(0, 9)}…` : entry.pseudo;
    ctx.fillText(`${index + 1}. ${name} · Niv. ${entry.level}`, x + 10, y + 44 + index * 21);
    ctx.textAlign = "right";
    ctx.fillStyle = "#a8ff75";
    ctx.fillText(`${entry.score} ✦`, x + 181, y + 44 + index * 21);
    ctx.textAlign = "left";
  });
  ctx.strokeStyle = "rgba(215, 184, 110, 0.35)";
  ctx.beginPath();
  ctx.moveTo(x + 9, y + 139);
  ctx.lineTo(x + 183, y + 139);
  ctx.stroke();
  ctx.fillStyle = "#70f0a2";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText("TOP 3 CLANS", x + 10, y + 158);
  ctx.font = "12px system-ui, sans-serif";
  const ownClanTag = localPlayerData?.clanTag?.toUpperCase();
  if (clanLeaders.length === 0) {
    ctx.fillStyle = "#a9c5d0";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText("Aucun clan actif", x + 10, y + 181);
  } else {
    clanLeaders.forEach((clan, index) => {
      ctx.fillStyle = clan.tag === ownClanTag ? "#70f0a2" : "#e8faff";
      ctx.textAlign = "left";
      ctx.fillText(`${index + 1}. [${clan.tag}]`, x + 10, y + 180 + index * 17);
      ctx.textAlign = "right";
      ctx.fillStyle = "#a8ff75";
      ctx.fillText(`${clan.score} ✦`, x + 181, y + 180 + index * 17);
    });
  }
  ctx.textAlign = "left";
}

function drawExperienceBar(local) {
  const level = local?.level ?? 1;
  const xp = local?.xp ?? 0;
  const levelStart = (level - 1) * 100;
  const progress = Math.max(0, Math.min(1, (xp - levelStart) / 100));
  const x = 18;
  const y = canvas.height - (mobileControls.active ? 150 : 8);
  const width = canvas.width - 36;
  ctx.fillStyle = "rgba(4, 8, 13, 0.9)";
  ctx.fillRect(x - 1, y - 7, width + 2, 8);
  ctx.strokeStyle = "rgba(222, 190, 117, 0.72)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 1, y - 7, width + 2, 8);
  ctx.fillStyle = "rgba(7, 16, 26, 0.9)";
  ctx.fillRect(x, y - 5, width, 5);
  const track = ctx.createLinearGradient(0, y - 5, 0, y);
  track.addColorStop(0, "#35434b");
  track.addColorStop(1, "#101820");
  ctx.fillStyle = track;
  ctx.fillRect(x, y - 5, width, 5);
  const xpGradient = ctx.createLinearGradient(0, y - 5, 0, y);
  xpGradient.addColorStop(0, "#fff0a7");
  xpGradient.addColorStop(0.35, "#e5bd60");
  xpGradient.addColorStop(1, "#89602c");
  ctx.fillStyle = xpGradient;
  ctx.shadowColor = "#f4ce72";
  ctx.shadowBlur = 9;
  ctx.fillRect(x, y - 5, width * progress, 5);
  ctx.shadowBlur = 0;
  ctx.textAlign = "left";
  ctx.fillStyle = "#f4d783";
  ctx.font = "10px system-ui, sans-serif";
  ctx.fillText(`XP ${xp} / ${level * 100}`, x, y - 8);
  const buff = (local?.buffEndTime ?? 0) > Date.now() ? local.activeBuff : null;
  if (buff && BUFF_LABELS[buff]) {
    const remaining = Math.max(0, local.buffEndTime - Date.now());
    const barX = x;
    const barY = y - 21;
    const barWidth = 112;
    ctx.fillStyle = "rgba(4, 8, 13, 0.9)";
    ctx.fillRect(barX - 1, barY - 1, barWidth + 2, 6);
    ctx.strokeStyle = BUFF_COLORS[buff];
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 1, barY - 1, barWidth + 2, 6);
    ctx.fillStyle = "rgba(24, 30, 34, 0.95)";
    ctx.fillRect(barX, barY, barWidth, 4);
    ctx.fillStyle = BUFF_COLORS[buff];
    ctx.shadowColor = BUFF_COLORS[buff];
    ctx.shadowBlur = 7;
    ctx.fillRect(barX, barY, barWidth * Math.min(1, remaining / BUFF_DURATION_MS), 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = BUFF_COLORS[buff];
    ctx.font = "10px system-ui, sans-serif";
    ctx.fillText(
      `${BUFF_LABELS[buff]} · ${Math.ceil(remaining / 1000)}s`,
      x + barWidth + 8,
      barY - 3,
    );
  }
}

function drawAbilityIcon(icon, x, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  if (icon === "wave") {
    for (const radius of [5, 10, 15]) {
      ctx.beginPath();
      ctx.arc(x, y, radius, -0.85, 0.85);
      ctx.stroke();
    }
  } else if (icon === "shield") {
    ctx.beginPath();
    ctx.moveTo(x, y - 15);
    ctx.lineTo(x + 12, y - 9);
    ctx.lineTo(x + 10, y + 5);
    ctx.lineTo(x, y + 14);
    ctx.lineTo(x - 10, y + 5);
    ctx.lineTo(x - 12, y - 9);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 5, y);
    ctx.stroke();
  } else {
    for (const offset of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(x + offset - 5, y - 7);
      ctx.lineTo(x + offset + 3, y);
      ctx.lineTo(x + offset - 5, y + 7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSkillBar() {
  const branches = CLASSES[selectedClass].branches;
  const skills = Object.values(branches).flatMap((branch) => branch.skills)
    .filter((skill) => skill.type === "active");
  const cardWidth = 76;
  const cardHeight = 48;
  const gap = 6;
  const totalWidth = skills.length * cardWidth + Math.max(0, skills.length - 1) * gap;
  const startX = (canvas.width - totalWidth) / 2;
  const y = canvas.height - cardHeight - 24;
  const level = localPlayerData?.level ?? 1;

  skills.forEach((skill, index) => {
    const x = startX + index * (cardWidth + gap);
    const unlocked = unlockedSkills.has(skill.id);
    const available = unlocked && level >= skill.level;
    const remaining = Math.max(0, ((skillCooldowns.get(skill.id) ?? 0) - Date.now()) / 1000);
    const color = available && remaining === 0 ? CLASSES[selectedClass].color : "#738792";
    ctx.fillStyle = available ? "rgba(7, 16, 26, 0.92)" : "rgba(7, 16, 26, 0.72)";
    ctx.fillRect(x, y, cardWidth, cardHeight);
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, cardWidth, cardHeight);
    ctx.textAlign = "center";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillStyle = available ? "#e8faff" : "#82909a";
    ctx.fillText(`${skill.key} · N${skill.level}`, x + cardWidth / 2, y + 12);
    ctx.font = "9px system-ui, sans-serif";
    const name = skill.name.length > 13 ? `${skill.name.slice(0, 12)}…` : skill.name;
    ctx.fillText(name, x + cardWidth / 2, y + 27);
    if (!unlocked) {
      ctx.fillText("VERROUILLÉ", x + cardWidth / 2, y + 41);
    } else if (remaining > 0) {
      ctx.fillStyle = "#f4d783";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillText(`${remaining.toFixed(1)} s`, x + cardWidth / 2, y + 42);
    } else {
      ctx.fillStyle = "#a8ff75";
      ctx.fillText("PRÊT", x + cardWidth / 2, y + 41);
    }
  });
}

function drawMinimap(time = 0) {
  const width = 156;
  const height = 112;
  const x = canvas.width - width - 18;
  const y = mobileControls.active
    ? Math.max(worldBoss ? 310 : 224, canvas.height - height - 165)
    : canvas.height - height - 18;
  ctx.fillStyle = "rgba(5, 12, 21, 0.86)";
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "rgba(53, 239, 255, 0.65)";
  ctx.strokeRect(x, y, width, height);
  ctx.fillStyle = "rgba(100, 150, 170, 0.14)";
  ctx.fillRect(x + 5, y + 5, width - 10, height - 10);
  for (const zone of weatherZones) {
    const radiusX = zone.radius / WORLD_SIZE * (width - 10);
    const radiusY = zone.radius / WORLD_SIZE * (height - 10);
    const centerX = x + 5 + zone.x / WORLD_SIZE * (width - 10);
    const centerY = y + 5 + zone.y / WORLD_SIZE * (height - 10);
    ctx.strokeStyle = zone.type === "storm" ? "#75dfff"
      : zone.type === "fog" ? "#b9c9dc" : "#9affc4";
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const chest of chests) {
    const markerX = x + 5 + chest.x / WORLD_SIZE * (width - 10);
    const markerY = y + 5 + chest.y / WORLD_SIZE * (height - 10);
    ctx.fillStyle = "#ffc85b";
    ctx.beginPath();
    ctx.arc(markerX, markerY, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const localClanTag = onlinePlayers.find((entry) => entry.id === localPlayerId)?.clanTag ?? "";
  for (const remote of onlinePlayers) {
    if (remote.id === localPlayerId
      || (isPositionInWeatherZone(remote, "fog")
        && !(localClanTag && remote.clanTag === localClanTag))) continue;
    const markerX = x + 5 + remote.x / WORLD_SIZE * (width - 10);
    const markerY = y + 5 + remote.y / WORLD_SIZE * (height - 10);
    if (localClanTag && remote.clanTag === localClanTag) {
      ctx.fillStyle = "#00e59b";
      ctx.shadowColor = "#00e59b";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(markerX, markerY, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if ((remote.bounty ?? 0) > 0) {
      drawBountyMinimapMarker(ctx, markerX, markerY, time);
    } else {
      ctx.fillStyle = remote.color;
      ctx.beginPath();
      ctx.arc(markerX, markerY, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (!spectatorMode) {
    const local = onlinePlayers.find((entry) => entry.id === localPlayerId);
    const markerX = x + 5 + player.x / WORLD_SIZE * (width - 10);
    const markerY = y + 5 + player.y / WORLD_SIZE * (height - 10);
    if ((local?.bounty ?? 0) > 0) {
      drawBountyMinimapMarker(ctx, markerX, markerY, time);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(markerX, markerY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const safeX = x + 5 + SAFE_ZONE.x / WORLD_SIZE * (width - 10);
  const safeY = y + 5 + SAFE_ZONE.y / WORLD_SIZE * (height - 10);
  ctx.fillStyle = "#69ffb5";
  ctx.shadowColor = "#3fffc2";
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.arc(safeX, safeY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.textAlign = "left";
  ctx.fillStyle = "#a9c5d0";
  ctx.font = "10px system-ui, sans-serif";
  ctx.fillText("CARTE", x + 7, y + height - 7);
}

function renderClassCards() {
  classCards.replaceChildren();
  for (const [classId, classData] of Object.entries(CLASSES)) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "class-card";
    card.dataset.classId = classId;
    card.setAttribute("aria-pressed", String(selectedClass === classId));
    card.style.setProperty("--class-color", classData.color);

    const name = document.createElement("strong");
    name.textContent = classData.name;
    const stats = [
      `${classData.stats.hp} PV`,
      `Vitesse ${classData.stats.speed}`,
      `Dash ${classData.stats.dashDistance}px`,
    ];
    if (classData.stats.dashCooldownMultiplier < 1) stats.push("Recharge rapide");
    if (classData.stats.knockbackMultiplier > 1) stats.push("Repoussement renforcé");
    for (const stat of stats) {
      const line = document.createElement("span");
      line.textContent = stat;
      card.append(line);
    }
    card.prepend(name);
    classCards.append(card);
  }
}

function applyClassStats(local) {
  const classData = CLASSES[local.playerClass] ?? CLASSES[selectedClass];
  if (!classData) return;
  const classChanged = selectedClass !== local.playerClass && local.playerClass in CLASSES;
  selectedClass = local.playerClass in CLASSES ? local.playerClass : selectedClass;
  localStorage.setItem("dash-slash-class", selectedClass);
  const now = Date.now();
  const activeBuff = (local.buffEndTime ?? 0) > now ? local.activeBuff : null;
  player.activeBuff = activeBuff;
  player.speed = classData.stats.speed;
  player.dashDistance = classData.stats.dashDistance * (activeBuff === "giant" ? 1.5 : 1);
  player.color = classData.color;
  const hasteSkill = Object.values(classData.branches)
    .flatMap((branch) => branch.skills)
    .find((skill) => skill.id === "haste");
  const haste = hasteSkill && unlockedSkills.has("haste")
    ? hasteSkill.effect.cooldownMultiplier
    : 1;
  player.dashCooldown = classData.stats.dashCooldownMultiplier
    * haste
    * (activeBuff === "haste" ? 0.5 : 1)
    * (isPositionInWeatherZone(local, "storm") ? 0.5 : 1);
  player.speed = classData.stats.speed * ((local.slowedUntil ?? 0) > now ? 0.5 : 1);
  player.mirrorShieldRemaining = Math.max(0, ((local.mirrorShieldUntil ?? 0) - now) / 1000);
  player.tripleDashRemaining = Math.max(0, ((local.tripleDashUntil ?? 0) - now) / 1000);
  player.tripleDashCharges = local.tripleDashCharges ?? 0;
  player.invulnerableRemaining = Math.max(0, ((local.invulnerableUntil ?? 0) - now) / 1000);
  player.stunnedRemaining = Math.max(player.stunnedRemaining, ((local.stunnedUntil ?? 0) - now) / 1000);
  player.hp = local.hp;
  if (classChanged) renderClassCards();
}

function shopInventorySignature(local = localPlayerData) {
  return JSON.stringify([
    local?.gold ?? 0,
    local?.ownedSkins ?? ["default"],
    local?.equippedSkin ?? "default",
    local?.ownedMounts ?? [],
    local?.equippedMount ?? null,
  ]);
}

function renderShopItems() {
  const isSkin = shopTab === "skin";
  const catalog = isSkin ? SKINS : MOUNTS;
  const ownedItems = isSkin
    ? localPlayerData?.ownedSkins ?? ["default"]
    : localPlayerData?.ownedMounts ?? [];
  const equippedItem = isSkin
    ? localPlayerData?.equippedSkin ?? "default"
    : localPlayerData?.equippedMount ?? null;
  const gold = localPlayerData?.gold ?? 0;
  const selectedTab = shopTab === "skin" ? "shop-tab-skins" : "shop-tab-mounts";

  for (const tab of shopTabs.querySelectorAll("[data-shop-tab]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.shopTab === shopTab));
  }
  shopItems.setAttribute("aria-labelledby", selectedTab);
  shopItems.replaceChildren();

  for (const [id, item] of Object.entries(catalog)) {
    const owned = ownedItems.includes(id);
    const equipped = equippedItem === id;
    const purchaseKey = `${shopTab}:${id}`;
    const pending = pendingCosmeticPurchases.has(purchaseKey);
    const article = document.createElement("article");
    article.className = "shop-item";

    const copy = document.createElement("div");
    copy.className = "shop-item-copy";
    const name = document.createElement("strong");
    name.textContent = item.name;
    const description = document.createElement("span");
    description.textContent = isSkin ? "Lame et traînée cosmétiques" : "Monture invocable avec V";
    const price = document.createElement("span");
    price.className = "shop-item-price";
    price.textContent = item.gold === 0 ? "Offert" : `🪙 ${item.gold}`;
    copy.append(name, description, price);

    const button = document.createElement("button");
    button.type = "button";
    button.dataset.cosmeticType = shopTab;
    button.dataset.cosmeticId = id;
    button.textContent = pending ? "Validation…" : equipped ? "Équipé" : owned ? "Équiper" : "Acheter";
    button.disabled = pending || equipped || (!owned && gold < item.gold);
    button.setAttribute(
      "aria-label",
      `${pending ? "Validation de" : equipped ? "Équipé :" : owned ? "Équiper" : "Acheter"} ${item.name}`,
    );
    article.append(copy, button);
    shopItems.append(article);
  }
  shopSnapshotKey = shopInventorySignature();
}

function syncShopInventory(local) {
  const gold = Number.isFinite(local.gold) ? Math.max(0, local.gold) : 0;
  goldCount.textContent = gold.toLocaleString("fr-FR");
  const signature = shopInventorySignature(local);
  if (shopOpen && signature !== shopSnapshotKey) renderShopItems();
  shopSnapshotKey = signature;
}

function profileSignature(local = localPlayerData) {
  const stats = local?.stats ?? {};
  return JSON.stringify([
    local?.pseudo,
    local?.playerClass,
    local?.clanTag,
    local?.level,
    stats.kills,
    stats.deaths,
    stats.kdRatio,
    stats.bossKills,
    stats.duelsWon,
    stats.chestsOpened,
    local?.achievements ?? [],
  ]);
}

function renderProfile() {
  const local = localPlayerData;
  if (!local) return;
  const stats = local.stats ?? {};
  const kills = Number.isSafeInteger(stats.kills) ? stats.kills : 0;
  const deaths = Number.isSafeInteger(stats.deaths) ? stats.deaths : 0;
  const ratio = Number.isFinite(stats.kdRatio)
    ? stats.kdRatio
    : kills / Math.max(1, deaths);

  profilePseudo.textContent = local.pseudo ?? "Joueur";
  profileClass.textContent = CLASSES[local.playerClass]?.name ?? "Inconnue";
  profileClan.textContent = local.clanTag ? `[${local.clanTag}]` : "Aucun clan";
  profileStats.replaceChildren();

  const statRows = [
    ["Éliminations", kills.toLocaleString("fr-FR")],
    ["Morts", deaths.toLocaleString("fr-FR")],
    ["Ratio K/D", ratio.toFixed(2)],
    ["Boss vaincus", (stats.bossKills ?? 0).toLocaleString("fr-FR")],
    ["Duels gagnés", (stats.duelsWon ?? 0).toLocaleString("fr-FR")],
    ["Coffres ouverts", (stats.chestsOpened ?? 0).toLocaleString("fr-FR")],
  ];
  for (const [label, value] of statRows) {
    const card = document.createElement("article");
    card.className = "profile-stat";
    const name = document.createElement("span");
    name.textContent = label;
    const total = document.createElement("strong");
    total.textContent = value;
    card.append(name, total);
    profileStats.append(card);
  }

  const unlockedAchievements = new Set(local.achievements ?? []);
  profileAchievements.replaceChildren();
  for (const achievement of ACHIEVEMENTS) {
    const unlocked = unlockedAchievements.has(achievement.id);
    const card = document.createElement("article");
    card.className = `profile-achievement ${unlocked ? "unlocked" : "locked"}`;
    const title = document.createElement("strong");
    title.textContent = achievement.title;
    const details = document.createElement("span");
    details.textContent = `${achievement.requirement} · +${achievement.rewardGold} 🪙${unlocked ? " · Débloqué" : ""}`;
    card.append(title, details);
    profileAchievements.append(card);
  }
  profileSnapshotKey = profileSignature(local);
}

function syncProfile() {
  const signature = profileSignature();
  if (profileOpen && signature !== profileSnapshotKey) renderProfile();
  profileSnapshotKey = signature;
}

function showNextAchievementToast() {
  const achievement = achievementToastQueue.shift();
  if (!achievement) {
    achievementToastTimer = null;
    return;
  }
  achievementToastTitle.textContent = achievement.title;
  achievementToastReward.textContent = `+${achievement.rewardGold} pièces d’or`;
  achievementToast.hidden = false;
  achievementToast.classList.remove("achievement-toast-show");
  void achievementToast.offsetWidth;
  achievementToast.classList.add("achievement-toast-show");
  achievementToastTimer = window.setTimeout(() => {
    achievementToast.hidden = true;
    achievementToast.classList.remove("achievement-toast-show");
    achievementToastTimer = null;
    showNextAchievementToast();
  }, 4000);
}

function queueAchievementToast(message) {
  if (typeof message?.title !== "string"
    || !Number.isSafeInteger(message.rewardGold)
    || message.rewardGold < 0) return;
  achievementToastQueue.push({
    title: message.title,
    rewardGold: message.rewardGold,
  });
  if (achievementToastTimer === null) showNextAchievementToast();
}

function toggleProfile(open = !profileOpen) {
  if (open && shopOpen) toggleShop(false);
  if (open && clanPanelOpen) toggleClanPanel(false);
  if (open && skillTreeOpen) toggleSkillTree(false);
  if (open && pauseMenuOpen) togglePause(false);
  profileOpen = joined && !spectatorMode && open;
  profilePanel.hidden = !profileOpen;
  profileToggle.setAttribute("aria-expanded", String(profileOpen));
  mobileControls.setGameActive(
    joined && !spectatorMode && !skillTreeOpen && !chatOpen && !clanPanelOpen && !pauseMenuOpen && !shopOpen && !profileOpen,
  );
  if (profileOpen) {
    keys.clear();
    renderProfile();
    profileClose.focus();
  } else {
    profileToggle.focus();
  }
}

function toggleShop(open = !shopOpen) {
  if (open && profileOpen) toggleProfile(false);
  if (open && clanPanelOpen) toggleClanPanel(false);
  if (open && skillTreeOpen) toggleSkillTree(false);
  if (open && pauseMenuOpen) togglePause(false);
  shopOpen = joined && !spectatorMode && open;
  shopPanel.hidden = !shopOpen;
  shopToggle.setAttribute("aria-expanded", String(shopOpen));
  mobileControls.setGameActive(
    joined && !spectatorMode && !skillTreeOpen && !chatOpen && !clanPanelOpen && !pauseMenuOpen && !shopOpen && !profileOpen,
  );
  if (shopOpen) {
    keys.clear();
    shopStatus.textContent = "";
    shopStatus.classList.remove("error");
    renderShopItems();
    shopClose.focus();
  } else {
    shopToggle.focus();
  }
}

function toggleSkillTree(open = !skillTreeOpen) {
  if (open && profileOpen) toggleProfile(false);
  if (open && shopOpen) toggleShop(false);
  if (open && clanPanelOpen) toggleClanPanel(false);
  skillTreeOpen = joined && open;
  mobileControls.setGameActive(joined && !spectatorMode && !skillTreeOpen && !chatOpen && !clanPanelOpen && !pauseMenuOpen && !shopOpen && !profileOpen);
  skillTree.hidden = !skillTreeOpen;
  if (skillTreeOpen) {
    renderSkillTree();
    skillTree.querySelector(".skill-node:not(:disabled)")?.focus();
  } else {
    skillTreeToggle.focus();
  }
}

function toggleClanPanel(open = !clanPanelOpen) {
  if (open && profileOpen) toggleProfile(false);
  if (open && shopOpen) toggleShop(false);
  if (open && skillTreeOpen) toggleSkillTree(false);
  clanPanelOpen = joined && !spectatorMode && open;
  clanPanel.hidden = !clanPanelOpen;
  clanToggle.setAttribute("aria-expanded", String(clanPanelOpen));
  mobileControls.setGameActive(joined && !spectatorMode && !skillTreeOpen && !chatOpen && !clanPanelOpen && !pauseMenuOpen && !shopOpen && !profileOpen);
  if (clanPanelOpen) {
    keys.clear();
    clanTagInput.value = localPlayerData?.clanTag ?? "";
    clanStatus.textContent = localPlayerData?.clanTag
      ? `Clan [${localPlayerData.clanTag}] actif.`
      : "Entrez un tag de trois lettres pour rejoindre un clan.";
    clanTagInput.focus();
  } else {
    clanToggle.focus();
  }
}

function renderSkillTree() {
  const classData = CLASSES[selectedClass];
  if (!classData) return;
  skillPointsLabel.textContent = `Points de compétence : ${skillPoints}`;
  skillTreeBranches.replaceChildren();

  for (const branch of Object.values(classData.branches)) {
    const section = document.createElement("article");
    section.className = "skill-branch";
    const title = document.createElement("h3");
    title.textContent = branch.name;
    section.append(title);
    for (const skill of branch.skills) {
      const unlocked = unlockedSkills.has(skill.id);
      const pending = pendingUnlocks.has(skill.id);
      const eligible = localPlayerData
        && localPlayerData.level >= skill.level
        && skillPoints >= skill.skillPointCost;
      const node = document.createElement("button");
      node.type = "button";
      node.className = `skill-node${unlocked ? " unlocked" : eligible ? " available" : ""}`;
      node.dataset.skillId = skill.id;
      node.disabled = unlocked || pending || !eligible;
      const name = document.createElement("strong");
      name.textContent = `Niv. ${skill.level} · ${skill.name}`;
      const details = document.createElement("span");
      const kind = skill.type === "passive" ? "Passif" : `Actif · ${skill.key}`;
      const state = unlocked ? "Débloquée" : pending ? "Validation…" : `${skill.skillPointCost} point requis`;
      details.textContent = `${kind} · ${state}`;
      node.append(name, details);
      section.append(node);
    }
    skillTreeBranches.append(section);
  }
}

function activeSkillsForKey(key) {
  return Object.values(CLASSES[selectedClass].branches)
    .flatMap((branch) => branch.skills)
    .filter((skill) => skill.type === "active"
      && skill.key.toLowerCase() === key
      && unlockedSkills.has(skill.id));
}

function useSkillForKey(key) {
  useSkillForKeyAt(key, null);
}

function useSkillForKeyAt(key, target) {
  if (pauseMenuOpen) return;
  const skill = activeSkillsForKey(key)[0];
  if (!skill || (skillCooldowns.get(skill.id) ?? 0) > Date.now()) return;
  const camera = cameraPosition();
  const { x, y } = target ?? screenToWorld(mouse, camera);
  const angle = Math.atan2(y - player.y, x - player.x);
  skillCooldowns.set(skill.id, Date.now() + skill.cooldownSeconds * 1000);
  network.useSkill(skill.id, x, y, angle);
}

function findNearestHostile() {
  const candidates = [
    ...enemies.map((enemy) => ({ x: enemy.x, y: enemy.y })),
    ...onlinePlayers
      .filter((entry) => entry.id !== localPlayerId && entry.hp > 0)
      .map((entry) => ({ x: entry.x, y: entry.y })),
  ];
  return candidates.reduce((nearest, candidate) => {
    const distance = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    return !nearest || distance < nearest.distance ? { ...candidate, distance } : nearest;
  }, null);
}

function useMobileSkill(key) {
  const target = findNearestHostile() ?? {
    x: player.x + Math.cos(player.angle) * 200,
    y: player.y + Math.sin(player.angle) * 200,
  };
  useSkillForKeyAt(key, target);
}

function skillName(skillId) {
  return Object.values(CLASSES[selectedClass].branches)
    .flatMap((branch) => branch.skills)
    .find((skill) => skill.id === skillId)?.name ?? skillId;
}

function handleSkillEffect(message) {
  if (!message || typeof message !== "object") return;
  if (message.playerId === localPlayerId && typeof message.skillId === "string") {
    skillCooldowns.set(message.skillId, Date.now() + (message.cooldownMs ?? 0));
  }
  if (message.skillId) pendingUnlocks.delete(message.skillId);
  const classData = CLASSES[message.playerClass] ?? CLASSES[selectedClass];
  const skill = Object.values(classData.branches)
    .flatMap((branch) => branch.skills)
    .find((entry) => entry.id === message.skillId);
  const effect = skill?.effect ?? {};
  const color = classData.color;
  const radius = message.radius || (effect.instantDash ? 42 : effect.durationSeconds ? 34 : 70);
  skillEffects.push({
    x: message.x,
    y: message.y,
    radius,
    color,
    life: 0.65,
    duration: 0.65,
  });
  if (message.playerId === localPlayerId) {
    player.x = message.playerX ?? player.x;
    player.y = message.playerY ?? player.y;
    player.hp = message.playerHp ?? player.hp;
    player.invulnerableRemaining = Math.max(
      player.invulnerableRemaining,
      (message.effect?.invulnerableUntil - Date.now()) / 1000,
    );
  }
}

renderClassCards();
classCards.addEventListener("click", (event) => {
  const card = event.target.closest("[data-class-id]");
  const classId = card?.dataset.classId;
  if (!classId || !Object.hasOwn(CLASSES, classId)) return;
  selectedClass = classId;
  localStorage.setItem("dash-slash-class", selectedClass);
  renderClassCards();
});

skillTreeToggle.addEventListener("click", () => toggleSkillTree());
skillTreeClose.addEventListener("click", () => toggleSkillTree(false));
pauseToggle.addEventListener("click", () => togglePause());
pauseClose.addEventListener("click", () => togglePause(false));
pauseResume.addEventListener("click", () => togglePause(false));
shopToggle.addEventListener("click", () => toggleShop());
shopClose.addEventListener("click", () => toggleShop(false));
profileToggle.addEventListener("click", () => toggleProfile());
profileClose.addEventListener("click", () => toggleProfile(false));
shopTabs.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-shop-tab]");
  if (!tab || !["skin", "mount"].includes(tab.dataset.shopTab)) return;
  shopTab = tab.dataset.shopTab;
  shopStatus.textContent = "";
  shopStatus.classList.remove("error");
  renderShopItems();
});
shopItems.addEventListener("click", (event) => {
  const button = event.target.closest("[data-cosmetic-id]");
  const type = button?.dataset.cosmeticType;
  const id = button?.dataset.cosmeticId;
  if (!button || button.disabled || !["skin", "mount"].includes(type) || !id) return;

  const purchaseKey = `${type}:${id}`;
  if (pendingCosmeticPurchases.has(purchaseKey)) return;
  pendingCosmeticPurchases.add(purchaseKey);
  shopStatus.classList.remove("error");
  shopStatus.textContent = "Achat en cours…";
  renderShopItems();
  network.buyCosmetic(type, id);
});
clanToggle.addEventListener("click", () => toggleClanPanel());
clanClose.addEventListener("click", () => toggleClanPanel(false));
clanTagInput.addEventListener("input", () => {
  clanTagInput.value = clanTagInput.value.replace(/[^a-z]/gi, "").toUpperCase().slice(0, 3);
});
clanForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const tag = clanTagInput.value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(tag)) {
    clanStatus.textContent = "Le tag doit contenir exactement trois lettres.";
    clanTagInput.focus();
    return;
  }
  pendingClanTag = tag;
  clanStatus.textContent = `Rejoindre le clan [${tag}]…`;
  network.setClan(tag);
});
clanLeaveButton.addEventListener("click", () => {
  pendingClanTag = "";
  clanStatus.textContent = "Quitter le clan…";
  clanTagInput.value = "";
  network.setClan("");
});
skillTreeBranches.addEventListener("click", (event) => {
  const node = event.target.closest("[data-skill-id]");
  const skillId = node?.dataset.skillId;
  if (!skillId || node.disabled || pendingUnlocks.has(skillId)) return;
  pendingUnlocks.add(skillId);
  skillTreeStatus.textContent = "";
  network.unlockSkill(skillId);
  renderSkillTree();
});

function connectToArena(pseudo, pin, isSpectator = false) {
  network = new Network(pseudo, pin, selectedClass, {
    connect: () => {
      if (spectatorMode) {
        mobileControls.setGameActive(false);
        joined = true;
        lobby.hidden = true;
        gameFrame.hidden = false;
        spectatorJoinButton.hidden = false;
        spectatorControls.hidden = false;
        skillTreeToggle.hidden = true;
        clanToggle.hidden = true;
        shopToggle.hidden = true;
        goldCounter.hidden = true;
        profileToggle.hidden = true;
        profilePanel.hidden = true;
        shopPanel.hidden = true;
        chatPanel.hidden = true;
        syncSpectatorTarget();
        statusMessage.textContent = "Observation en direct.";
        canvas.focus();
        return;
      }
      localPlayerId = network.id;
      statusMessage.textContent = "Connecté. Chargement du monde…";
    },
    connectError: (error) => {
      statusMessage.textContent = `Connexion impossible : ${error.message}`;
      if (isSpectator) {
        network?.disconnect();
        network = null;
        spectatorMode = false;
        joined = false;
        spectatorControls.hidden = true;
        clanToggle.hidden = false;
      }
    },
    players: (players) => {
      const previousPlayers = onlinePlayers;
      onlinePlayers = players;
      for (const remote of players) {
        if (remote.id === localPlayerId) continue;
        const previous = previousPlayers.find((entry) => entry.id === remote.id);
        if (!previous || remote.level <= previous.level) continue;
        const volume = getSpatialVolume(remote.x, remote.y);
        if (volume > 0) SoundFX.playLevelUp(volume);
      }
      if (spectatorMode) {
        syncSpectatorTarget();
        return;
      }
      const local = players.find((entry) => entry.id === localPlayerId);
      if (!local) return;
      if (localPlayerData && local.level > localPlayerData.level) SoundFX.playLevelUp();
      const progressChanged = skillPoints !== (local.skillPoints ?? 0)
        || localPlayerData?.level !== local.level
        || localPlayerData?.playerClass !== local.playerClass
        || (local.unlockedSkills ?? []).length !== unlockedSkills.size
        || (local.unlockedSkills ?? []).some((skillId) => !unlockedSkills.has(skillId));
      localPlayerData = local;
      shopToggle.hidden = false;
      goldCounter.hidden = false;
      profileToggle.hidden = false;
      syncShopInventory(local);
      syncProfile();
      if (pendingClanTag !== null && local.clanTag === pendingClanTag) {
        clanStatus.textContent = pendingClanTag
          ? `Vous avez rejoint le clan [${pendingClanTag}].`
          : "Vous avez quitté le clan.";
        clanTagInput.value = pendingClanTag;
        pendingClanTag = null;
      }
      skillPoints = local.skillPoints ?? 0;
      unlockedSkills = new Set(local.unlockedSkills ?? []);
      applyClassStats(local);
      if (skillTreeOpen && progressChanged) renderSkillTree();
      if (!joined) {
        player.x = local.x;
        player.y = local.y;
        joined = true;
        mobileControls.setGameActive(true);
        lobby.hidden = true;
        gameFrame.hidden = false;
        canvas.focus();
      }
    },
    orbs: (nextOrbs) => {
      orbs = nextOrbs;
      pendingOrbIds = new Set([...pendingOrbIds].filter((id) => orbs.some((orb) => orb.id === id)));
    },
    chests: (nextChests) => {
      chests = nextChests;
    },
    weatherZones: (zones) => {
      weatherZones = zones;
    },
    orbCollected: (orbId) => {
      const collectedLocally = pendingOrbIds.has(orbId);
      pendingOrbIds.delete(orbId);
      if (collectedLocally) SoundFX.playOrb(combo);
    },
    chatBroadcast: (message) => displayChatMessage(message),
    dash: (message) => applyRemoteDash(message),
    playerDamaged: (message) => applyPlayerDamage(message),
    worldBoss: (boss) => {
      worldBoss = boss;
      if (!boss) worldBossWarning = null;
    },
    worldBossDamaged: (message) => {
      if (!worldBoss || !Number.isFinite(message?.damage)) return;
      addFloatingText(`-${message.damage}`, worldBoss.x, worldBoss.y - 88, "#ff7137", 16);
      const volume = message.attackerId === localPlayerId ? 1 : getSpatialVolume(worldBoss.x, worldBoss.y);
      if (volume > 0) SoundFX.playHit(false, volume);
    },
    worldBossTelegraph: (warning) => {
      worldBossWarning = warning;
    },
    worldBossAttack: (attack) => {
      worldBossWarning = null;
      if (!attack || !Number.isFinite(attack.x) || !Number.isFinite(attack.y)) return;
      skillEffects.push({
        x: attack.x,
        y: attack.y,
        radius: attack.radius ?? 350,
        color: "#ff3b32",
        life: 0.8,
        duration: 0.8,
      });
    },
    worldBossDefeated: () => {
      worldBoss = null;
      worldBossWarning = null;
    },
    cosmeticPurchaseResult: (message) => {
      const key = `${message?.type}:${message?.id}`;
      pendingCosmeticPurchases.delete(key);
      if (localPlayerData && Number.isFinite(message?.gold)) {
        localPlayerData = { ...localPlayerData, gold: message.gold };
        syncShopInventory(localPlayerData);
      }
      shopStatus.classList.remove("error");
      shopStatus.textContent = message?.type === "skin"
        ? "Lame achetée et équipée."
        : "Monture achetée et équipée.";
      if (shopOpen) renderShopItems();
    },
    cosmeticPurchaseRejected: (message) => {
      pendingCosmeticPurchases.delete(`${message?.type}:${message?.id}`);
      shopStatus.classList.add("error");
      shopStatus.textContent = message?.reason === "insufficient-gold"
        ? "Vous n’avez pas assez de pièces d’or."
        : "Cet objet ne peut pas être acheté.";
      if (shopOpen) renderShopItems();
    },
    achievementUnlocked: (message) => queueAchievementToast(message),
    skillUnlocked: (message) => {
      if (message?.playerClass === selectedClass) {
        skillPoints = message.skillPoints;
        unlockedSkills = new Set(message.unlockedSkills);
        pendingUnlocks.delete(message.skillId);
        skillTreeStatus.textContent = `${skillName(message.skillId)} débloquée.`;
        if (skillTreeOpen) renderSkillTree();
      }
    },
    skillRejected: (message) => {
      if (message?.skillId) pendingUnlocks.delete(message.skillId);
      skillTreeStatus.textContent = message?.reason === "cooldown"
        ? "Cette compétence recharge encore."
        : "Compétence indisponible : vérifiez le niveau, la classe et vos points.";
      if (skillTreeOpen) renderSkillTree();
    },
    skillEffect: (message) => handleSkillEffect(message),
    skillActivated: (message) => applySkillActivation(message),
    abilityRejected: (message) => rejectSkill(message),
    mirrorShieldTriggered: (message) => applyMirrorShield(message),
    dashClash: (message) => applyDashClash(message),
    disconnect: () => {
      if (joined) statusMessage.textContent = "Connexion interrompue. Rechargez la page pour revenir.";
    },
  }, { spectator: isSpectator });
}

function joinArena(event) {
  event.preventDefault();
  if (network) return;
  spectatorMode = false;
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
  localStorage.setItem("dash-slash-class", selectedClass);
  statusMessage.textContent = "Connexion à l'arène…";
  connectToArena(pseudo, pin);
}

function startSpectating() {
  if (network) return;
  resetGame();
  joined = false;
  spectatorMode = true;
  spectatorFreeCamera = false;
  spectatorAutoFollowLeader = true;
  spectatorTargetId = null;
  spectatorCameraX = WORLD_SIZE / 2;
  spectatorCameraY = WORLD_SIZE / 2;
  localPlayerId = null;
  statusMessage.textContent = "Connexion à l'arène…";
  connectToArena("", "", true);
}

function leaveSpectating() {
  const connection = network;
  network = null;
  joined = false;
  mobileControls.setGameActive(false);
  spectatorMode = false;
  spectatorFreeCamera = false;
  spectatorControls.hidden = true;
  spectatorJoinButton.hidden = true;
  pauseMenuOpen = false;
  pauseMenu.hidden = true;
  pauseToggle.setAttribute("aria-expanded", "false");
  skillTreeToggle.hidden = false;
  clanToggle.hidden = false;
  clanPanelOpen = false;
  clanPanel.hidden = true;
  clanToggle.setAttribute("aria-expanded", "false");
  chatPanel.hidden = false;
  gameFrame.hidden = true;
  lobby.hidden = false;
  onlinePlayers = [];
  worldBoss = null;
  worldBossWarning = null;
  orbs = [];
  localPlayerId = null;
  keys.clear();
  resetGame();
  statusMessage.textContent = "Saisissez un pseudo et un PIN pour rejoindre l'arène.";
  connection?.disconnect();
}

lobby.addEventListener("submit", joinArena);
spectateButton.addEventListener("click", startSpectating);
spectatorJoinButton.addEventListener("click", leaveSpectating);
spectatorPrevious.addEventListener("click", () => cycleSpectatorTarget(-1));
spectatorNext.addEventListener("click", () => cycleSpectatorTarget(1));

function applyPlayerDamage(message) {
  if (!message || typeof message !== "object") return;
  const previousTarget = message.targetId === localPlayerId
    ? { x: player.x, y: player.y }
    : onlinePlayers.find((entry) => entry.id === message.targetId);
  const impactX = previousTarget?.x ?? message.targetX;
  const impactY = previousTarget?.y ?? message.targetY;
  if (Number.isFinite(message.damage) && message.damage > 0
    && Number.isFinite(impactX) && Number.isFinite(impactY)) {
    addFloatingText(`-${message.damage}`, impactX, impactY - 18, message.critical ? "#ffd46b" : "#ff8290", 17);
    if (message.critical) addFloatingText("CRITIQUE !", impactX, impactY - 37, "#ffe8a3", 12);
    const attacker = message.attackerId === localPlayerId
      ? player
      : onlinePlayers.find((entry) => entry.id === message.attackerId);
    const impactAngle = attacker
      ? Math.atan2(impactY - attacker.y, impactX - attacker.x)
      : 0;
    burst(impactX, impactY, impactAngle, message.critical ? "#fff0b0" : "#f7e7e7", 7);
    const attackerPosition = message.attackerId === localPlayerId
      ? player
      : onlinePlayers.find((entry) => entry.id === message.attackerId);
    const hitVolume = message.targetId === localPlayerId || message.attackerId === localPlayerId
      ? 1
      : getSpatialVolume(attackerPosition?.x ?? impactX, attackerPosition?.y ?? impactY);
    if (hitVolume > 0) {
      SoundFX.playHit(Boolean(message.critical), hitVolume);
    }
  }
  if (message.targetId === localPlayerId) {
    player.hp = message.targetHp;
    player.x = message.targetX;
    player.y = message.targetY;
    if (message.defeated || player.hp <= 0) {
      gameOver = player.hp <= 0;
      keys.clear();
      closeChat();
    }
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

function applyRemoteDash(message) {
  if (!message || message.id === localPlayerId
    || ![message.startX, message.startY, message.endX, message.endY].every(Number.isFinite)) return;
  const remote = onlinePlayers.find((entry) => entry.id === message.id);
  const color = CLASSES[remote?.playerClass]?.color ?? remote?.color ?? "#35efff";
  const giant = remote?.activeBuff === "giant" && remote.buffEndTime > Date.now();
  addSlashEffect(message, color, true, giant);
}

function applyDashClash(message) {
  if (!message || typeof message !== "object" || !message.positions) return;
  const clashVolume = message.playerIds?.includes(localPlayerId) ? 1 : getSpatialVolume(message.x, message.y);
  if (clashVolume > 0) SoundFX.playClash(clashVolume);
  const localPosition = message.positions[localPlayerId];
  if (localPosition) player.cancelDash(localPosition.x, localPosition.y);
  onlinePlayers = onlinePlayers.map((entry) => {
    const position = message.positions[entry.id];
    return position ? { ...entry, ...position } : entry;
  });
  whiteBurst(message.x, message.y);
  hitstop = 0.05;
  shake = 7;
}

function applyMirrorShield(message) {
  if (message?.targetId === localPlayerId) player.mirrorShieldRemaining = 0;
  if (message?.attackerId === localPlayerId) {
    player.applyStun(message.stunDurationMs / 1000);
    displayChatMessage({ pseudo: "Arène", text: "Bouclier Miroir : vous êtes étourdi !", color: "#bd63ff" });
  }
}

function applySkillActivation(message) {
  if (!message || typeof message !== "object") return;
  const skillVolume = message.playerId === localPlayerId ? 1 : getSpatialVolume(message.x, message.y);
  if (skillVolume > 0) SoundFX.playSkill(message.skill, skillVolume);
  if (message.playerId === localPlayerId) {
    player.confirmAbility(message.skill, message.cooldownMs / 1000, message.activeMs / 1000);
    if (message.skill === "tripleDash") player.tripleDashCharges = 3;
  }
  if (message.skill === "shockwave") {
    skillEffects.push({ x: message.x, y: message.y, radius: 220, color: "#ffc857", life: 0.65, duration: 0.65 });
  } else if (message.skill === "mirrorShield") {
    skillEffects.push({ x: message.x, y: message.y, radius: 46, color: "#bd63ff", life: 0.55, duration: 0.55 });
  } else if (message.skill === "tripleDash") {
    skillEffects.push({ x: message.x, y: message.y, radius: 72, color: "#35efff", life: 0.45, duration: 0.45 });
  }
}

function rejectSkill(message) {
  if (message?.skillId) {
    pendingUnlocks.delete(message.skillId);
    skillCooldowns.delete(message.skillId);
  }
  if (skillTreeOpen) renderSkillTree();
  if (message?.skill) player.rejectAbility(message.skill);
}

function whiteBurst(x, y) {
  for (let i = 0; i < 24; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 100 + Math.random() * 230;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.65,
      duration: 0.65,
      color: "#ffffff",
      size: 2,
    });
  }
}

function activateAbility(skill) {
  const local = onlinePlayers.find((entry) => entry.id === localPlayerId);
  if (!local || !player.useAbility(skill, local.level)) return;
  network.useAbility(skill);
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
  mobileControls.setGameActive(false);
  keys.clear();
  chatForm.hidden = false;
  chatHint.hidden = true;
  chatInput.focus();
}

function closeChat() {
  chatOpen = false;
  mobileControls.setGameActive(joined && !spectatorMode && !gameOver && player.hp > 0
    && !skillTreeOpen && !clanPanelOpen && !pauseMenuOpen && !shopOpen && !profileOpen);
  chatInput.blur();
  chatInput.value = "";
  chatForm.hidden = true;
  chatHint.hidden = false;
  canvas.focus();
}

chatInput.addEventListener("keydown", (e) => {
  e.stopPropagation();
  if (e.key === "Escape") {
    e.preventDefault();
    closeChat();
  }
});
chatInput.addEventListener("keyup", (e) => e.stopPropagation());

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (text) network.sendChatMessage(text);
  closeChat();
});

window.addEventListener("keydown", (event) => {
  const activeTag = document.activeElement?.tagName;
  if (activeTag === "INPUT" || activeTag === "TEXTAREA") {
    keys.clear();
    if (event.key !== "Escape") return;
  }
  const key = event.key.toLowerCase();
  if (joined && !spectatorMode && event.key === "Enter" && !chatOpen && !clanPanelOpen && !shopOpen && !profileOpen) {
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
  if (clanPanelOpen) {
    if (event.key === "Escape") {
      event.preventDefault();
      toggleClanPanel(false);
    } else {
      keys.clear();
    }
    return;
  }
  if (skillTreeOpen && event.key === "Escape") {
    event.preventDefault();
    toggleSkillTree(false);
    return;
  }
  if (key === "m" && !(event.target instanceof HTMLInputElement)) {
    event.preventDefault();
    const muted = SoundFX.toggleMute();
    soundToggle.textContent = muted ? "🔇" : "🔊";
    soundToggle.setAttribute("aria-label", muted ? "Activer le son" : "Couper le son");
    soundToggle.setAttribute("aria-pressed", String(muted));
    if (joined) {
      displayChatMessage({
        pseudo: "Arène",
        text: muted ? "Son désactivé." : "Son activé.",
        color: muted ? "#d7b86e" : "#62efff",
      });
    }
    return;
  }
  if (shopOpen) {
    if (event.key === "Escape" || key === "b") {
      event.preventDefault();
      toggleShop(false);
    }
    keys.clear();
    return;
  }
  if (profileOpen) {
    if (event.key === "Escape" || key === "p") {
      event.preventDefault();
      toggleProfile(false);
    }
    keys.clear();
    return;
  }
  if (pauseMenuOpen) {
    if (event.key === "Escape") {
      event.preventDefault();
      togglePause(false);
    }
    keys.clear();
    return;
  }
  if (joined && !gameOver && event.key === "Escape") {
    event.preventDefault();
    togglePause();
    return;
  }
  if (spectatorMode) {
    if (key === "arrowleft" || key === "arrowright") {
      event.preventDefault();
      if (!event.repeat) cycleSpectatorTarget(key === "arrowleft" ? -1 : 1);
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
      if (!spectatorFreeCamera) {
        const camera = cameraPosition();
        spectatorCameraX = camera.x + canvas.width / (2 * camera.scale);
        spectatorCameraY = camera.y + canvas.height / (2 * camera.scale);
      }
      spectatorFreeCamera = true;
      spectatorAutoFollowLeader = false;
      updateSpectatorStatus();
      return;
    }
    if (["z", "q", "s", "d", "w", "a"].includes(key)) {
      event.preventDefault();
      keys.add(key);
    }
    return;
  }
  if (joined && key === "b" && !(event.target instanceof HTMLInputElement)) {
    event.preventDefault();
    toggleShop();
    return;
  }
  if (joined && key === "p" && !(event.target instanceof HTMLInputElement)) {
    event.preventDefault();
    toggleProfile();
    return;
  }
  if (joined && key === "g" && event.target !== clanTagInput) {
    event.preventDefault();
    toggleClanPanel();
    return;
  }
  if (joined && key === "t") {
    event.preventDefault();
    toggleSkillTree();
    return;
  }
  if (skillTreeOpen) {
    if (event.key === "Escape") toggleSkillTree(false);
    keys.clear();
    event.preventDefault();
    return;
  }
  if (joined && (key === "r" || (key === "a" && activeSkillsForKey(key).length > 0))) {
    event.preventDefault();
    useSkillForKey(key);
    return;
  }
  if (["z", "q", "s", "d", "w", "a", "arrowup", "arrowleft", "arrowdown", "arrowright"].includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
});

window.addEventListener("keyup", (event) => {
  const activeTag = document.activeElement?.tagName;
  if (activeTag === "INPUT" || activeTag === "TEXTAREA") {
    keys.clear();
    return;
  }
  keys.delete(event.key.toLowerCase());
});
window.addEventListener("blur", () => keys.clear());

function startDashAt(x, y) {
  if (!joined || spectatorMode || gameOver || chatOpen || pauseMenuOpen || shopOpen || profileOpen || jumpFlight) return;
  player.aim(x, y);
  if (player.startDash(x, y, WORLD_SIZE, WORLD_SIZE)) {
    addSlashEffect(player.dash, player.color, false, player.activeBuff === "giant");
    network.sendDash(player.dash);
  }
}

function startMobileDash(direction, joystickActive) {
  let target;
  if (joystickActive) {
    target = {
      x: player.x + direction.x * player.dashDistance,
      y: player.y + direction.y * player.dashDistance,
    };
  } else {
    target = findNearestHostile() ?? {
      x: player.x + Math.cos(player.angle) * player.dashDistance,
      y: player.y + Math.sin(player.angle) * player.dashDistance,
    };
  }
  startDashAt(target.x, target.y);
}

canvas.addEventListener("mousemove", (event) => {
  if (pauseMenuOpen) return;
  mouse = canvasPoint(event);
});

canvas.addEventListener("mousedown", (event) => {
  if (event.button !== 0 || !joined || spectatorMode || gameOver || chatOpen || pauseMenuOpen || shopOpen || profileOpen || jumpFlight) return;
  mouse = canvasPoint(event);
  const camera = cameraPosition();
  const { x: worldX, y: worldY } = screenToWorld(mouse, camera);
  startDashAt(worldX, worldY);
});

function frame(time) {
  const frameDt = Math.min((time - previousTime) / 1000, 0.05);
  previousTime = time;
  const targetZoom = jumpFlight ? 0.82 : 1;
  cameraZoom += (targetZoom - cameraZoom) * (1 - Math.exp(-7 * frameDt));
  let dt = frameDt;
  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - frameDt);
    dt = 0;
  }

  if (spectatorMode && spectatorFreeCamera && dt > 0) {
    const horizontal = Number(keys.has("d")) - Number(keys.has("q") || keys.has("a"));
    const vertical = Number(keys.has("s")) - Number(keys.has("z") || keys.has("w"));
    const length = Math.hypot(horizontal, vertical);
    if (length > 0) {
      const speed = 600 * dt / length;
      spectatorCameraX = Math.max(0, Math.min(WORLD_SIZE, spectatorCameraX + horizontal * speed));
      spectatorCameraY = Math.max(0, Math.min(WORLD_SIZE, spectatorCameraY + vertical * speed));
    }
  }

  if (joined && !spectatorMode && !gameOver && dt > 0) {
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
        if (hit === "damaged" || hit === "killed") SoundFX.playHit();
        if (hit === "killed") {
          enemies.splice(i, 1);
          player.cooldownRemaining = 0;
          combo++;
          score += combo;
          dashHadKill = true;
          hitstop = 0.04;
          shake = 5;
          burst(enemy.x, enemy.y, player.angle);
          continue;
        }
        if (hit === "damaged") enemy.repelFrom(player.x, player.y);
      }

      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      if (!player.invulnerable && enemy.touchCooldown === 0
        && dx * dx + dy * dy <= (enemy.radius + player.radius) ** 2) {
        network.reportEnemyContact();
        enemy.repelFrom(player.x, player.y);
      }
    }

    const movementKeys = new Set(keys);
    const mobileMovement = mobileControls.movement;
    if (mobileControls.active && mobileMovement.active) {
      if (mobileMovement.x > 0.12) movementKeys.add("d");
      if (mobileMovement.x < -0.12) movementKeys.add("q");
      if (mobileMovement.y > 0.12) movementKeys.add("s");
      if (mobileMovement.y < -0.12) movementKeys.add("z");
    }

    if (jumpFlight) {
      player.update(dt, noKeys, WORLD_SIZE, WORLD_SIZE);
      updateJumpFlight(dt);
    } else {
      player.update(dt, movementKeys, WORLD_SIZE, WORLD_SIZE);
      if (!checkPortal()) checkJumpPad();
    }
    if (!pauseMenuOpen) {
      const camera = cameraPosition();
      const worldMouse = screenToWorld(mouse, camera);
      if (mobileControls.active) {
        if (mobileMovement.active) {
          player.aim(
            player.x + mobileMovement.x * 100,
            player.y + mobileMovement.y * 100,
          );
        }
      } else {
        player.aim(worldMouse.x, worldMouse.y);
      }
    }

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

    if (player.hp <= 0 && !gameOver) {
      gameOver = true;
      keys.clear();
      closeChat();
    }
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
  for (let i = slashEffects.length - 1; i >= 0; i--) {
    slashEffects[i].life -= dt;
    if (slashEffects[i].life <= 0) slashEffects.splice(i, 1);
  }
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    floatingTexts[i].life -= dt;
    if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
  }
  for (let i = skillEffects.length - 1; i >= 0; i--) {
    skillEffects[i].life -= dt;
    if (skillEffects[i].life <= 0) skillEffects.splice(i, 1);
  }

  const camera = cameraPosition();
  const animationTime = time / 1000;
  drawArenaGround(ctx, camera.x, camera.y, canvas.width, canvas.height, WORLD_SIZE, animationTime, camera.scale);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  ctx.scale(camera.scale, camera.scale);
  ctx.translate(-camera.x, -camera.y);
  const viewWidth = canvas.width / camera.scale;
  const viewHeight = canvas.height / camera.scale;
  drawPillars(ctx, camera.x, camera.y, viewWidth, viewHeight, animationTime);
  drawWeatherZones(ctx, weatherZones, animationTime);
  drawSafeZone(ctx, animationTime);
  drawWorldBossWarning(ctx, worldBossWarning, animationTime);
  drawWorldBoss(ctx, worldBoss, animationTime);
  drawJumpPads(ctx, animationTime);
  drawPortals(ctx, animationTime, portalCooldowns, performance.now());
  drawJumpTrail(ctx, jumpFlight);
  for (const effect of skillEffects) {
    const progress = 1 - effect.life / effect.duration;
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = effect.color;
    ctx.lineWidth = 4;
    ctx.shadowColor = effect.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, Math.max(10, effect.radius * progress), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const chest of chests) drawTreasureChest(ctx, chest, animationTime);
  for (const orb of orbs) drawEnergyCrystal(ctx, orb, animationTime);
  for (const enemy of enemies) enemy.draw(ctx, animationTime);
  for (const remote of onlinePlayers) {
    if (remote.id !== localPlayerId) drawRemotePlayer(remote, animationTime);
  }
  const local = onlinePlayers.find((entry) => entry.id === localPlayerId);
  if (!spectatorMode) {
    ctx.save();
    if ((local?.invisibleUntil ?? 0) > Date.now()) ctx.globalAlpha = 0.1;
    const activeBuff = (local?.buffEndTime ?? 0) > Date.now() ? local.activeBuff : null;
    drawBuffEffect(ctx, {
      x: player.x,
      y: player.y,
      buff: activeBuff,
      time: animationTime,
      angle: player.angle,
    });
    player.draw(ctx, {
      classId: selectedClass,
      time: animationTime,
      moving: mobileControls.movement.active
        || ["z", "q", "s", "d", "w", "a", "arrowup", "arrowleft", "arrowdown", "arrowright"]
          .some((key) => keys.has(key)),
    });
    drawPlayerLabel(
      player.x,
      player.y,
      local?.pseudo ?? pseudoInput.value,
      player.hp,
      player.color,
      16,
      local?.level,
      CLASSES[local?.playerClass ?? selectedClass]?.stats.hp ?? 100,
      local?.clanTag ?? "",
    );
    if ((local?.bounty ?? 0) > 0) drawBountyAura(ctx, player.x, player.y, animationTime);
    ctx.restore();
  }
  for (const effect of slashEffects) drawSlashEffect(effect);
  for (const particle of particles) {
    ctx.globalAlpha = particle.life / (particle.duration ?? 0.65);
    ctx.fillStyle = particle.color;
    ctx.strokeStyle = particle.color;
    ctx.lineWidth = particle.size ?? 2;
    ctx.lineCap = "round";
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.moveTo(particle.x, particle.y);
    ctx.lineTo(particle.x - particle.vx * 0.035, particle.y - particle.vy * 0.035);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  for (const effect of floatingTexts) drawFloatingText(effect);
  ctx.restore();

  const vignette = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.22,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.78,
  );
  vignette.addColorStop(0, "rgba(2, 4, 9, 0)");
  vignette.addColorStop(0.62, "rgba(2, 4, 9, 0.12)");
  vignette.addColorStop(1, "rgba(2, 4, 9, 0.7)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(5, 12, 21, 0.9)";
  ctx.fillRect(0, 0, canvas.width, 48);
  ctx.fillStyle = "#b9d1da";
  ctx.textAlign = "left";
  ctx.font = "14px system-ui, sans-serif";
  if (spectatorMode) {
    ctx.fillStyle = "#f4d783";
    ctx.fillText(
      canvas.width < 640
        ? spectatorFreeCamera ? "CAMÉRA LIBRE" : "SPECTATEUR"
        : spectatorFreeCamera ? "SPECTATEUR · CAMÉRA LIBRE" : "SPECTATEUR · EN DIRECT",
      18,
      27,
    );
    ctx.fillStyle = "#b9d1da";
    if (canvas.width < 640) {
      ctx.textAlign = "right";
      ctx.fillText(`Joueurs ${onlinePlayers.length}`, canvas.width - 14, 27);
      ctx.textAlign = "left";
    } else {
      ctx.fillText(`Joueurs ${onlinePlayers.length}`, 270, 27);
    }
  } else if (canvas.width < 640) {
    ctx.fillText(`PV ${player.hp} / ${CLASSES[selectedClass].stats.hp}`, 12, 27);
    ctx.textAlign = "right";
    ctx.fillText(`N${local?.level ?? 1} · XP ${local?.xp ?? 0}`, canvas.width - 14, 27);
    ctx.textAlign = "left";
  } else {
    ctx.fillText(`PV ${player.hp} / ${CLASSES[selectedClass].stats.hp}`, 18, 27);
    ctx.fillText(`Vague ${wave}`, 145, 27);
    ctx.fillText(`Score ${score + (local?.score ?? 0)}`, 270, 27);
    ctx.fillText(`Combo x${combo}`, 410, 27);
    ctx.fillText(`Joueurs ${onlinePlayers.length}`, 540, 27);
    ctx.fillText(`N${local?.level ?? 1} · XP ${local?.xp ?? 0}`, 675, 27);
  }
  drawWeatherBadge(
    spectatorMode
      ? spectatorFreeCamera ? null : getSpectatorTarget()
      : player,
    animationTime,
  );
  drawLeaderboard();
  drawWorldBossHealthBar(
    ctx,
    worldBoss,
    canvas.width,
    animationTime,
    mobileControls.active && canvas.width < 640 ? 100 : 55,
  );
  drawMinimap(animationTime);
  if (!spectatorMode) {
    if (!mobileControls.active) drawSkillBar();
    drawExperienceBar(local);
  }

  if (gameOver) {
    ctx.fillStyle = "rgba(4, 8, 15, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff5570";
    ctx.font = "bold 48px system-ui, sans-serif";
    ctx.fillText("GAME OVER", canvas.width / 2, 275);
    const replayX = (canvas.width - replayButton.width) / 2;
    const replayY = (canvas.height - replayButton.height) / 2 + 50;
    ctx.fillStyle = "#12303b";
    ctx.strokeStyle = "#35efff";
    ctx.lineWidth = 2;
    ctx.fillRect(replayX, replayY, replayButton.width, replayButton.height);
    ctx.strokeRect(replayX, replayY, replayButton.width, replayButton.height);
    ctx.fillStyle = "#e8faff";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillText("Rejouer", canvas.width / 2, replayY + 35);
  }

  requestAnimationFrame(frame);
}

canvas.addEventListener("click", (event) => {
  if (!gameOver) return;
  const point = canvasPoint(event);
  const width = replayButton.width;
  const height = replayButton.height;
  const x = (canvas.width - width) / 2;
  const y = (canvas.height - height) / 2 + 50;
  if (point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height) resetGame();
});

requestAnimationFrame(frame);
