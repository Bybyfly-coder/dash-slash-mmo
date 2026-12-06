export const CLASSES = {
  assassin: {
    name: "Assassin",
    color: "#35efff",
    stats: { hp: 100, speed: 280, dashDistance: 250, dashCooldownMultiplier: 1 },
    skillPointsPerLevel: 1,
    branches: {
      ombre: {
        name: "Ombre",
        skills: [
          { id: "invisibility", level: 2, name: "Invisibilité", type: "active", key: "A", cooldownSeconds: 6, skillPointCost: 1, effect: { durationSeconds: 2.5 } },
          { id: "critical-strike", level: 4, name: "Coup Critique", type: "passive", skillPointCost: 1, effect: { backDamageMultiplier: 1.5 } },
          { id: "teleportation", level: 6, name: "Téléportation", type: "active", key: "R", cooldownSeconds: 12, skillPointCost: 1, effect: { instantDash: true, trail: false } },
        ],
      },
      lames: {
        name: "Lames",
        skills: [
          { id: "dagger-throw", level: 2, name: "Lancer de Dague", type: "active", key: "A", cooldownSeconds: 6, skillPointCost: 1, effect: { projectileSpeed: 700 } },
          { id: "bloodthirst", level: 4, name: "Soif de Sang", type: "passive", skillPointCost: 1, effect: { hpPerElimination: 15 } },
          { id: "blade-dance", level: 6, name: "Danse des Lames", type: "active", key: "R", cooldownSeconds: 12, skillPointCost: 1, effect: { dashCount: 3, noCooldown: true } },
        ],
      },
    },
  },
  titan: {
    name: "Titan",
    color: "#ff982e",
    stats: { hp: 150, speed: 190, dashDistance: 160, knockbackMultiplier: 1.5 },
    skillPointsPerLevel: 1,
    branches: {
      rempart: {
        name: "Rempart",
        skills: [
          { id: "mirror-shield", level: 2, name: "Bouclier Miroir", type: "active", key: "A", cooldownSeconds: 6, skillPointCost: 1, effect: { reflectNextDash: true } },
          { id: "heavy-armor", level: 4, name: "Armure Lourde", type: "passive", skillPointCost: 1, effect: { damageTakenMultiplier: 0.75 } },
          { id: "invulnerability", level: 6, name: "Invulnérabilité", type: "active", key: "R", cooldownSeconds: 12, skillPointCost: 1, effect: { durationSeconds: 3 } },
        ],
      },
      seisme: {
        name: "Séisme",
        skills: [
          { id: "shockwave", level: 2, name: "Onde de Choc", type: "active", key: "A", cooldownSeconds: 6, skillPointCost: 1, effect: { repelNearby: true, stunNearby: true } },
          { id: "heavy-impact", level: 4, name: "Impact Lourd", type: "passive", skillPointCost: 1, effect: { widerDashHitbox: true } },
          { id: "meteor", level: 6, name: "Météore", type: "active", key: "R", cooldownSeconds: 12, skillPointCost: 1, effect: { leapToCursor: true, slamOnLanding: true } },
        ],
      },
    },
  },
  mageArcanique: {
    name: "Mage Arcanique",
    color: "#bd63ff",
    stats: { hp: 90, speed: 240, dashDistance: 200, dashCooldownMultiplier: 0.75 },
    skillPointsPerLevel: 1,
    branches: {
      temps: {
        name: "Temps",
        skills: [
          { id: "distortion", level: 2, name: "Distorsion", type: "active", key: "A", cooldownSeconds: 6, skillPointCost: 1, effect: { slowNearbyEnemies: true } },
          { id: "haste", level: 4, name: "Hâte", type: "passive", skillPointCost: 1, effect: { cooldownMultiplier: 0.8 } },
          { id: "rewind", level: 6, name: "Rembobinage", type: "active", key: "R", cooldownSeconds: 12, skillPointCost: 1, effect: { rewindSeconds: 3, restorePosition: true, restoreHp: true } },
        ],
      },
      foudre: {
        name: "Foudre",
        skills: [
          { id: "chain-lightning", level: 2, name: "Éclair en Chaîne", type: "active", key: "A", cooldownSeconds: 6, skillPointCost: 1, effect: { maxTargets: 3 } },
          { id: "overcharge", level: 4, name: "Surcharge", type: "passive", skillPointCost: 1, effect: { dashBonusDamage: 10, electrifiedDash: true } },
          { id: "explosive-orb", level: 6, name: "Orbe Explosif", type: "active", key: "R", cooldownSeconds: 12, skillPointCost: 1, effect: { explosiveProjectile: true } },
        ],
      },
    },
  },
};
