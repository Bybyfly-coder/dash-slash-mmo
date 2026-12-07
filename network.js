export class Network {
  constructor(pseudo, pin, playerClass, handlers, { spectator = false } = {}) {
    if (typeof window.io !== "function") {
      throw new Error("Socket.IO n'a pas été chargé.");
    }

    this.socket = window.io({ auth: { pseudo, pin, playerClass, spectator } });
    this.socket.on("connect", () => handlers.connect());
    this.socket.on("connect_error", (error) => handlers.connectError(error));
    this.socket.on("players", (players) => handlers.players(players));
    this.socket.on("orbs", (orbs) => handlers.orbs(orbs));
    const chestStates = new Map();
    this.socket.on("chests", (chests) => {
      const receivedAt = Date.now();
      const nextStates = new Map();
      const updatedChests = chests.map((chest) => {
        const previous = chestStates.get(chest.id);
        const hitAt = previous && chest.hp < previous.hp ? receivedAt : previous?.hitAt;
        const updated = hitAt ? { ...chest, hitAt } : chest;
        nextStates.set(chest.id, updated);
        return updated;
      });
      chestStates.clear();
      for (const [id, chest] of nextStates) chestStates.set(id, chest);
      handlers.chests(updatedChests);
    });
    this.socket.on("weatherZones", (zones) => handlers.weatherZones(zones));
    this.socket.on("orbCollected", (orbId) => handlers.orbCollected(orbId));
    this.socket.on("chatBroadcast", (message) => handlers.chatBroadcast(message));
    this.socket.on("dash", (message) => handlers.dash(message));
    this.socket.on("playerDamaged", (message) => handlers.playerDamaged(message));
    this.socket.on("worldBoss", (boss) => handlers.worldBoss(boss));
    this.socket.on("worldBossDamaged", (message) => handlers.worldBossDamaged(message));
    this.socket.on("worldBossTelegraph", (message) => handlers.worldBossTelegraph(message));
    this.socket.on("worldBossAttack", (message) => handlers.worldBossAttack(message));
    this.socket.on("worldBossDefeated", (message) => handlers.worldBossDefeated(message));
    this.socket.on("skillUnlocked", (message) => handlers.skillUnlocked(message));
    this.socket.on("skillRejected", (message) => handlers.skillRejected(message));
    this.socket.on("skillEffect", (message) => handlers.skillEffect(message));
    this.socket.on("dashClash", (message) => handlers.dashClash(message));
    this.socket.on("mirrorShieldTriggered", (message) => handlers.mirrorShieldTriggered(message));
    this.socket.on("skillActivated", (message) => handlers.skillActivated(message));
    this.socket.on("abilityRejected", (message) => handlers.abilityRejected(message));
    this.socket.on("cosmeticPurchaseResult", (message) => handlers.cosmeticPurchaseResult(message));
    this.socket.on("cosmeticPurchaseRejected", (message) => handlers.cosmeticPurchaseRejected(message));
    this.socket.on("achievementUnlocked", (message) => handlers.achievementUnlocked(message));
    this.socket.on("disconnect", () => handlers.disconnect());
  }

  get id() {
    return this.socket.id;
  }

  disconnect() {
    this.socket.disconnect();
  }

  sendMove(x, y, angle) {
    this.socket.emit("move", { x, y, angle });
  }

  reportEnemyContact() {
    this.socket.emit("enemyContact");
  }

  sendDash(dash) {
    this.socket.emit("dash", {
      id: dash.id,
      startX: dash.startX,
      startY: dash.startY,
      endX: dash.endX,
      endY: dash.endY,
    });
  }

  collectOrb(orbId) {
    this.socket.emit("collectOrb", orbId);
  }

  sendChatMessage(text) {
    this.socket.emit("chatMessage", { text });
  }

  useAbility(skill) {
    this.socket.emit("useAbility", { skill });
  }

  unlockSkill(skillId) {
    this.socket.emit("unlockSkill", skillId);
  }

  buyCosmetic(type, id) {
    this.socket.emit("buyCosmetic", { type, id });
  }

  setClan(tag) {
    this.socket.emit("setClan", tag);
  }

  useSkill(skillId, x, y, angle) {
    this.socket.emit("useSkill", { skillId, x, y, angle });
  }
}
