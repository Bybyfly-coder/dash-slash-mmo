import { CLASSES } from "./classes.js";

const TILE_SIZE = 320;
const TWO_PI = Math.PI * 2;
let floorPattern;
let pillars;

export const SAFE_ZONE = Object.freeze({ x: 450, y: 450, radius: 280 });
const ARENA_CENTER = 1500;
const PAD_RING_RADIUS = 510;

export const JUMP_PADS = Array.from({ length: 6 }, (_, index) => {
  const radialAngle = index * TWO_PI / 6;
  const x = ARENA_CENTER + Math.cos(radialAngle) * PAD_RING_RADIUS;
  const y = ARENA_CENTER + Math.sin(radialAngle) * PAD_RING_RADIUS;
  const pointsInward = index % 2 === 1;
  return {
    id: `jump-pad-${index + 1}`,
    x,
    y,
    angle: radialAngle + (pointsInward ? Math.PI : 0),
  };
});

export const PORTALS = [
  { id: "portal-northwest", pairId: "portal-southeast", x: 260, y: 260, color: "#b46cff" },
  { id: "portal-southeast", pairId: "portal-northwest", x: 2740, y: 2740, color: "#57edff" },
  { id: "portal-northeast", pairId: "portal-southwest", x: 2740, y: 260, color: "#57edff" },
  { id: "portal-southwest", pairId: "portal-northeast", x: 260, y: 2740, color: "#b46cff" },
];

function createOffscreenCanvas(width, height) {
  if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function drawCrack(ctx, x, y, length, angle, random) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  let px = x;
  let py = y;
  let direction = angle;
  const segments = 3 + Math.floor(random() * 4);
  for (let i = 0; i < segments; i++) {
    direction += (random() - 0.5) * 0.9;
    px += Math.cos(direction) * length / segments;
    py += Math.sin(direction) * length / segments;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function createFloorPattern() {
  const tile = createOffscreenCanvas(TILE_SIZE, TILE_SIZE);
  const ctx = tile.getContext("2d");
  const random = seededRandom(481516);
  const stone = ctx.createLinearGradient(0, 0, TILE_SIZE, TILE_SIZE);
  stone.addColorStop(0, "#1a2028");
  stone.addColorStop(0.48, "#111820");
  stone.addColorStop(1, "#20232a");
  ctx.fillStyle = stone;
  ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

  const cell = TILE_SIZE / 2;
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < 2; column++) {
      const x = column * cell;
      const y = row * cell;
      const inset = 4 + random() * 4;
      const shade = Math.floor(random() * 12);
      ctx.fillStyle = `rgb(${25 + shade} ${31 + shade} ${39 + shade})`;
      ctx.beginPath();
      ctx.moveTo(x + inset, y + inset);
      ctx.lineTo(x + cell - inset, y + inset + random() * 4);
      ctx.lineTo(x + cell - inset - random() * 5, y + cell - inset);
      ctx.lineTo(x + inset + random() * 5, y + cell - inset - random() * 4);
      ctx.closePath();
      ctx.fill();

      const sheen = ctx.createLinearGradient(x, y, x + cell, y + cell);
      sheen.addColorStop(0, "rgba(190, 213, 224, 0.055)");
      sheen.addColorStop(0.5, "rgba(4, 8, 14, 0)");
      sheen.addColorStop(1, "rgba(0, 0, 0, 0.22)");
      ctx.fillStyle = sheen;
      ctx.fill();

      for (let grain = 0; grain < 24; grain++) {
        ctx.fillStyle = random() > 0.5 ? "rgba(199, 205, 196, 0.08)" : "rgba(0, 0, 0, 0.18)";
        ctx.fillRect(x + random() * cell, y + random() * cell, 1 + random() * 2, 1);
      }

      if (random() > 0.32) {
        ctx.strokeStyle = "rgba(4, 8, 12, 0.9)";
        ctx.lineWidth = 3;
        drawCrack(ctx, x + cell * random(), y + cell * random(), 28 + random() * 40, random() * TWO_PI, random);
        ctx.strokeStyle = "rgba(144, 158, 158, 0.18)";
        ctx.lineWidth = 1;
        drawCrack(ctx, x + cell * random(), y + cell * random(), 18 + random() * 30, random() * TWO_PI, random);
      }

      if (random() > 0.55) {
        const moss = ctx.createRadialGradient(x + 18, y + cell - 14, 1, x + 20, y + cell - 14, 35);
        moss.addColorStop(0, "rgba(82, 124, 77, 0.32)");
        moss.addColorStop(1, "rgba(39, 67, 45, 0)");
        ctx.fillStyle = moss;
        ctx.fillRect(x, y, cell, cell);
        for (let tuft = 0; tuft < 8; tuft++) {
          ctx.fillStyle = `rgba(94, 135, 80, ${0.12 + random() * 0.2})`;
          ctx.fillRect(x + random() * 42, y + cell - random() * 32, 2, 1 + random() * 4);
        }
      }
    }
  }

  ctx.strokeStyle = "rgba(2, 6, 11, 0.95)";
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, TILE_SIZE, TILE_SIZE);
  ctx.strokeStyle = "rgba(104, 119, 128, 0.14)";
  ctx.lineWidth = 1;
  ctx.strokeRect(5, 5, TILE_SIZE - 10, TILE_SIZE - 10);

  const runeX = TILE_SIZE - 42;
  const runeY = TILE_SIZE - 38;
  ctx.save();
  ctx.translate(runeX, runeY);
  ctx.rotate(-0.2);
  ctx.strokeStyle = "rgba(96, 198, 185, 0.28)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, TWO_PI);
  ctx.moveTo(-9, 0);
  ctx.lineTo(9, 0);
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 9);
  ctx.moveTo(-6, -6);
  ctx.lineTo(6, 6);
  ctx.moveTo(6, -6);
  ctx.lineTo(-6, 6);
  ctx.stroke();
  ctx.fillStyle = "rgba(87, 205, 188, 0.28)";
  ctx.shadowColor = "#46d5c3";
  ctx.shadowBlur = 8;
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();

  return ctx.createPattern(tile, "repeat");
}

function getPillars() {
  if (pillars) return pillars;
  const random = seededRandom(732051);
  pillars = [];
  for (let i = 0; i < 44; i++) {
    pillars.push({
      x: 120 + random() * 2760,
      y: 120 + random() * 2760,
      scale: 0.7 + random() * 0.65,
      rotation: random() * TWO_PI,
      hue: random() > 0.75 ? "#7a9c92" : "#59646b",
    });
  }
  return pillars;
}

function pathPolygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}

function drawCurvedBlade(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.shadowColor = "#8ff9ed";
  ctx.shadowBlur = 9;
  ctx.fillStyle = "#b9d8d1";
  ctx.strokeStyle = "#e7fff7";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.quadraticCurveTo(3, -13, 16, -18);
  ctx.quadraticCurveTo(10, -5, 1, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#725b49";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-7, 7);
  ctx.lineTo(-1, 1);
  ctx.stroke();
  ctx.restore();
}

function drawAssassin(ctx, color, stride) {
  ctx.save();
  ctx.translate(-2 - stride * 0.3, 0);
  ctx.fillStyle = "#10151d";
  ctx.strokeStyle = "#3e5059";
  ctx.lineWidth = 1.5;
  pathPolygon(ctx, [[-19, -10], [-7, -15], [2, -10], [14, -4], [11, 12], [-5, 19], [-18, 11]]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#26333b";
  ctx.beginPath();
  ctx.ellipse(-2, 0, 10, 14, -0.15, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = "#0c1219";
  ctx.beginPath();
  ctx.ellipse(2, -1, 8, 9, 0.2, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.ellipse(7, -2, 2.5, 1.5, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawTitan(ctx, color, stride) {
  ctx.save();
  ctx.translate(0, stride * 0.2);
  ctx.fillStyle = "#262a2d";
  ctx.strokeStyle = "#79817e";
  ctx.lineWidth = 2;
  pathPolygon(ctx, [[-17, -12], [-10, -18], [8, -16], [18, -8], [16, 11], [7, 18], [-12, 16], [-19, 7]]);
  ctx.fill();
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.fillStyle = "#59605d";
    ctx.strokeStyle = "#a3a99d";
    ctx.lineWidth = 1;
    pathPolygon(ctx, [[side * 7, -10], [side * 19, -16], [side * 25, -9], [side * 20, 1], [side * 9, 2]]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(side * 17, -7, 2, 0, TWO_PI);
    ctx.fill();
  }
  ctx.fillStyle = "#96958a";
  ctx.beginPath();
  ctx.ellipse(2, 0, 8, 11, 0.12, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = "#303337";
  ctx.beginPath();
  ctx.ellipse(8, -1, 4, 6, 0, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawMage(ctx, color, stride) {
  ctx.save();
  ctx.translate(-2, 0);
  ctx.fillStyle = "#191526";
  ctx.strokeStyle = "#5f5272";
  ctx.lineWidth = 1.5;
  pathPolygon(ctx, [[-12, -9], [0, -17 - stride * 0.2], [14, -9], [18, 5], [8, 20], [-12, 16], [-19, 4]]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3a2a4d";
  pathPolygon(ctx, [[-8, -12], [0, -17], [9, -11], [12, 6], [1, 16], [-9, 8]]);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(-2, -10);
  ctx.lineTo(1, 10);
  ctx.moveTo(4, -7);
  ctx.lineTo(9, 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#d9c9e8";
  ctx.beginPath();
  ctx.ellipse(5, -2, 5, 7, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = "#251b31";
  ctx.beginPath();
  ctx.ellipse(7, -3, 4, 5, 0, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(10, -4, 2, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

export function drawArenaGround(ctx, cameraX, cameraY, width, height, worldSize, time = 0, scale = 1) {
  ctx.clearRect(0, 0, width, height);
  if (!floorPattern) floorPattern = createFloorPattern();
  const viewWidth = width / scale;
  const viewHeight = height / scale;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-cameraX, -cameraY);
  ctx.fillStyle = floorPattern;
  ctx.fillRect(0, 0, worldSize, worldSize);

  ctx.strokeStyle = "rgba(113, 170, 174, 0.055)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const grid = 160;
  for (let x = Math.floor(cameraX / grid) * grid; x <= cameraX + viewWidth; x += grid) {
    ctx.moveTo(x, cameraY);
    ctx.lineTo(x, cameraY + viewHeight);
  }
  for (let y = Math.floor(cameraY / grid) * grid; y <= cameraY + viewHeight; y += grid) {
    ctx.moveTo(cameraX, y);
    ctx.lineTo(cameraX + viewWidth, y);
  }
  ctx.stroke();

  const pulse = 0.55 + Math.sin(time * 1.2) * 0.13;
  ctx.save();
  ctx.shadowColor = "#ff492c";
  ctx.shadowBlur = 16 + Math.sin(time * 3) * 5;
  ctx.strokeStyle = `rgba(255, 66, 34, ${pulse})`;
  ctx.lineWidth = 7;
  ctx.strokeRect(3, 3, worldSize - 6, worldSize - 6);
  ctx.shadowColor = "#31e4d0";
  ctx.shadowBlur = 10;
  ctx.strokeStyle = "rgba(69, 220, 199, 0.34)";
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, worldSize - 26, worldSize - 26);
  ctx.restore();

  const edgeGradient = ctx.createLinearGradient(0, 0, worldSize, worldSize);
  edgeGradient.addColorStop(0, "rgba(255, 103, 45, 0.38)");
  edgeGradient.addColorStop(0.5, "rgba(38, 229, 208, 0.16)");
  edgeGradient.addColorStop(1, "rgba(255, 68, 34, 0.38)");
  ctx.strokeStyle = edgeGradient;
  ctx.lineWidth = 3;
  ctx.strokeRect(7, 7, worldSize - 14, worldSize - 14);
  ctx.restore();
}

export function drawPillars(ctx, cameraX, cameraY, width, height, time = 0) {
  for (const pillar of getPillars()) {
    if (pillar.x < cameraX - 40 || pillar.x > cameraX + width + 40
      || pillar.y < cameraY - 40 || pillar.y > cameraY + height + 40) continue;

    const bob = Math.sin(time * 0.8 + pillar.x * 0.01) * 0.6;
    ctx.save();
    ctx.translate(pillar.x, pillar.y + bob);
    ctx.rotate(pillar.rotation);
    ctx.scale(pillar.scale, pillar.scale);
    ctx.shadowColor = "#000000";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = "#11171d";
    pathPolygon(ctx, [[-21, -16], [13, -19], [21, -7], [16, 17], [-12, 20], [-22, 7]]);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const stone = ctx.createLinearGradient(-18, -18, 18, 18);
    stone.addColorStop(0, "#6a7070");
    stone.addColorStop(0.45, pillar.hue);
    stone.addColorStop(1, "#292f35");
    ctx.fillStyle = stone;
    ctx.strokeStyle = "#858a81";
    ctx.lineWidth = 1.5;
    pathPolygon(ctx, [[-18, -16], [12, -18], [17, -7], [13, 13], [-11, 16], [-18, 5]]);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(15, 20, 23, 0.78)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(-1, -3);
    ctx.lineTo(-5, 5);
    ctx.moveTo(8, -12);
    ctx.lineTo(4, -4);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawEnergyCrystal(ctx, orb, time = 0) {
  const pulse = 0.82 + Math.sin(time * 3 + orb.x * 0.02) * 0.12;
  const bob = Math.sin(time * 2 + orb.y * 0.015) * 2;
  ctx.save();
  ctx.translate(orb.x, orb.y + bob);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 29);
  glow.addColorStop(0, `rgba(173, 255, 132, ${0.46 * pulse})`);
  glow.addColorStop(0.42, "rgba(110, 255, 116, 0.18)");
  glow.addColorStop(1, "rgba(76, 255, 143, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, TWO_PI);
  ctx.fill();
  ctx.shadowColor = "#9cff72";
  ctx.shadowBlur = 20 * pulse;
  const crystal = ctx.createLinearGradient(-9, -12, 10, 12);
  crystal.addColorStop(0, "#f2ffd0");
  crystal.addColorStop(0.28, "#9dff83");
  crystal.addColorStop(0.7, "#48e6a3");
  crystal.addColorStop(1, "#236d77");
  ctx.fillStyle = crystal;
  ctx.strokeStyle = "#dcffc0";
  ctx.lineWidth = 1.2;
  pathPolygon(ctx, [[0, -14], [9, -5], [7, 8], [0, 14], [-8, 6], [-9, -5]]);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(244, 255, 222, 0.8)";
  pathPolygon(ctx, [[0, -11], [2, 1], [-5, -4]]);
  ctx.fill();
  ctx.fillStyle = "rgba(19, 121, 112, 0.75)";
  pathPolygon(ctx, [[2, 1], [7, -3], [5, 7], [0, 11]]);
  ctx.fill();
  ctx.restore();
}

export function drawTreasureChest(ctx, chest, time = 0) {
  const pulse = 0.8 + Math.sin(time * 3 + chest.x * 0.01) * 0.12;
  const hitElapsed = chest.hitAt ? Date.now() - chest.hitAt : Infinity;
  const hitShake = hitElapsed < 350
    ? Math.sin(hitElapsed * 0.08) * 4 * (1 - hitElapsed / 350)
    : 0;
  ctx.save();
  ctx.translate(chest.x, chest.y);
  ctx.shadowColor = "#ffc85b";
  ctx.shadowBlur = 14 * pulse;
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 38);
  glow.addColorStop(0, `rgba(255, 207, 87, ${0.28 * pulse})`);
  glow.addColorStop(1, "rgba(255, 177, 52, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, TWO_PI);
  ctx.fill();

  const body = ctx.createLinearGradient(0, -4, 0, 16);
  body.addColorStop(0, "#8d5427");
  body.addColorStop(1, "#3a241c");
  ctx.fillStyle = body;
  ctx.strokeStyle = "#e3b45e";
  ctx.lineWidth = 2;
  pathPolygon(ctx, [[-19, -4], [-15, -12], [15, -12], [19, -4], [17, 15], [-17, 15]]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#d2a44e";
  ctx.fillRect(-18, -5, 36, 5);
  ctx.fillRect(-4, -12, 8, 27);
  ctx.fillStyle = "#f5d477";
  ctx.beginPath();
  ctx.arc(0, 1, 3, 0, TWO_PI);
  ctx.fill();
  ctx.shadowBlur = 0;
  for (let index = 0; index < 3; index++) {
    ctx.fillStyle = index < chest.hp ? "#ffe28a" : "rgba(115, 93, 65, 0.8)";
    ctx.shadowColor = "#ffd76a";
    ctx.shadowBlur = index < chest.hp ? 7 : 0;
    ctx.beginPath();
    ctx.arc(-7 + index * 7 + (index % 2 ? -hitShake : hitShake), -25, 2.4, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBuffEffect(ctx, { x, y, buff, time = 0, angle = 0 }) {
  if (!buff) return;
  ctx.save();
  ctx.translate(x, y);

  if (buff === "shield") {
    const pulse = 0.78 + Math.sin(time * 5) * 0.12;
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 40);
    aura.addColorStop(0, "rgba(255, 222, 132, 0.24)");
    aura.addColorStop(0.65, `rgba(255, 185, 63, ${0.16 * pulse})`);
    aura.addColorStop(1, "rgba(255, 185, 63, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 221, 130, ${0.68 * pulse})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = "#ffd56d";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 27 + Math.sin(time * 4) * 2, 0, TWO_PI);
    ctx.stroke();
  } else if (buff === "magnet") {
    ctx.globalAlpha = 0.3 + Math.sin(time * 3) * 0.05;
    ctx.strokeStyle = "#75ffd3";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#62ffd0";
    ctx.shadowBlur = 14;
    ctx.setLineDash([12, 14]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath();
    ctx.arc(0, 0, 450, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, 38 + Math.sin(time * 6) * 3, 0, TWO_PI);
    ctx.stroke();
  } else if (buff === "haste") {
    ctx.rotate(angle);
    ctx.globalAlpha = 0.62 + Math.sin(time * 18) * 0.2;
    ctx.strokeStyle = "#a9faff";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.shadowColor = "#65f6ff";
    ctx.shadowBlur = 12;
    for (let index = 0; index < 3; index++) {
      const offsetX = -22 - index * 7;
      const offsetY = Math.sin(time * 24 + index * 2) * 7;
      ctx.beginPath();
      ctx.moveTo(offsetX, offsetY - 8);
      ctx.lineTo(offsetX - 7, offsetY - 2);
      ctx.lineTo(offsetX - 2, offsetY + 2);
      ctx.lineTo(offsetX - 10, offsetY + 9);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawWeatherZones(ctx, zones, time = 0) {
  const colors = {
    storm: { edge: "#75dfff", fill: "rgba(70, 193, 255, 0.1)" },
    fog: { edge: "#b9c9dc", fill: "rgba(173, 194, 214, 0.12)" },
    sanctuary: { edge: "#9affc4", fill: "rgba(105, 255, 178, 0.11)" },
  };
  for (const [zoneIndex, zone] of zones.entries()) {
    const palette = colors[zone.type];
    if (!palette) continue;
    ctx.save();
    ctx.translate(zone.x, zone.y);
    const fill = ctx.createRadialGradient(0, 0, 20, 0, 0, zone.radius);
    fill.addColorStop(0, palette.fill);
    fill.addColorStop(0.82, palette.fill);
    fill.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, zone.radius, 0, TWO_PI);
    ctx.fill();

    ctx.strokeStyle = palette.edge;
    ctx.globalAlpha = 0.5 + Math.sin(time * 2 + zone.x * 0.01) * 0.08;
    ctx.lineWidth = 2;
    ctx.shadowColor = palette.edge;
    ctx.shadowBlur = 12;
    ctx.setLineDash([18, 14]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.arc(0, 0, zone.radius - 3, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, zone.radius - 15, 0, TWO_PI);
    ctx.stroke();

    if (zone.type === "storm") {
      const flash = Math.max(0, Math.sin(time * 2.4 + zoneIndex * 2.1)) ** 14;
      if (flash > 0.015) {
        ctx.save();
        ctx.rotate(Math.sin(time * 0.18 + zoneIndex) * 0.55);
        ctx.translate(-110 + zoneIndex * 78, -92 + zoneIndex * 43);
        ctx.globalAlpha = 0.2 + flash * 0.8;
        ctx.strokeStyle = "#b9f4ff";
        ctx.lineWidth = 2 + flash * 2;
        ctx.shadowColor = "#58cfff";
        ctx.shadowBlur = 12 + flash * 16;
        ctx.beginPath();
        ctx.moveTo(6, -26);
        ctx.lineTo(-3, -8);
        ctx.lineTo(7, -3);
        ctx.lineTo(-8, 15);
        ctx.lineTo(1, 21);
        ctx.stroke();
        ctx.restore();
      }
    } else if (zone.type === "fog") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, zone.radius - 8, 0, TWO_PI);
      ctx.clip();
      ctx.globalAlpha = 0.38;
      ctx.strokeStyle = "rgba(210, 221, 231, 0.34)";
      ctx.lineWidth = 34;
      ctx.shadowColor = "#c5d0dc";
      ctx.shadowBlur = 30;
      for (let band = 0; band < 5; band++) {
        const drift = Math.sin(time * 0.22 + band * 1.7) * 95;
        const y = -180 + band * 86;
        ctx.beginPath();
        ctx.moveTo(-zone.radius, y + drift * 0.12);
        ctx.bezierCurveTo(
          -150 + drift,
          y - 45,
          120 - drift,
          y + 42,
          zone.radius,
          y - drift * 0.12,
        );
        ctx.stroke();
      }
      ctx.restore();
    } else if (zone.type === "sanctuary") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, zone.radius - 8, 0, TWO_PI);
      ctx.clip();
      for (let particle = 0; particle < 16; particle++) {
        const progress = (time * 0.16 + particle * 0.137) % 1;
        const angle = particle * 2.399 + time * 0.08;
        const radius = zone.radius * (0.12 + ((particle * 7) % 13) / 18);
        const x = Math.cos(angle) * radius;
        const y = zone.radius * 0.42 - progress * zone.radius * 0.84;
        const size = 1.2 + (particle % 3) * 0.45;
        ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.75;
        ctx.fillStyle = particle % 3 === 0 ? "#fff0a8" : "#ffd46e";
        ctx.shadowColor = "#ffc956";
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

export function drawJumpPads(ctx, time = 0) {
  for (const pad of JUMP_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.shadowColor = "#f4c968";
    ctx.shadowBlur = 20 + Math.sin(time * 3 + pad.x) * 4;
    const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 58);
    glow.addColorStop(0, "rgba(255, 224, 142, 0.28)");
    glow.addColorStop(0.65, "rgba(225, 163, 63, 0.1)");
    glow.addColorStop(1, "rgba(225, 163, 63, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, TWO_PI);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(26, 22, 23, 0.82)";
    ctx.beginPath();
    ctx.arc(0, 0, 43, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = "rgba(134, 97, 49, 0.84)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 47, 0, TWO_PI);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 214, 120, 0.92)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 36, time * 0.35, time * 0.35 + Math.PI * 1.48);
    ctx.stroke();
    ctx.strokeStyle = "rgba(245, 196, 99, 0.36)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 29, -time * 0.55, -time * 0.55 + Math.PI * 1.7);
    ctx.stroke();

    ctx.rotate(pad.angle);
    const offset = (time * 45) % 28;
    for (let index = 0; index < 3; index++) {
      const x = -31 + index * 24 + offset;
      ctx.strokeStyle = `rgba(255, 225, 151, ${0.42 + index * 0.16})`;
      ctx.shadowColor = "#ffd46b";
      ctx.shadowBlur = 8;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - 5, -8);
      ctx.lineTo(x + 4, 0);
      ctx.lineTo(x - 5, 8);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawPortals(ctx, time = 0, cooldowns = new Map(), now = 0) {
  for (const portal of PORTALS) {
    const coolingDown = (cooldowns.get(portal.id) ?? 0) > now;
    const alpha = coolingDown ? 0.62 : 1;
    ctx.save();
    ctx.translate(portal.x, portal.y);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = "lighter";

    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 58);
    glow.addColorStop(0, "rgba(13, 9, 28, 0.96)");
    glow.addColorStop(0.38, `${portal.color}66`);
    glow.addColorStop(0.76, `${portal.color}28`);
    glow.addColorStop(1, `${portal.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, TWO_PI);
    ctx.fill();

    ctx.shadowColor = portal.color;
    ctx.shadowBlur = 19;
    ctx.strokeStyle = portal.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 39, 0, TWO_PI);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(233, 220, 255, 0.76)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 32, -time * 0.8, -time * 0.8 + Math.PI * 1.34);
    ctx.stroke();

    for (let ring = 0; ring < 3; ring++) {
      ctx.save();
      ctx.rotate(time * (ring % 2 === 0 ? 0.8 : -0.65) + ring * 1.9);
      ctx.strokeStyle = ring === 1 ? "#ead7ff" : portal.color;
      ctx.lineWidth = ring === 1 ? 2 : 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24 - ring * 3, 8 + ring * 2, 0, 0.2, Math.PI * 1.75);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = portal.color;
    ctx.shadowColor = portal.color;
    ctx.shadowBlur = 13;
    ctx.beginPath();
    ctx.arc(0, 0, 4 + Math.sin(time * 4 + portal.x) * 1.3, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }
}

export function drawJumpTrail(ctx, jumpFlight) {
  if (!jumpFlight) return;
  const progress = jumpFlight.elapsed / jumpFlight.duration;
  const remaining = Math.max(0.1, 1 - progress);
  const trailLength = 42 + (1 - remaining) * 22;
  const tailX = jumpFlight.x - Math.cos(jumpFlight.angle) * trailLength;
  const tailY = jumpFlight.y - Math.sin(jumpFlight.angle) * trailLength;
  const trail = ctx.createLinearGradient(tailX, tailY, jumpFlight.x, jumpFlight.y);
  trail.addColorStop(0, "rgba(255, 193, 77, 0)");
  trail.addColorStop(0.55, "rgba(255, 199, 83, 0.48)");
  trail.addColorStop(1, "rgba(255, 244, 190, 0.96)");
  ctx.save();
  ctx.globalAlpha = remaining;
  ctx.strokeStyle = trail;
  ctx.shadowColor = "#ffc64e";
  ctx.shadowBlur = 18;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(jumpFlight.x, jumpFlight.y);
  ctx.stroke();
  ctx.restore();
}

export function drawCharacter(ctx, {
  x,
  y,
  angle = 0,
  classId = "assassin",
  color = CLASSES[classId]?.color ?? "#35efff",
  time = 0,
  moving = false,
  dash = false,
  shield = false,
  giant = false,
}) {
  const classColor = CLASSES[classId]?.color ?? color;
  const stride = Math.sin(time * (moving ? 11 : 2.2)) * (moving ? 2 : 0.55);
  const bob = Math.sin(time * (moving ? 14 : 2.2)) * (moving ? 1.5 : 0.7);

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  ctx.shadowColor = "#000000";
  ctx.shadowBlur = 13;
  ctx.beginPath();
  ctx.ellipse(2, 8, 21, 14, 0, 0, TWO_PI);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (classId === "titan") drawTitan(ctx, classColor, stride);
  else if (classId === "mageArcanique") drawMage(ctx, classColor, stride);
  else drawAssassin(ctx, classColor, stride);

  ctx.save();
  ctx.rotate(angle);
  ctx.lineCap = "round";
  if (giant) {
    ctx.scale(1.5, 1.5);
    ctx.shadowColor = "#ffc85b";
    ctx.shadowBlur = 9;
  }
  if (classId === "assassin") {
    drawCurvedBlade(ctx, 10, -11 - stride, 0.92);
    drawCurvedBlade(ctx, 11, 12 + stride, 0.86);
    ctx.fillStyle = "#151d24";
    ctx.beginPath();
    ctx.ellipse(7, 0, 5, 7, 0, 0, TWO_PI);
    ctx.fill();
  } else if (classId === "titan") {
    ctx.fillStyle = "#6b7371";
    ctx.strokeStyle = "#c0aa7c";
    ctx.lineWidth = 1.5;
    pathPolygon(ctx, [[7, -18], [22, -15], [27, -5], [23, 11], [10, 14], [5, 3]]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b4a17c";
    ctx.beginPath();
    ctx.moveTo(8, -3);
    ctx.lineTo(28, -5);
    ctx.lineTo(39, -2);
    ctx.lineTo(27, 1);
    ctx.lineTo(8, 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#e3d2aa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, -1);
    ctx.lineTo(37, -2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#907052";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(5, 13);
    ctx.lineTo(33, -9);
    ctx.stroke();
    ctx.strokeStyle = "#c6aa73";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(27, -14);
    ctx.lineTo(39, -4);
    ctx.moveTo(31, -17);
    ctx.lineTo(42, -7);
    ctx.stroke();
    ctx.shadowColor = classColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = classColor;
    ctx.beginPath();
    ctx.arc(39, -7, 4, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = classColor;
  ctx.shadowColor = classColor;
  ctx.shadowBlur = dash ? 22 : 9;
  ctx.beginPath();
  ctx.arc(5, -4, classId === "titan" ? 3 : 2, 0, TWO_PI);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (shield) {
    ctx.strokeStyle = "#d7b6ff";
    ctx.shadowColor = "#bd63ff";
    ctx.shadowBlur = 16;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 28, -0.9, 0.9);
    ctx.stroke();
  }

  if (dash) {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = classColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(-17, 0, 8, 13, angle, 0, TWO_PI);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawEnemy(ctx, enemy, time = 0) {
  const color = enemy.type === "guardian" ? "#bd63ff"
    : enemy.type === "charger" ? "#ff8b38" : "#e84058";
  const pulse = 1 + Math.sin(time * 5 + enemy.x * 0.02) * 0.06;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.angle);
  ctx.scale(pulse, 1 / pulse);
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.shadowColor = "#000000";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.ellipse(-1, 5, enemy.radius + 5, enemy.radius, 0, 0, TWO_PI);
  ctx.fill();
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  const hide = ctx.createRadialGradient(-4, -4, 2, 0, 0, enemy.radius + 7);
  hide.addColorStop(0, "#77717d");
  hide.addColorStop(0.45, color);
  hide.addColorStop(1, "#160f1b");
  ctx.fillStyle = hide;
  ctx.beginPath();
  ctx.moveTo(enemy.radius + 5, 0);
  ctx.lineTo(enemy.radius * 0.15, -enemy.radius);
  ctx.lineTo(-enemy.radius * 0.8, -enemy.radius * 0.65);
  ctx.lineTo(-enemy.radius * 0.65, enemy.radius * 0.72);
  ctx.lineTo(enemy.radius * 0.15, enemy.radius);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff1df";
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.fillRect(2, -4, 5, 2);
  ctx.fillRect(2, 3, 5, 2);
  ctx.restore();

  if (enemy.type === "guardian") {
    ctx.save();
    ctx.strokeStyle = "rgba(213, 161, 255, 0.8)";
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius + 7, enemy.shieldAngle - 0.8, enemy.shieldAngle + 0.8);
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i < enemy.hp; i++) {
      ctx.fillStyle = "#e5bdff";
      ctx.fillRect(enemy.x - 6 + i * 9, enemy.y + enemy.radius + 7, 6, 3);
    }
  }
}

export function drawBountyAura(ctx, x, y, time = 0) {
  const pulse = 1 + Math.sin(time * 6) * 0.12;
  ctx.save();
  const aura = ctx.createRadialGradient(x, y, 14, x, y, 34 * pulse);
  aura.addColorStop(0, "rgba(255, 40, 54, 0.2)");
  aura.addColorStop(0.65, "rgba(255, 31, 45, 0.11)");
  aura.addColorStop(1, "rgba(255, 31, 45, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, 34 * pulse, 0, TWO_PI);
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 65, 72, ${0.55 + (pulse - 1)})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = "#ff2438";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(x, y, 27 * pulse, 0, TWO_PI);
  ctx.stroke();

  const iconY = y - 52;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, iconY, 8, 0, TWO_PI);
  ctx.moveTo(x - 13, iconY);
  ctx.lineTo(x - 5, iconY);
  ctx.moveTo(x + 5, iconY);
  ctx.lineTo(x + 13, iconY);
  ctx.moveTo(x, iconY - 13);
  ctx.lineTo(x, iconY - 5);
  ctx.moveTo(x, iconY + 5);
  ctx.lineTo(x, iconY + 13);
  ctx.stroke();
  ctx.fillStyle = "#fff0e8";
  ctx.beginPath();
  ctx.arc(x, iconY, 2, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

export function drawBountyMinimapMarker(ctx, x, y, time = 0) {
  const pulse = 1 + Math.sin(time * 8) * 0.25;
  ctx.save();
  ctx.fillStyle = `rgba(255, 36, 54, ${0.72 + (pulse - 1) * 0.5})`;
  ctx.shadowColor = "#ff1f37";
  ctx.shadowBlur = 10 * pulse;
  ctx.beginPath();
  ctx.arc(x, y, 3.2 * pulse, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = "#ffe4df";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 2.2, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();
}

export function drawWorldBossWarning(ctx, warning, time = 0, now = Date.now()) {
  if (!warning || warning.impactAt <= now) return;
  const pulse = 0.5 + (Math.sin(time * 13) + 1) * 0.18;
  ctx.save();
  ctx.globalAlpha = pulse;
  const glow = ctx.createRadialGradient(warning.x, warning.y, 0, warning.x, warning.y, warning.radius);
  glow.addColorStop(0, "rgba(255, 35, 38, 0.02)");
  glow.addColorStop(0.72, "rgba(255, 35, 38, 0.08)");
  glow.addColorStop(1, "rgba(255, 35, 38, 0.24)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(warning.x, warning.y, warning.radius, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = "#ff3b32";
  ctx.lineWidth = 5;
  ctx.shadowColor = "#ff241d";
  ctx.shadowBlur = 20;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(warning.x, warning.y, warning.radius, 0, TWO_PI);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(warning.x, warning.y, warning.radius * 0.88, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();
}

export function drawSafeZone(ctx, time = 0) {
  const { x, y, radius } = SAFE_ZONE;
  ctx.save();
  ctx.translate(x, y);

  const fill = ctx.createRadialGradient(0, 0, 24, 0, 0, radius);
  fill.addColorStop(0, "rgba(77, 255, 174, 0.1)");
  fill.addColorStop(0.82, "rgba(67, 241, 196, 0.07)");
  fill.addColorStop(1, "rgba(41, 237, 199, 0)");
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TWO_PI);
  ctx.fill();

  ctx.strokeStyle = "#69ffb5";
  ctx.globalAlpha = 0.7 + Math.sin(time * 2.4) * 0.1;
  ctx.lineWidth = 3;
  ctx.shadowColor = "#3fffc2";
  ctx.shadowBlur = 18;
  ctx.setLineDash([22, 14]);
  ctx.lineDashOffset = -time * 20;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 4, 0, TWO_PI);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 18, 0, TWO_PI);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#bdffe0";
  ctx.shadowBlur = 10;
  ctx.fillText("SAFE ZONE — PvP Désactivé", 0, 0);
  ctx.restore();
}

export function drawWorldBoss(ctx, boss, time = 0) {
  if (!boss) return;
  const pulse = Math.sin(time * 2.4) * 2;
  ctx.save();
  ctx.translate(boss.x, boss.y + pulse * 0.25);

  ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
  ctx.shadowColor = "#ff321d";
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.ellipse(2, 24, 84, 48, 0, 0, TWO_PI);
  ctx.fill();
  ctx.shadowBlur = 0;

  const lavaGlow = ctx.createRadialGradient(0, 0, 12, 0, 0, 88);
  lavaGlow.addColorStop(0, "rgba(255, 66, 22, 0.2)");
  lavaGlow.addColorStop(1, "rgba(255, 31, 15, 0)");
  ctx.fillStyle = lavaGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = "#19191c";
  ctx.strokeStyle = "#494044";
  ctx.lineWidth = 3;
  pathPolygon(ctx, [[-58, -23], [-73, -40], [-65, -62], [-43, -65], [-28, -45], [-33, -16]]);
  ctx.fill();
  ctx.stroke();
  pathPolygon(ctx, [[58, -23], [73, -40], [65, -62], [43, -65], [28, -45], [33, -16]]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#242125";
  ctx.strokeStyle = "#5d4440";
  ctx.lineWidth = 4;
  pathPolygon(ctx, [[-46, -44], [-27, -62], [25, -62], [47, -42], [57, 8], [35, 44], [4, 58], [-35, 43], [-56, 8]]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#151619";
  ctx.strokeStyle = "#6b4038";
  ctx.lineWidth = 3;
  pathPolygon(ctx, [[-28, -48], [-22, -72], [-8, -82], [5, -76], [19, -82], [32, -65], [29, -39], [13, -28], [-14, -29]]);
  ctx.fill();
  ctx.stroke();
  pathPolygon(ctx, [[-24, -71], [-36, -91], [-13, -78]]);
  ctx.fill();
  pathPolygon(ctx, [[22, -72], [37, -91], [13, -78]]);
  ctx.fill();

  ctx.shadowColor = "#ff401b";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ff5a22";
  ctx.fillRect(-15, -59, 8, 5);
  ctx.fillRect(8, -59, 8, 5);
  ctx.shadowBlur = 0;

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#e54120";
  ctx.shadowColor = "#ff3218";
  ctx.shadowBlur = 14;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-2, -37);
  ctx.lineTo(-12, -20);
  ctx.lineTo(-3, -8);
  ctx.lineTo(-16, 7);
  ctx.lineTo(-7, 24);
  ctx.moveTo(-38, -30);
  ctx.lineTo(-27, -18);
  ctx.lineTo(-33, -5);
  ctx.moveTo(37, -30);
  ctx.lineTo(27, -14);
  ctx.lineTo(34, 1);
  ctx.moveTo(8, -16);
  ctx.lineTo(20, -4);
  ctx.lineTo(12, 12);
  ctx.lineTo(21, 28);
  ctx.stroke();
  ctx.strokeStyle = "#ffb13e";
  ctx.shadowBlur = 5;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

export function drawWorldBossHealthBar(ctx, boss, width, time = 0, top = 55) {
  if (!boss) return;
  const barWidth = Math.min(440, width - 36);
  const x = (width - barWidth) / 2;
  const y = top;
  const progress = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
  ctx.save();
  ctx.fillStyle = "rgba(5, 8, 13, 0.9)";
  ctx.strokeStyle = "rgba(221, 100, 72, 0.88)";
  ctx.lineWidth = 1.5;
  ctx.fillRect(x - 12, y, barWidth + 24, 43);
  ctx.strokeRect(x - 12, y, barWidth + 24, 43);
  ctx.textAlign = "center";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillStyle = "#ffd5c1";
  ctx.shadowColor = "#ff4023";
  ctx.shadowBlur = 8 + Math.sin(time * 5) * 3;
  ctx.fillText(boss.name.toUpperCase(), width / 2, y + 14);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#120c0d";
  ctx.fillRect(x, y + 21, barWidth, 12);
  const health = ctx.createLinearGradient(0, y + 21, 0, y + 33);
  health.addColorStop(0, "#ff793e");
  health.addColorStop(0.45, "#cf2524");
  health.addColorStop(1, "#68111b");
  ctx.fillStyle = health;
  ctx.shadowColor = "#ff301d";
  ctx.shadowBlur = 10;
  ctx.fillRect(x, y + 21, barWidth * progress, 12);
  ctx.shadowBlur = 0;
  ctx.textAlign = "right";
  ctx.font = "bold 10px system-ui, sans-serif";
  ctx.fillStyle = "#fff0e8";
  ctx.fillText(`${Math.max(0, boss.hp)} / ${boss.maxHp} PV`, x + barWidth, y + 41);
  ctx.restore();
}
