function isTouchDevice() {
  return navigator.maxTouchPoints > 0
    || "ontouchstart" in window
    || window.matchMedia("(pointer: coarse)").matches;
}

export class MobileControls {
  constructor({ onDash, onSkill }) {
    this.toggleButton = document.querySelector("#touch-mode-toggle");
    this.controls = document.querySelector("#mobile-controls");
    this.joystick = document.querySelector("#mobile-joystick");
    this.stick = document.querySelector("#mobile-stick");
    this.dashButton = document.querySelector("#mobile-dash");
    this.skillAButton = document.querySelector("#mobile-skill-a");
    this.skillRButton = document.querySelector("#mobile-skill-r");
    if (![this.toggleButton, this.controls, this.joystick, this.stick,
      this.dashButton, this.skillAButton, this.skillRButton].every(Boolean)) {
      throw new Error("Les éléments des commandes tactiles sont incomplets.");
    }

    this.onDash = onDash;
    this.onSkill = onSkill;
    this.enabled = isTouchDevice();
    this.playing = false;
    this.pointerId = null;
    this.vector = { x: 0, y: 0 };
    this.direction = { x: 1, y: 0 };

    this.toggleButton.addEventListener("click", () => this.setEnabled(!this.enabled));
    this.joystick.addEventListener("pointerdown", (event) => {
      if (!this.active) return;
      event.preventDefault();
      this.pointerId = event.pointerId;
      this.joystick.setPointerCapture(event.pointerId);
      this.updateJoystick(event);
    });
    this.joystick.addEventListener("pointermove", (event) => {
      if (event.pointerId === this.pointerId) {
        event.preventDefault();
        this.updateJoystick(event);
      }
    });
    this.joystick.addEventListener("pointerup", (event) => this.endJoystick(event));
    this.joystick.addEventListener("pointercancel", (event) => this.endJoystick(event));
    this.dashButton.addEventListener("click", () => {
      if (this.active) this.onDash(this.direction, this.vector.x !== 0 || this.vector.y !== 0);
    });
    this.skillAButton.addEventListener("click", () => {
      if (this.active) this.onSkill("a");
    });
    this.skillRButton.addEventListener("click", () => {
      if (this.active) this.onSkill("r");
    });
    window.addEventListener("blur", () => this.resetJoystick());
    this.updateVisibility();
  }

  get active() {
    return this.enabled && this.playing;
  }

  get movement() {
    return { ...this.vector, active: this.vector.x !== 0 || this.vector.y !== 0 };
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this.toggleButton.setAttribute("aria-pressed", String(this.enabled));
    this.toggleButton.setAttribute("aria-label", `Mode Tactile ${this.enabled ? "activé" : "désactivé"}`);
    this.updateVisibility();
  }

  setGameActive(active) {
    this.playing = Boolean(active);
    this.updateVisibility();
  }

  updateVisibility() {
    this.controls.hidden = !this.active;
    this.toggleButton.classList.toggle("touch-mode-enabled", this.enabled);
    document.documentElement.classList.toggle("touch-game-active", this.active);
    if (!this.active) this.resetJoystick();
  }

  updateJoystick(event) {
    const bounds = this.joystick.getBoundingClientRect();
    const range = bounds.width * 0.34;
    const rawX = event.clientX - (bounds.left + bounds.width / 2);
    const rawY = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.hypot(rawX, rawY);
    const factor = distance > range ? range / distance : 1;
    const offsetX = rawX * factor;
    const offsetY = rawY * factor;
    this.stick.style.setProperty("--stick-x", `${offsetX}px`);
    this.stick.style.setProperty("--stick-y", `${offsetY}px`);

    const x = offsetX / range;
    const y = offsetY / range;
    const magnitude = Math.hypot(x, y);
    if (magnitude < 0.12) {
      this.vector = { x: 0, y: 0 };
      return;
    }
    this.vector = { x, y };
    this.direction = { x: x / magnitude, y: y / magnitude };
  }

  endJoystick(event) {
    if (event.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.vector = { x: 0, y: 0 };
    this.stick.style.setProperty("--stick-x", "0px");
    this.stick.style.setProperty("--stick-y", "0px");
  }

  resetJoystick() {
    this.pointerId = null;
    this.vector = { x: 0, y: 0 };
    this.stick.style.setProperty("--stick-x", "0px");
    this.stick.style.setProperty("--stick-y", "0px");
  }
}
