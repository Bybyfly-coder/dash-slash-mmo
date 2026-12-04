export class Enemy {
  constructor(width, height, targetX, targetY, type = "hunter") {
    this.type = type;
    this.radius = type === "guardian" ? 17 : 14;
    this.hp = type === "guardian" ? 2 : 1;
    this.speed = type === "hunter" ? 130 : type === "guardian" ? 58 : 85;
    this.touchCooldown = 0;
    this.knockbackTime = 0;
    this.vx = 0;
    this.vy = 0;

    const side = Math.floor(Math.random() * 4);
    this.x = side < 2
      ? (side === 0 ? this.radius : width - this.radius)
      : this.radius + Math.random() * (width - this.radius * 2);
    this.y = side >= 2
      ? (side === 2 ? this.radius : height - this.radius)
      : this.radius + Math.random() * (height - this.radius * 2);
    this.angle = Math.atan2(targetY - this.y, targetX - this.x);
    this.shieldAngle = this.angle;

    this.phase = "approach";
    this.phaseTimer = 0;
    this.chargeAngle = this.angle;
    this.lastDashId = null;
  }

  update(dt, target, width, height) {
    this.touchCooldown = Math.max(0, this.touchCooldown - dt);
    this.knockbackTime = Math.max(0, this.knockbackTime - dt);
    if (this.type === "guardian") this.turnShield(dt, target);

    if (this.knockbackTime > 0) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const damping = Math.exp(-7 * dt);
      this.vx *= damping;
      this.vy *= damping;
    } else if (this.type === "charger") {
      this.updateCharger(dt, target);
    } else {
      this.angle = Math.atan2(target.y - this.y, target.x - this.x);
      this.x += Math.cos(this.angle) * this.speed * dt;
      this.y += Math.sin(this.angle) * this.speed * dt;
    }

    this.x = Math.max(this.radius, Math.min(width - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(height - this.radius, this.y));
  }

  turnShield(dt, target) {
    const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
    let difference = (targetAngle - this.shieldAngle + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const turn = Math.min(Math.abs(difference), 1.4 * dt);
    this.shieldAngle += Math.sign(difference) * turn;
    this.angle = this.shieldAngle;
  }

  updateCharger(dt, target) {
    if (this.phase === "telegraph") {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = "charge";
        this.phaseTimer = 0.55;
      }
      return;
    }

    if (this.phase === "charge") {
      const speed = 480;
      this.x += Math.cos(this.chargeAngle) * speed * dt;
      this.y += Math.sin(this.chargeAngle) * speed * dt;
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = "recover";
        this.phaseTimer = 0.65;
      }
      return;
    }

    if (this.phase === "recover") {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.phase = "approach";
      return;
    }

    this.angle = Math.atan2(target.y - this.y, target.x - this.x);
    const distance = Math.hypot(target.x - this.x, target.y - this.y);
    if (distance <= 190) {
      this.chargeAngle = this.angle;
      this.phase = "telegraph";
      this.phaseTimer = 0.8;
      return;
    }
    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;
  }

  hitByDash(dash) {
    if (this.lastDashId === dash.id) return "ignored";
    this.lastDashId = dash.id;

    if (this.type === "guardian") {
      const sourceAngle = Math.atan2(dash.startY - this.y, dash.startX - this.x);
      const frontDot = Math.cos(sourceAngle - this.shieldAngle);
      if (frontDot > 0.45) return "blocked";
    }

    this.hp--;
    return this.hp === 0 ? "killed" : "damaged";
  }

  repelFrom(x, y) {
    const angle = Math.atan2(this.y - y, this.x - x);
    this.vx = Math.cos(angle) * 360;
    this.vy = Math.sin(angle) * 360;
    this.knockbackTime = 0.3;
    this.touchCooldown = 0.6;
  }

  draw(ctx) {
    if (this.type === "charger" && this.phase === "telegraph") {
      ctx.save();
      ctx.strokeStyle = "#ff344f";
      ctx.shadowColor = "#ff243f";
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(
        this.x + Math.cos(this.chargeAngle) * 265,
        this.y + Math.sin(this.chargeAngle) * 265,
      );
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.shadowBlur = 14;

    if (this.type === "charger") {
      ctx.shadowColor = "#ff8b24";
      ctx.fillStyle = "#ff982e";
      ctx.beginPath();
      ctx.moveTo(this.radius, 0);
      ctx.lineTo(0, -this.radius);
      ctx.lineTo(-this.radius, 0);
      ctx.lineTo(0, this.radius);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === "guardian") {
      ctx.shadowColor = "#bd63ff";
      ctx.fillStyle = "#a956ed";
      ctx.fillRect(-this.radius * 0.72, -this.radius * 0.72, this.radius * 1.44, this.radius * 1.44);
    } else {
      ctx.shadowColor = "#ff294f";
      ctx.fillStyle = "#ff3658";
      ctx.beginPath();
      ctx.moveTo(this.radius, 0);
      ctx.lineTo(-this.radius * 0.75, -this.radius * 0.8);
      ctx.lineTo(-this.radius * 0.75, this.radius * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    if (this.type === "guardian") {
      ctx.save();
      ctx.strokeStyle = "#e0b0ff";
      ctx.shadowColor = "#bd63ff";
      ctx.shadowBlur = 12;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 5, this.shieldAngle - 0.72, this.shieldAngle + 0.72);
      ctx.stroke();
      ctx.restore();
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = i < this.hp ? "#d9a1ff" : "#493456";
        ctx.fillRect(this.x - 6 + i * 9, this.y + this.radius + 8, 6, 3);
      }
    }
  }
}
