(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /**
   * Data-driven elemental projectile definitions for Fire, Ice, and Lightning.
   */
  const PROJECTILE_SPECS = {
    fire: {
      speed: 480,
      radius: 11,
      damage: 24,
      gravity: 110,
      life: 1.5,
      color: "#ff6d00",
      coreColor: "#fff59d",
      pierce: false,
      splashRadius: 56,
    },
    ice: {
      speed: 540,
      radius: 10,
      damage: 22,
      gravity: 0,
      life: 1.45,
      color: "#38bdf8",
      coreColor: "#e0f2fe",
      pierce: false,
      splashRadius: 0,
    },
    lightning: {
      speed: 780,
      radius: 9,
      damage: 20,
      gravity: 0,
      life: 1.0,
      color: "#facc15",
      coreColor: "#fef9c3",
      pierce: false,
      splashRadius: 0,
    },
  };

  /** Single elemental projectile with physics, trail particles, and custom rendering. */
  class Projectile {
    constructor(elementId, x, y, vx, vy, options = {}) {
      const spec = PROJECTILE_SPECS[elementId] || PROJECTILE_SPECS.fire;
      this.elementId = elementId;
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.radius = options.radius || spec.radius;
      this.damage = options.damage || spec.damage;
      this.gravity = options.gravity !== undefined ? options.gravity : spec.gravity;
      this.life = options.life || spec.life;
      this.maxLife = this.life;
      this.color = spec.color;
      this.coreColor = spec.coreColor;
      this.pierce = Boolean(options.pierce);
      this.splashRadius = options.splashRadius !== undefined ? options.splashRadius : spec.splashRadius;
      this.isSpecial = Boolean(options.isSpecial);
      this.facing = vx >= 0 ? 1 : -1;
      this.alive = true;
      this.age = 0;
      this.hitEnemyIds = new Set();
    }

    update(dt, particles) {
      if (!this.alive) return;
      const cfg = ElementSwitch.CONFIG;

      this.age += dt;
      this.life -= dt;
      this.vy += this.gravity * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (Math.random() < 0.75) {
        particles.push({
          x: this.x - this.facing * 6 + (Math.random() - 0.5) * 6,
          y: this.y + (Math.random() - 0.5) * 6,
          vx: -this.vx * 0.1 + (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28,
          life: 0.22,
          maxLife: 0.22,
          size: this.isSpecial ? 4 : 2.8,
          color: this.color,
        });
      }

      if (
        this.life <= 0 ||
        this.x < -30 ||
        this.x > cfg.canvasWidth + 30 ||
        this.y > cfg.floorY + 6 ||
        this.y < -40
      ) {
        this.alive = false;
      }
    }

    render(ctx) {
      if (!this.alive) return;
      ctx.save();
      ctx.translate(this.x, this.y);
      const angle = Math.atan2(this.vy, this.vx);
      ctx.rotate(angle);

      ctx.shadowColor = this.color;
      ctx.shadowBlur = this.isSpecial ? 22 : 14;

      if (this.elementId === "fire") {
        // Blazing fireball with flickering corona
        const flicker = 1 + 0.14 * Math.sin(this.age * 36);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(-this.radius * 2.1 * flicker, 0);
        ctx.quadraticCurveTo(-this.radius * 0.4, -this.radius * flicker, this.radius, 0);
        ctx.quadraticCurveTo(-this.radius * 0.4, this.radius * flicker, -this.radius * 2.1 * flicker, 0);
        ctx.fill();

        ctx.fillStyle = this.coreColor;
        ctx.beginPath();
        ctx.arc(2, 0, this.radius * 0.54, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.elementId === "ice") {
        // Sharp crystalline frost lance + orbiting shimmer
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(this.radius * 1.65, 0);
        ctx.lineTo(-this.radius * 0.5, -this.radius * 0.65);
        ctx.lineTo(-this.radius * 1.55, 0);
        ctx.lineTo(-this.radius * 0.5, this.radius * 0.65);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = this.coreColor;
        ctx.beginPath();
        ctx.moveTo(this.radius * 1.25, 0);
        ctx.lineTo(-this.radius * 0.3, -this.radius * 0.25);
        ctx.lineTo(-this.radius * 0.85, 0);
        ctx.lineTo(-this.radius * 0.3, this.radius * 0.25);
        ctx.closePath();
        ctx.fill();
      } else {
        // Dynamic crackling lightning bolt spear
        const j1 = Math.sin(this.age * 55) * 4;
        const j2 = Math.cos(this.age * 62) * 4;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = this.isSpecial ? 5 : 3.5;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-this.radius * 2.3, 0);
        ctx.lineTo(-this.radius * 0.9, -5 + j1);
        ctx.lineTo(-this.radius * 0.1, 5 + j2);
        ctx.lineTo(this.radius * 0.9, -4 - j1);
        ctx.lineTo(this.radius * 1.9, 0);
        ctx.stroke();

        ctx.strokeStyle = this.coreColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /** Manages firing, updating, colliding, and rendering elemental projectiles. */
  class ProjectileManager {
    constructor() {
      this.projectiles = [];
      this.particles = [];
    }

    /**
     * Spawn a standard single projectile for the given element.
     */
    spawnStandard(elementId, x, y, facing) {
      const spec = PROJECTILE_SPECS[elementId] || PROJECTILE_SPECS.fire;
      const vy = elementId === "fire" ? -42 : 0;
      this.projectiles.push(
        new Projectile(elementId, x, y, spec.speed * facing, vy)
      );
    }

    /**
     * Spawn an element-specific special multi-projectile or piercing attack.
     */
    spawnSpecial(elementId, x, y, facing) {
      const spec = PROJECTILE_SPECS[elementId] || PROJECTILE_SPECS.fire;

      if (elementId === "fire") {
        // Meteor Volley: 3 arcing fireballs
        for (const vyOffset of [-160, -70, 20]) {
          this.projectiles.push(
            new Projectile("fire", x, y, spec.speed * 0.95 * facing, vyOffset, {
              radius: 13,
              damage: 26,
              isSpecial: true,
              splashRadius: 72,
            })
          );
        }
      } else if (elementId === "ice") {
        // Glacier Fan: 3 spread frost lances
        for (const vyOffset of [-115, 0, 115]) {
          this.projectiles.push(
            new Projectile("ice", x, y, spec.speed * facing, vyOffset, {
              radius: 11,
              damage: 22,
              isSpecial: true,
            })
          );
        }
      } else {
        // Storm Surge: piercing high-velocity volt beam
        this.projectiles.push(
          new Projectile("lightning", x, y, spec.speed * 1.2 * facing, 0, {
            radius: 13,
            damage: 34,
            pierce: true,
            isSpecial: true,
            life: 1.1,
          })
        );
      }
    }

    spawnImpactBurst(x, y, color, count = 10) {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const speed = 70 + Math.random() * 140;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.32 + Math.random() * 0.16,
          maxLife: 0.48,
          size: 3 + Math.random() * 2.5,
          color,
        });
      }
    }

    update(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
        const proj = this.projectiles[i];
        proj.update(dt, this.particles);
        if (!proj.alive) {
          this.spawnImpactBurst(proj.x, proj.y, proj.color, 6);
          this.projectiles.splice(i, 1);
        }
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

    render(ctx) {
      if (this.particles.length > 100) {
        this.particles.splice(0, this.particles.length - 100);
      }
      ctx.save();
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      for (const proj of this.projectiles) {
        proj.render(ctx);
      }
    }
  }

  ElementSwitch.Projectile = Projectile;
  ElementSwitch.ProjectileManager = ProjectileManager;
})(window);
