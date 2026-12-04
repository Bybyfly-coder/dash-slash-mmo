export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.hp = 100;
    this.radius = 16;
    this.speed = 240;
    this.angle = 0;
    this.dashDuration = 0.12;
    this.dashCooldown = 1;
    this.cooldownRemaining = 0;
    this.dashCounter = 0;
    this.dash = null;
  }

  get invulnerable() {
    return this.dash !== null;
  }

  startDash(targetX, targetY, width, height) {
    if (this.cooldownRemaining > 0) return false;

    const angle = Math.atan2(targetY - this.y, targetX - this.x);
    const endX = Math.max(this.radius, Math.min(width - this.radius, this.x + Math.cos(angle) * 200));
    const endY = Math.max(this.radius, Math.min(height - this.radius, this.y + Math.sin(angle) * 200));
    this.dash = {
      id: ++this.dashCounter,
      startX: this.x,
      startY: this.y,
      endX,
      endY,
      elapsed: 0,
    };
    this.cooldownRemaining = this.dashCooldown;
    this.angle = angle;
    return true;
  }

  update(dt, keys, width, height) {
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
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

  draw(ctx) {
    if (this.dash) {
      const progress = this.dash.elapsed / this.dashDuration;
      const currentX = this.dash.startX + (this.dash.endX - this.dash.startX) * progress;
      const currentY = this.dash.startY + (this.dash.endY - this.dash.startY) * progress;
      ctx.save();
      ctx.lineCap = "round";
      ctx.shadowColor = "#eaffff";
      ctx.shadowBlur = 20;
      ctx.strokeStyle = "#35efff";
      ctx.lineWidth = 12;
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

    ctx.save();
    ctx.shadowColor = "#16eaff";
    ctx.shadowBlur = this.dash ? 28 : 18;
    ctx.fillStyle = this.dash ? "#ffffff" : "#35efff";
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "#eaffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + Math.cos(this.angle) * 34, this.y + Math.sin(this.angle) * 34);
    ctx.stroke();

    const barWidth = 42;
    const ready = 1 - this.cooldownRemaining / this.dashCooldown;
    ctx.fillStyle = "#142630";
    ctx.fillRect(this.x - barWidth / 2, this.y + this.radius + 8, barWidth, 4);
    ctx.fillStyle = "#35efff";
    ctx.fillRect(this.x - barWidth / 2, this.y + this.radius + 8, barWidth * ready, 4);
  }
}
