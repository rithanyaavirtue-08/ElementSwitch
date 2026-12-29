(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /** Player orb with horizontal movement, jumping, elemental switching, and aura particles. */
  class Player {
    constructor(x, y) {
      const cfg = ElementSwitch.CONFIG.player;
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.radius = cfg.radius;
      this.grounded = false;
      this.elementIndex = 0;
      this.switchFlash = 0;
      this.particles = [];
      this.particleTimer = 0;
    }

    get currentElement() {
      return ElementSwitch.CONFIG.elements[this.elementIndex];
    }

    /**
     * Switch to a specific element index and emit a burst of particles.
     * @param {number} index
     * @returns {boolean} true if the active element changed
     */
    setElement(index) {
      const elements = ElementSwitch.CONFIG.elements;
      const normalized = ((index % elements.length) + elements.length) % elements.length;
      if (normalized === this.elementIndex) {
        return false;
      }
      this.elementIndex = normalized;
      this.switchFlash = 1.0;
      this._spawnBurst(14);
      return true;
    }

    _spawnBurst(count) {
      const color = this.currentElement.color;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const speed = 70 + Math.random() * 140;
        this.particles.push({
          x: this.x,
          y: this.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 3 + Math.random() * 3,
          color,
        });
      }
    }

    _spawnTrailParticle() {
      const color = this.currentElement.color;
      this.particles.push({
        x: this.x + (Math.random() - 0.5) * this.radius * 0.9,
        y: this.y + (Math.random() - 0.5) * this.radius * 0.9,
        vx: -this.vx * 0.15 + (Math.random() - 0.5) * 28,
        vy: -20 - Math.random() * 35,
        life: 0.38,
        maxLife: 0.38,
        size: 2.5 + Math.random() * 2.5,
        color,
      });
    }

    /**
     * Update movement, physics, and elemental particles.
     * @param {number} dt Delta time in seconds
     * @param {ElementSwitch.InputHandler} input
     */
    update(dt, input) {
      const cfg = ElementSwitch.CONFIG;
      const elem = this.currentElement;

      let moveDir = 0;
      if (input.isAnyHeld(["ArrowLeft", "KeyA"])) moveDir -= 1;
      if (input.isAnyHeld(["ArrowRight", "KeyD"])) moveDir += 1;

      this.vx = moveDir * cfg.player.baseSpeed * elem.speedMultiplier;

      if (this.grounded && input.wasAnyJustPressed(["ArrowUp", "KeyW"])) {
        this.vy = cfg.player.jumpVelocity;
        this.grounded = false;
      }

      this.vy += cfg.player.baseGravity * elem.gravityMultiplier * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Clamp within arena walls
      if (this.x - this.radius < 0) {
        this.x = this.radius;
      } else if (this.x + this.radius > cfg.canvasWidth) {
        this.x = cfg.canvasWidth - this.radius;
      }

      // Ground collision
      if (this.y + this.radius >= cfg.floorY) {
        this.y = cfg.floorY - this.radius;
        this.vy = 0;
        this.grounded = true;
      }

      if (this.switchFlash > 0) {
        this.switchFlash = Math.max(0, this.switchFlash - dt * 3.5);
      }

      this.particleTimer += dt;
      if (this.particleTimer >= 0.045) {
        this.particleTimer = 0;
        this._spawnTrailParticle();
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    /**
     * Render particles, elemental glow, player body, and emblem icon.
     * @param {CanvasRenderingContext2D} ctx
     * @param {ElementSwitch.AssetLoader} assets
     */
    render(ctx, assets) {
      const elem = this.currentElement;

      // Render particles
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ground shadow
      const floorY = ElementSwitch.CONFIG.floorY;
      const heightRatio = Math.max(0.25, 1 - (floorY - (this.y + this.radius)) / 240);
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.beginPath();
      ctx.ellipse(this.x, floorY + 4, this.radius * heightRatio, 6 * heightRatio, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Switch shockwave ring
      if (this.switchFlash > 0) {
        const ringRadius = this.radius + (1 - this.switchFlash) * 34;
        ctx.save();
        ctx.strokeStyle = elem.color;
        ctx.globalAlpha = this.switchFlash * 0.8;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.x, this.y, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Outer glow + core orb
      ctx.save();
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 22;
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Element SVG icon inside the orb
      const icon = assets.getImage(elem.id);
      if (icon) {
        const iconSize = this.radius * 1.45;
        ctx.drawImage(icon, this.x - iconSize / 2, this.y - iconSize / 2, iconSize, iconSize);
      }
    }
  }

  ElementSwitch.Player = Player;
})(window);
