export const SKINS = {
  default: { name: "Lame Acier", gold: 0, bladeColor: "class", trailColors: ["class"] },
  plasma: { name: "Sabre Plasma", gold: 100, bladeColor: "#50eaff", trailColors: ["#27dfff", "#ff4fd2"] },
  lava: { name: "Lame de Lave", gold: 250, bladeColor: "#ff5b2e", trailColors: ["#ff3328", "#ff9b32"], trailEffect: "embers" },
  shadow: { name: "Faux des Ombres", gold: 500, bladeColor: "#40145f", trailColors: ["#261039", "#8d4cff"] },
  rainbow: { name: "Lame Prismatique", gold: 1000, bladeColor: "rainbow", trailColors: "rainbow" },
};

export const MOUNTS = {
  wolf: { name: "Loup Spectral", gold: 150, speedMultiplier: 1.45, key: "v", outOfCombat: true },
  drake: { name: "Drake Arcanique", gold: 400, speedMultiplier: 1.65, key: "v", outOfCombat: true, trailEffect: "sparks" },
};
