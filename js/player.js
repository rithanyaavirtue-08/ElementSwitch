(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /**
   * Animated 2D fantasy player character with idle, walking, jumping,
   * and elemental attack animations, WASD + Arrow-key movement, and platform physics.
   */
  class Player {
    constructor(x, y) {
      const cfg = ElementSwitch.CONFIG.player;
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.halfWidth = cfg.halfWidth;
      this.halfHeight = cfg.halfHeight;
      this.facing = 1; // 1 = right, -1 = left
      this.grounded = false;

      this.elementIndex = 0;
      this.switchFlash = 0;
      this.dropThroughTimer = 0;

      // Health & damage state
      this.maxHp = cfg.maxHp;
      this.hp = cfg.maxHp;
      this.displayHp = cfg.maxHp;
      this.alive = true;
      this.invulnTimer = 0;
      this.damageFlash = 0;
      this.knockbackVx = 0;

      // Animation state machine: "idle" | "walk" | "attack" | "jump"
      this.state = "idle";
      this.animTime = 0;
      this.walkCycle = 0;
      this.attackTimer = 0;
      this.attackCooldownTimer = 0;
      this.projectileCooldownTimer = 0;
      this.specialCooldownTimer = 0;
      this.attackDuration = cfg.attackDuration;
      this.attackMode = "slash";
      this.attackId = 0;

      this.particles = [];
      this.particleTimer = 0;
      this._stepDustReady = true;
    }

    get currentElement() {
      return ElementSwitch.CONFIG.elements[this.elementIndex];
    }

    /**
     * Switch to a specific element index and emit an elemental burst.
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
      this._spawnBurst(14, this.x, this.y);
      return true;
    }

    /** Trigger an elemental melee slash attack if alive and off cooldown. */
    triggerAttack() {
      if (!this.alive || this.attackCooldownTimer > 0 || this.attackTimer > 0) {
        return false;
      }
      this.attackId += 1;
      this.attackMode = "slash";
      this.attackTimer = this.attackDuration;
      this.attackCooldownTimer = ElementSwitch.CONFIG.player.attackCooldown;
      this.state = "attack";

      // Forward slash spark burst
      const tipX = this.x + this.facing * 36;
      const tipY = this.y - 4;
      this._spawnSlashParticles(tipX, tipY);
      return true;
    }

    /** Trigger a ranged elemental projectile shot if alive and off cooldown. */
    triggerProjectile(projectileManager) {
      if (!this.alive || !projectileManager || this.projectileCooldownTimer > 0 || this.attackTimer > 0) {
        return false;
      }
      this.attackMode = "cast";
      this.attackTimer = this.attackDuration * 0.72;
      this.projectileCooldownTimer = ElementSwitch.CONFIG.player.projectileCooldown;
      this.state = "attack";

      const spawnX = this.x + this.facing * 26;
      const spawnY = this.y - 4;
      projectileManager.spawnStandard(this.currentElement.id, spawnX, spawnY, this.facing);
      this._spawnSlashParticles(spawnX, spawnY);
      return true;
    }

    /** Trigger an element-specific heavy/multi-projectile special attack if alive and off cooldown. */
    triggerSpecial(projectileManager) {
      if (!this.alive || !projectileManager || this.specialCooldownTimer > 0 || this.attackTimer > 0) {
        return false;
      }
      this.attackMode = "special";
      this.attackTimer = this.attackDuration;
      this.specialCooldownTimer = ElementSwitch.CONFIG.player.specialCooldown;
      this.state = "attack";

      const spawnX = this.x + this.facing * 26;
      const spawnY = this.y - 6;
      projectileManager.spawnSpecial(this.currentElement.id, spawnX, spawnY, this.facing);
      this._spawnBurst(12, spawnX, spawnY);
      return true;
    }

    /** Return active melee elemental slash hitbox during the strike window. */
    getAttackHitbox() {
      if (this.attackTimer <= 0 || this.attackMode !== "slash") return { active: false };
      const progress = 1 - this.attackTimer / this.attackDuration;
      if (progress < 0.2 || progress > 0.78) return { active: false };

      return {
        active: true,
        attackId: this.attackId,
        x: this.x + this.facing * 40,
        y: this.y - 4,
        width: 66,
        height: 58,
        facing: this.facing,
        elementId: this.currentElement.id,
      };
    }

    /** Apply damage to the player if not invulnerable. Returns true if damaged. */
    takeDamage(amount, knockbackDir = 0) {
      if (!this.alive || this.invulnTimer > 0) return false;
      this.hp = Math.max(0, this.hp - amount);
      this.invulnTimer = ElementSwitch.CONFIG.player.invulnDuration;
      this.damageFlash = 1.0;
      this.knockbackVx = knockbackDir * 240;
      this.vy = Math.min(this.vy, -210);
      this._spawnBurst(12, this.x, this.y, "#ef4444");

      if (this.hp <= 0) {
        this.alive = false;
      }
      return true;
    }

    /** Restore player HP up to maxHp. */
    heal(amount) {
      if (!this.alive) return;
      this.hp = Math.min(this.maxHp, this.hp + amount);
    }

    /** Reset player health, timers, and position for a new run. */
    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.hp = this.maxHp;
      this.displayHp = this.maxHp;
      this.alive = true;
      this.invulnTimer = 0;
      this.damageFlash = 0;
      this.knockbackVx = 0;
      this.attackTimer = 0;
      this.attackCooldownTimer = 0;
      this.projectileCooldownTimer = 0;
      this.specialCooldownTimer = 0;
      this.state = "idle";
    }

    _spawnBurst(count, cx, cy, overrideColor = null) {
      const color = overrideColor || this.currentElement.color;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const speed = 70 + Math.random() * 140;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 3 + Math.random() * 3,
          color,
        });
      }
    }

    _spawnSlashParticles(cx, cy) {
      const color = this.currentElement.color;
      for (let i = 0; i < 12; i += 1) {
        const spread = (Math.random() - 0.5) * 1.3;
        const speed = 130 + Math.random() * 170;
        this.particles.push({
          x: cx,
          y: cy + (Math.random() - 0.5) * 20,
          vx: Math.cos(spread) * speed * this.facing,
          vy: Math.sin(spread) * speed - 20,
          life: 0.24 + Math.random() * 0.16,
          maxLife: 0.4,
          size: 2.5 + Math.random() * 3.5,
          color,
        });
      }
    }

    _spawnFootDust() {
      const footY = this.y + this.halfHeight - 2;
      for (let i = 0; i < 3; i += 1) {
        this.particles.push({
          x: this.x - this.facing * 8 + (Math.random() - 0.5) * 10,
          y: footY,
          vx: -this.facing * (25 + Math.random() * 35),
          vy: -15 - Math.random() * 25,
          life: 0.28,
          maxLife: 0.28,
          size: 2.5 + Math.random() * 2,
          color: "rgba(203, 213, 225, 0.75)",
        });
      }
    }

    _spawnTrailParticle() {
      const color = this.currentElement.color;
      this.particles.push({
        x: this.x - this.facing * 10 + (Math.random() - 0.5) * 16,
        y: this.y + (Math.random() - 0.5) * 24,
        vx: -this.vx * 0.12 + (Math.random() - 0.5) * 24,
        vy: -20 - Math.random() * 30,
        life: 0.36,
        maxLife: 0.36,
        size: 2 + Math.random() * 2,
        color,
      });
    }

    /** Find the highest supporting surface Y directly beneath the player for shadow projection. */
    _findSupportY(platforms) {
      let supportY = ElementSwitch.CONFIG.floorY;
      const footY = this.y + this.halfHeight;
      for (const plat of platforms) {
        if (this.x >= plat.x && this.x <= plat.x + plat.width && plat.y >= footY - 4) {
          supportY = Math.min(supportY, plat.y);
        }
      }
      return supportY;
    }

    /**
     * Update movement (WASD + Arrow keys), attacks, platform collisions, and animations.
     * @param {number} dt Delta time in seconds
     * @param {ElementSwitch.InputHandler} input
     * @param {Array<{x: number, y: number, width: number, height: number}>} [platforms]
     */
    update(dt, input, platforms = [], projectileManager = null) {
      const cfg = ElementSwitch.CONFIG;
      const elem = this.currentElement;
      this.animTime += dt;

      // Smooth trailing HP bar animation
      this.displayHp += (this.hp - this.displayHp) * Math.min(1, dt * 8);

      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      }
      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 3.5);
      }

      if (!this.alive) {
        for (let i = this.particles.length - 1; i >= 0; i -= 1) {
          const p = this.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) this.particles.splice(i, 1);
        }
        return;
      }

      if (this.attackCooldownTimer > 0) {
        this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
      }
      if (this.projectileCooldownTimer > 0) {
        this.projectileCooldownTimer = Math.max(0, this.projectileCooldownTimer - dt);
      }
      if (this.specialCooldownTimer > 0) {
        this.specialCooldownTimer = Math.max(0, this.specialCooldownTimer - dt);
      }
      if (this.attackTimer > 0) {
        this.attackTimer = Math.max(0, this.attackTimer - dt);
      }

      if (input.wasAnyJustPressed(["KeyJ", "KeyZ", "Enter"])) {
        this.triggerAttack();
      } else if (input.wasAnyJustPressed(["KeyK", "KeyX"])) {
        this.triggerProjectile(projectileManager);
      } else if (input.wasAnyJustPressed(["KeyL", "KeyC"])) {
        this.triggerSpecial(projectileManager);
      }

      // WASD + Arrow-key horizontal movement + knockback blend
      let moveDir = 0;
      if (input.isAnyHeld(["ArrowLeft", "KeyA"])) moveDir -= 1;
      if (input.isAnyHeld(["ArrowRight", "KeyD"])) moveDir += 1;

      if (moveDir !== 0 && this.attackTimer <= 0) {
        this.facing = moveDir;
      }

      if (Math.abs(this.knockbackVx) > 8) {
        this.vx = this.knockbackVx;
        this.knockbackVx *= Math.pow(0.02, dt);
      } else {
        this.knockbackVx = 0;
        this.vx = moveDir * cfg.player.baseSpeed * elem.speedMultiplier;
      }

      if (this.dropThroughTimer > 0) {
        this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
      }

      // Drop through platforms (S / ArrowDown)
      if (this.grounded && input.wasAnyJustPressed(["ArrowDown", "KeyS"])) {
        if (this.y + this.halfHeight < cfg.floorY - 2) {
          this.dropThroughTimer = 0.22;
          this.grounded = false;
        }
      }

      // Jump (W / ArrowUp)
      if (this.grounded && input.wasAnyJustPressed(["ArrowUp", "KeyW"])) {
        this.vy = cfg.player.jumpVelocity;
        this.grounded = false;
      }

      const prevBottom = this.y + this.halfHeight;
      this.vy += cfg.player.baseGravity * elem.gravityMultiplier * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Clamp within arena walls
      if (this.x - this.halfWidth < 0) {
        this.x = this.halfWidth;
      } else if (this.x + this.halfWidth > cfg.canvasWidth) {
        this.x = cfg.canvasWidth - this.halfWidth;
      }

      this.grounded = false;

      // One-way platform landing while descending
      if (this.vy >= 0 && this.dropThroughTimer <= 0) {
        const currBottom = this.y + this.halfHeight;
        for (const plat of platforms) {
          const withinX = this.x + this.halfWidth * 0.6 >= plat.x && this.x - this.halfWidth * 0.6 <= plat.x + plat.width;
          if (withinX && prevBottom <= plat.y + 6 && currBottom >= plat.y) {
            this.y = plat.y - this.halfHeight;
            this.vy = 0;
            this.grounded = true;
            break;
          }
        }
      }

      // Ground floor collision
      if (this.y + this.halfHeight >= cfg.floorY) {
        this.y = cfg.floorY - this.halfHeight;
        this.vy = 0;
        this.grounded = true;
      }

      // Resolve animation state
      if (this.attackTimer > 0) {
        this.state = "attack";
      } else if (!this.grounded) {
        this.state = "jump";
      } else if (Math.abs(this.vx) > 10) {
        this.state = "walk";
        this.walkCycle += dt * (9.5 * elem.speedMultiplier);
        const stepSine = Math.sin(this.walkCycle);
        if (Math.abs(stepSine) > 0.92 && this._stepDustReady) {
          this._spawnFootDust();
          this._stepDustReady = false;
        } else if (Math.abs(stepSine) < 0.4) {
          this._stepDustReady = true;
        }
      } else {
        this.state = "idle";
      }

      if (this.switchFlash > 0) {
        this.switchFlash = Math.max(0, this.switchFlash - dt * 3.5);
      }

      this.particleTimer += dt;
      if (this.particleTimer >= 0.055) {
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
     * Render particles, ground shadow, animated fantasy character, and elemental attack slash.
     * @param {CanvasRenderingContext2D} ctx
     * @param {ElementSwitch.AssetLoader} assets
     * @param {Array<{x: number, y: number, width: number}>} [platforms]
     */
    render(ctx, assets, platforms = []) {
      const elem = this.currentElement;

      // 1. Ambient & burst particles (batched state + capped array)
      if (this.particles.length > 80) {
        this.particles.splice(0, this.particles.length - 80);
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

      // 2. Dynamic shadow projected onto nearest platform or floor
      const supportY = this._findSupportY(platforms);
      const heightRatio = Math.max(0.28, 1 - (supportY - (this.y + this.halfHeight)) / 240);
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.beginPath();
      ctx.ellipse(this.x, supportY + 3, 20 * heightRatio, 5.5 * heightRatio, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Double-ring elemental switch shockwave
      if (this.switchFlash > 0) {
        const ringRadius = 26 + (1 - this.switchFlash) * 44;
        ctx.save();
        ctx.strokeStyle = elem.color;
        ctx.globalAlpha = this.switchFlash * 0.85;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.x, this.y, ringRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = this.switchFlash * 0.55;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, ringRadius * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3b. Active elemental ambient aura (embers / ice crystals / lightning arcs)
      if (this.alive) {
        this._renderElementalAura(ctx, elem);
      }

      // 4. Compute animation pose offsets
      const pose = this._computePose();

      // 5. Render articulated character sprite (blinks briefly during invulnerability)
      const blinkHide = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 1;
      if (this.alive && !blinkHide) {
        ctx.save();
        ctx.translate(this.x + pose.lungeX * this.facing, this.y + pose.bodyBob);
        ctx.scale(this.facing, 1);
        ctx.rotate(pose.torsoTilt);

        this._renderCloak(ctx, elem, pose);
        this._renderLegs(ctx, pose);
        this._renderTorso(ctx, elem, assets);
        this._renderHead(ctx, elem, pose);
        this._renderWeaponArm(ctx, elem, assets, pose);

        ctx.restore();
      }

      // 6. Render elemental melee slash crescent only for melee attacks
      if (this.attackTimer > 0 && this.attackMode === "slash") {
        this._renderAttackSlash(ctx, elem);
      }
    }

    _renderElementalAura(ctx, elem) {
      ctx.save();
      if (elem.id === "fire") {
        const pulse = 0.25 + 0.12 * Math.sin(this.animTime * 8);
        const aura = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, 38);
        aura.addColorStop(0, `rgba(255, 109, 0, ${pulse})`);
        aura.addColorStop(1, "rgba(255, 109, 0, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 38, 0, Math.PI * 2);
        ctx.fill();
      } else if (elem.id === "ice") {
        ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i += 1) {
          const ang = this.animTime * 2.2 + (i * Math.PI * 2) / 3;
          const ox = this.x + Math.cos(ang) * 28;
          const oy = this.y + Math.sin(ang) * 20;
          ctx.beginPath();
          ctx.moveTo(ox, oy - 4);
          ctx.lineTo(ox + 4, oy);
          ctx.lineTo(ox, oy + 4);
          ctx.lineTo(ox - 4, oy);
          ctx.closePath();
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
        ctx.lineWidth = 1.6;
        const a1 = this.animTime * 11;
        const sx = this.x + Math.cos(a1) * 24;
        const sy = this.y + Math.sin(a1) * 26;
        const ex = this.x + Math.cos(a1 + 1.8) * 26;
        const ey = this.y + Math.sin(a1 + 1.8) * 24;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo((sx + ex) / 2 + Math.sin(this.animTime * 35) * 6, (sy + ey) / 2 - 5);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }

    _computePose() {
      const idleBreath = Math.sin(this.animTime * 3.2);
      const pose = {
        bodyBob: idleBreath * 1.8,
        torsoTilt: 0,
        lungeX: 0,
        legFrontAngle: 0,
        legBackAngle: 0,
        armAngle: -0.25 + idleBreath * 0.07,
        cloakWave: Math.sin(this.animTime * 3.6) * 4,
      };

      if (this.state === "walk") {
        const stride = Math.sin(this.walkCycle);
        pose.bodyBob = -Math.abs(Math.cos(this.walkCycle)) * 4.5;
        pose.torsoTilt = 0.09;
        pose.legFrontAngle = stride * 0.65;
        pose.legBackAngle = -stride * 0.65;
        pose.armAngle = -0.35 - stride * 0.35;
        pose.cloakWave = Math.sin(this.walkCycle * 1.4) * 7 - 5;
      } else if (this.state === "jump") {
        const rising = this.vy < 0;
        pose.bodyBob = 0;
        pose.torsoTilt = rising ? -0.06 : 0.08;
        pose.legFrontAngle = rising ? -0.45 : 0.25;
        pose.legBackAngle = rising ? 0.35 : -0.2;
        pose.armAngle = rising ? -0.9 : -0.35;
        pose.cloakWave = rising ? 6 : -10;
      } else if (this.state === "attack") {
        const progress = 1 - this.attackTimer / this.attackDuration;
        // Windup (0..0.25) -> Fast swing (0.25..0.65) -> Follow-through (0.65..1)
        let swing;
        if (progress < 0.25) {
          swing = -1.35 * (progress / 0.25);
          pose.lungeX = -4;
        } else if (progress < 0.65) {
          const t = (progress - 0.25) / 0.4;
          swing = -1.35 + t * 2.55;
          pose.lungeX = t * 10;
        } else {
          const t = (progress - 0.65) / 0.35;
          swing = 1.2 - t * 1.35;
          pose.lungeX = (1 - t) * 10;
        }
        pose.torsoTilt = 0.18;
        pose.legFrontAngle = -0.35;
        pose.legBackAngle = 0.4;
        pose.armAngle = swing;
        pose.cloakWave = -11;
      }

      return pose;
    }

    _renderCloak(ctx, elem, pose) {
      ctx.save();
      ctx.fillStyle = "#161f36";
      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.quadraticCurveTo(-18, 4, -22 + pose.cloakWave * 0.4, 22 + Math.abs(pose.cloakWave) * 0.3);
      ctx.lineTo(-6, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _renderLegs(ctx, pose) {
      const drawLeg = (angle, tint) => {
        ctx.save();
        ctx.translate(0, 10);
        ctx.rotate(angle);
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.roundRect(-4, 0, 8, 17, 3);
        ctx.fill();
        // Boot
        ctx.fillStyle = "#334155";
        ctx.beginPath();
        ctx.roundRect(-4, 14, 11, 6, 2);
        ctx.fill();
        ctx.restore();
      };

      drawLeg(pose.legBackAngle, "#0f172a");
      drawLeg(pose.legFrontAngle, "#1e293b");
    }

    _renderTorso(ctx, elem, assets) {
      ctx.save();
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-10, -12, 20, 24, 6);
      ctx.fill();
      ctx.stroke();

      // Chest elemental crest
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 10;
      const icon = assets.getImage(elem.id);
      if (icon) {
        ctx.drawImage(icon, -6, -6, 12, 12);
      } else {
        ctx.fillStyle = elem.color;
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderHead(ctx, elem, pose) {
      ctx.save();
      ctx.translate(1, -21 + pose.bodyBob * 0.25);

      // Hood / helmet dome
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing visor eye
      ctx.fillStyle = elem.color;
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.ellipse(4.5, -1, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderWeaponArm(ctx, elem, assets, pose) {
      ctx.save();
      ctx.translate(4, -5);
      ctx.rotate(pose.armAngle);

      // Forearm
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.roundRect(-3, -3, 14, 6, 3);
      ctx.fill();

      // Elemental staff / blade held forward
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(9, -12);
      ctx.lineTo(9, 16);
      ctx.stroke();

      // Glowing elemental tip
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 14;
      const icon = assets.getImage(elem.id);
      if (icon) {
        ctx.drawImage(icon, 2, -24, 14, 14);
      } else {
        ctx.fillStyle = elem.color;
        ctx.beginPath();
        ctx.arc(9, -16, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderAttackSlash(ctx, elem) {
      const progress = 1 - this.attackTimer / this.attackDuration;
      if (progress < 0.2 || progress > 0.85) return;

      const alpha = 1 - Math.abs(progress - 0.5) / 0.35;
      ctx.save();
      ctx.translate(this.x + this.facing * 18, this.y - 4);
      ctx.scale(this.facing, 1);

      ctx.strokeStyle = elem.color;
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 18;
      ctx.globalAlpha = Math.max(0, alpha * 0.92);

      if (elem.id === "lightning") {
        // Jagged electric arc slash
        ctx.lineWidth = 4;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(8, -32);
        ctx.lineTo(28, -16);
        ctx.lineTo(20, -2);
        ctx.lineTo(38, 12);
        ctx.lineTo(14, 32);
        ctx.stroke();
      } else if (elem.id === "ice") {
        // Crystalline frost crescent + shards
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 34, -0.95, 0.95);
        ctx.stroke();

        ctx.fillStyle = "#e0f2fe";
        for (const angle of [-0.6, 0, 0.6]) {
          ctx.save();
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(30, 0);
          ctx.lineTo(44, -4);
          ctx.lineTo(48, 0);
          ctx.lineTo(44, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else {
        // Fire crescent blaze
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 34, -0.95, 0.95);
        ctx.stroke();

        ctx.strokeStyle = "#fff59d";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(2, 0, 32, -0.75, 0.75);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  ElementSwitch.Player = Player;
})(window);
