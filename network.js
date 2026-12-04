export class Network {
  constructor(pseudo, pin, handlers) {
    if (typeof window.io !== "function") {
      throw new Error("Socket.IO n'a pas été chargé.");
    }

    this.socket = window.io({ auth: { pseudo, pin } });
    this.socket.on("connect", () => handlers.connect());
    this.socket.on("connect_error", (error) => handlers.connectError(error));
    this.socket.on("players", (players) => handlers.players(players));
    this.socket.on("orbs", (orbs) => handlers.orbs(orbs));
    this.socket.on("orbCollected", (orbId) => handlers.orbCollected(orbId));
    this.socket.on("chatBroadcast", (message) => handlers.chatBroadcast(message));
    this.socket.on("playerDamaged", (message) => handlers.playerDamaged(message));
    this.socket.on("disconnect", () => handlers.disconnect());
  }

  get id() {
    return this.socket.id;
  }

  sendMove(x, y, angle) {
    this.socket.emit("move", { x, y, angle });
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
}
