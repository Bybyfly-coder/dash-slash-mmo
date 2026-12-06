import { drawCharacter } from "./graphics.js";

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.hp = 100;
    this.radius = 16;
    this.speed = 240;
    this.dashDistance = 200;
    this.color = "#35efff";
    this.activeBuff = null;
    this.angle = 0;
    this.dashDuration = 0.12;
    this.dashCooldown = 1;
    this.cooldownRemaining = 0;
    this.dashCounter = 0;
    this.dash = null;
    this.stunnedRemaining = 0;
    this.invulnerableRemaining = 0;
    this.mirrorShieldRemaining = 0;
    this.tripleDashRemaining = 0;
    this.tripleDashCharges = 0;
    this.abilityCooldowns = {
      shockwave: 0,
      mirrorShield: 0,
      tripleDash: 0,
    };
  }

  get invulnerable() {
    return this.dash !== null || this.invulnerableRemaining > 0;
  }

  useAbility(name, level) {
    const abilities = {
      shockwave: { level: 2, cooldown: 6 },
      mirrorShield: { level: 3, cooldown: 8 },
      tripleDash: { level: 5, cooldown: 12 },
    };
    const ability = abilities[name];
    if (!ability || level < ability.level || this.abilityCooldowns[name] > 0) return false;

    this.abilityCooldowns[name] = ability.cooldown;
    if (name === "mirrorShield") this.mirrorShieldRemaining = 2;
    if (name === "tripleDash") {
      this.tripleDashRemaining = 4;
      this.tripleDashCharges = 3;
      this.cooldownRemaining = 0;
    }
    return true;
  }

  rejectAbility(name) {
    if (!(name in this.abilityCooldowns)) return;
    this.abilityCooldowns[name] = 0;
    if (name === "mirrorShield") this.mirrorShieldRemaining = 0;
    if (name === "tripleDash") {
      this.tripleDashRemaining = 0;
      this.tripleDashCharges = 0;
    }
  }

  confirmAbility(name, cooldownSeconds, activeSeconds) {
    if (!(name in this.abilityCooldowns)) return;
    this.abilityCooldowns[name] = Math.max(0, cooldownSeconds);
    if (name === "mirrorShield") this.mirrorShieldRemaining = Math.max(0, activeSeconds);
    if (name === "tripleDash") this.tripleDashRemaining = Math.max(0, activeSeconds);
  }

  applyStun(duration) {
    this.stunnedRemaining = Math.max(this.stunnedRemaining, duration);
    this.dash = null;
  }

  cancelDash(x, y) {
    this.dash = null;
    this.x = Math.max(this.radius, Math.min(3000 - this.radius, x));
    this.y = Math.max(this.radius, Math.min(3000 - this.radius, y));
  }

  startDash(targetX, targetY, width, height) {
    if (this.dash || this.stunnedRemaining > 0) return false;
    const tripleDashReady = this.tripleDashRemaining > 0 && this.tripleDashCharges > 0;
    if (this.cooldownRemaining > 0 && !tripleDashReady) return false;

    const angle = Math.atan2(targetY - this.y, targetX - this.x);
    const endX = Math.max(this.radius, Math.min(width - this.radius, this.x + Math.cos(angle) * this.dashDistance));
    const endY = Math.max(this.radius, Math.min(height - this.radius, this.y + Math.sin(angle) * this.dashDistance));
    this.dash = {
      id: ++this.dashCounter,
      startX: this.x,
      startY: this.y,
      endX,
      endY,
      elapsed: 0,
    };
    if (tripleDashReady) {
      this.tripleDashCharges--;
      this.cooldownRemaining = this.tripleDashCharges > 0 ? 0 : this.dashCooldown;
    } else {
      this.cooldownRemaining = this.dashCooldown;
    }
    this.angle = angle;
    return true;
  }

  update(dt, keys, width, height) {
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    this.stunnedRemaining = Math.max(0, this.stunnedRemaining - dt);
    this.invulnerableRemaining = Math.max(0, this.invulnerableRemaining - dt);
    this.mirrorShieldRemaining = Math.max(0, this.mirrorShieldRemaining - dt);
    this.tripleDashRemaining = Math.max(0, this.tripleDashRemaining - dt);
    for (const name of Object.keys(this.abilityCooldowns)) {
      this.abilityCooldowns[name] = Math.max(0, this.abilityCooldowns[name] - dt);
    }
    if (this.tripleDashRemaining === 0) this.tripleDashCharges = 0;

    if (this.stunnedRemaining > 0) return;
    if (this.dash) {
      this.dash.elapsed = Math.min(this.dash.elapsed + dt, this.dashDuration);
      const progress = this.dash.elapsed / this.dashDuration;
      this.x = this.dash.startX + (this.dash.endX - this.dash.startX) * progress;
      this.y = this.dash.startY + (this.dash.endY - this.dash.startY) * progress;
      if (progress === 1) this.dash = null;
      return;
    }

    let dx = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("q") || keys.has("a") || keys.has("arrowleft"));
    let dy = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("z") || keys.has("w") || keys.has("arrowup"));
    const length = Math.hypot(dx, dy) || 1;
    this.x = Math.max(this.radius, Math.min(width - this.radius, this.x + dx / length * this.speed * dt));
    this.y = Math.max(this.radius, Math.min(height - this.radius, this.y + dy / length * this.speed * dt));
  }

  aim(x, y) {
    this.angle = Math.atan2(y - this.y, x - this.x);
  }

  draw(ctx, options = {}) {
    if (this.dash) {
      const progress = this.dash.elapsed / this.dashDuration;
      const currentX = this.dash.startX + (this.dash.endX - this.dash.startX) * progress;
      const currentY = this.dash.startY + (this.dash.endY - this.dash.startY) * progress;
      ctx.save();
      ctx.lineCap = "round";
      ctx.shadowColor = "#eaffff";
      ctx.shadowBlur = 20;
      ctx.strokeStyle = "#35efff";
      ctx.lineWidth = this.activeBuff === "giant" ? 18 : 12;
      ctx.beginPath();
      ctx.moveTo(this.dash.startX, this.dash.startY);
      ctx.lineTo(currentX, currentY);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.dash.startX, this.dash.startY);
      ctx.lineTo(this.dash.endX, this.dash.endY);
      ctx.stroke();
      ctx.restore();
    }

    drawCharacter(ctx, {
      x: this.x,
      y: this.y,
      angle: this.angle,
      classId: options.classId ?? this.playerClass ?? "assassin",
      color: this.color,
      time: options.time ?? 0,
      moving: options.moving ?? false,
      dash: Boolean(this.dash),
      shield: this.mirrorShieldRemaining > 0,
      giant: this.activeBuff === "giant",
    });

    const barWidth = 42;
    const ready = 1 - this.cooldownRemaining / this.dashCooldown;
    ctx.fillStyle = "#142630";
    ctx.fillRect(this.x - barWidth / 2, this.y + this.radius + 8, barWidth, 4);
    ctx.fillStyle = "#35efff";
    ctx.fillRect(this.x - barWidth / 2, this.y + this.radius + 8, barWidth * ready, 4);
  }
}
