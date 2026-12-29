(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  const BOSS_PHASES = [
    { elementId: "fire", weaknessId: "ice", title: "PYRO PHASE", color: "#ff6d00", core: "#ffe082" },
    { elementId: "ice", weaknessId: "lightning", title: "CRYO PHASE", color: "#38bdf8", core: "#e0f2fe" },
    { elementId: "lightning", weaknessId: "fire", title: "VOLT PHASE", color: "#facc15", core: "#fef9c3" },
  ];

  const ATTACK_PATTERNS = ["barrage", "skyRain", "charge"];

  /**
   * Level 3 Boss: Elemental Archon with changing elemental weaknesses,
   * multiple telegraphed attack patterns, and HP-threshold special novas.
   */
  class Boss {
    constructor(x, surfaceY) {
      const cfg = ElementSwitch.CONFIG;
      this.id = 9000;
      this.isBoss = true;
      this.name = "Elemental Archon";
      this.halfWidth = 34;
      this.halfHeight = 46;
      this.surfaceY = surfaceY;
      this.baseY = 235;
      this.x = x;
      this.y = this.baseY;
      this.patrolMinX = 70;
      this.patrolMaxX = cfg.canvasWidth - 70;

      this.maxHp = 450;
      this.hp = this.maxHp;
      this.displayHp = this.maxHp;
      this.alive = true;
      this.contactDamage = 18;
      this.requireWeakness = true;

      this.phaseIndex = 0;
      this.shiftTimer = 0;
      this.shiftInterval = 8.5;
      this.shiftFlash = 0;
      this._triggered66 = false;
      this._triggered33 = false;

      this.facing = -1;
      this.speed = 95;
      this.animTime = 0;
      this.hitFlash = 0;
      this.shieldFlash = 0;
      this.slowTimer = 0;
      this.knockbackVx = 0;
      this.lastHitAttackId = -1;

      this.aiState = "patrol"; // "patrol" | "telegraph" | "attack"
      this.attackCooldown = 2.0;
      this.telegraphTimer = 0;
      this.attackTimer = 0;
      this.attackVx = 0;
      this.patternIndex = 0;
      this.currentPattern = "barrage";
      this.skyBeams = []; // { x, timer, color }
    }

    get currentPhase() {
      return BOSS_PHASES[this.phaseIndex];
    }

    get elementId() {
      return this.currentPhase.elementId;
    }

    get weaknessId() {
      return this.currentPhase.weaknessId;
    }

    get def() {
      return {
        color: this.currentPhase.color,
        coreColor: this.currentPhase.core,
      };
    }

    get shiftRemaining() {
      return Math.max(0, this.shiftInterval - this.shiftTimer);
    }

    /** Shift the Boss to its next element & weakness, returning the new phase. */
    shiftElement(onEvent) {
      this.phaseIndex = (this.phaseIndex + 1) % BOSS_PHASES.length;
      this.shiftTimer = 0;
      this.shiftFlash = 1.0;
      if (typeof onEvent === "function") {
        onEvent({ type: "bossShift", boss: this, phase: this.currentPhase });
        onEvent({ type: "nova", boss: this });
      }
      return this.currentPhase;
    }

    /**
     * Apply damage. Only the Boss's current weakness element breaks its barrier.
     */
    takeDamage(baseDamage, attackerElementId, knockbackDir) {
      if (!this.alive) return null;

      if (attackerElementId !== this.weaknessId) {
        this.shieldFlash = 1.0;
        return {
          damage: 0,
          effectiveness: "blocked",
          defeated: false,
          requiredElementId: this.weaknessId,
        };
      }

      if (attackerElementId === "ice") {
        this.slowTimer = 1.4;
      }

      const damage = Math.round(baseDamage * ElementSwitch.CONFIG.combat.weaknessMultiplier);
      this.hp = Math.max(0, this.hp - damage);
      this.hitFlash = 1.0;
      this.knockbackVx = knockbackDir * 70;

      if (this.hp <= 0) {
        this.alive = false;
      }

      return { damage, effectiveness: "weak", defeated: !this.alive };
    }

    update(dt, player, onBossEvent) {
      if (!this.alive) return;
      this.animTime += dt;
      this.displayHp += (this.hp - this.displayHp) * Math.min(1, dt * 8);

      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 5);
      if (this.shieldFlash > 0) this.shieldFlash = Math.max(0, this.shieldFlash - dt * 4);
      if (this.shiftFlash > 0) this.shiftFlash = Math.max(0, this.shiftFlash - dt * 2.4);
      if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);

      // Update sky-drop warning beams before meteors fall
      for (let i = this.skyBeams.length - 1; i >= 0; i -= 1) {
        const beam = this.skyBeams[i];
        beam.timer -= dt;
        if (beam.timer <= 0) {
          if (typeof onBossEvent === "function") {
            onBossEvent({ type: "skyDrop", x: beam.x, boss: this });
          }
          this.skyBeams.splice(i, 1);
        }
      }

      // Check HP threshold phase shifts (66% and 33%)
      const hpPct = this.hp / this.maxHp;
      if (!this._triggered66 && hpPct <= 0.66) {
        this._triggered66 = true;
        this.shiftElement(onBossEvent);
      } else if (!this._triggered33 && hpPct <= 0.33) {
        this._triggered33 = true;
        this.shiftElement(onBossEvent);
      }

      // Timed periodic element shift
      this.shiftTimer += dt;
      if (this.shiftTimer >= this.shiftInterval) {
        this.shiftElement(onBossEvent);
      }

      // Movement & Multi-Attack AI
      if (Math.abs(this.knockbackVx) > 4) {
        this.x += this.knockbackVx * dt;
        this.knockbackVx *= Math.pow(0.03, dt);
      } else {
        this.knockbackVx = 0;
      }

      if (this.attackCooldown > 0 && this.aiState === "patrol") {
        this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      }

      const activeSpeed = this.slowTimer > 0 ? this.speed * 0.5 : this.speed;

      if (this.aiState === "telegraph") {
        if (player) this.facing = player.x >= this.x ? 1 : -1;
        this.telegraphTimer -= dt;
        if (this.telegraphTimer <= 0) {
          this._executePattern(player, onBossEvent);
        }
      } else if (this.aiState === "attack") {
        this.x += this.attackVx * dt;
        this.attackTimer -= dt;
        if (this.attackTimer <= 0) {
          this.aiState = "patrol";
          this.attackVx = 0;
          this.attackCooldown = 2.3;
        }
      } else {
        // Hover/glide patrol & face player
        const targetY = this.baseY + Math.sin(this.animTime * 2.2) * 18;
        this.y += (targetY - this.y) * Math.min(1, dt * 4);
        this.x += this.facing * activeSpeed * dt;

        if (this.x <= this.patrolMinX) {
          this.x = this.patrolMinX;
          this.facing = 1;
        } else if (this.x >= this.patrolMaxX) {
          this.x = this.patrolMaxX;
          this.facing = -1;
        }

        if (this.attackCooldown <= 0 && player && player.alive) {
          this.currentPattern = ATTACK_PATTERNS[this.patternIndex % ATTACK_PATTERNS.length];
          this.patternIndex += 1;
          this.aiState = "telegraph";
          this.telegraphTimer = 0.62;
        }
      }
    }

    _executePattern(player, onBossEvent) {
      if (this.currentPattern === "barrage") {
        if (typeof onBossEvent === "function") {
          onBossEvent({ type: "barrage", boss: this });
        }
        this.aiState = "patrol";
        this.attackCooldown = 2.4;
      } else if (this.currentPattern === "skyRain") {
        const px = player ? player.x : ElementSwitch.CONFIG.canvasWidth / 2;
        const offsets = [-180, -60, 60, 180];
        for (const off of offsets) {
          const tx = Math.max(50, Math.min(ElementSwitch.CONFIG.canvasWidth - 50, px + off));
          this.skyBeams.push({ x: tx, timer: 0.55, color: this.currentPhase.color });
        }
        this.aiState = "patrol";
        this.attackCooldown = 2.8;
      } else {
        // Titan Charge along floor-level lane
        this.y = ElementSwitch.CONFIG.floorY - this.halfHeight - 4;
        this.facing = player && player.x < this.x ? -1 : 1;
        this.attackVx = this.facing * 390;
        this.attackTimer = 0.72;
        this.aiState = "attack";
        if (typeof onBossEvent === "function") {
          onBossEvent({ type: "charge", boss: this });
        }
      }
    }

    render(ctx, assets, activePlayerElementId, elementMap) {
      if (!this.alive) return;
      const phase = this.currentPhase;
      const weakElem = elementMap.get(this.weaknessId);
      const isCountered = activePlayerElementId === this.weaknessId;

      // Sky-drop warning laser columns
      for (const beam of this.skyBeams) {
        ctx.save();
        ctx.strokeStyle = beam.color;
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(this.animTime * 20);
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(beam.x, 0);
        ctx.lineTo(beam.x, ElementSwitch.CONFIG.floorY);
        ctx.stroke();
        ctx.restore();
      }

      // Ground shadow
      const heightRatio = Math.max(0.35, 1 - (ElementSwitch.CONFIG.floorY - (this.y + this.halfHeight)) / 320);
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.ellipse(this.x, ElementSwitch.CONFIG.floorY + 4, 38 * heightRatio, 8 * heightRatio, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Phase-shift shockwave ring
      if (this.shiftFlash > 0) {
        ctx.save();
        ctx.strokeStyle = phase.color;
        ctx.globalAlpha = this.shiftFlash * 0.85;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 44 + (1 - this.shiftFlash) * 90, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Rotating elemental sigil ring behind Boss
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.animTime * 1.4);
      ctx.strokeStyle = phase.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Titan Charge afterimage trail during attack
      if (this.aiState === "attack") {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = phase.color;
        ctx.beginPath();
        ctx.arc(this.x - this.facing * 26, this.y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.x - this.facing * 48, this.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Boss Archon Body
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(this.facing, 1);
      ctx.shadowColor = this.hitFlash > 0.2 ? "#ffffff" : phase.color;
      ctx.shadowBlur = this.hitFlash > 0.2 ? 26 : 18;

      // Floating elemental wings
      ctx.fillStyle = "#111827";
      ctx.strokeStyle = phase.color;
      ctx.lineWidth = 2.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 12, -16);
        ctx.lineTo(side * 42, -34 + Math.sin(this.animTime * 4) * 4);
        ctx.lineTo(side * 34, 6);
        ctx.lineTo(side * 14, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Main armored hull
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(24, -20);
      ctx.lineTo(20, 28);
      ctx.lineTo(0, 44);
      ctx.lineTo(-20, 28);
      ctx.lineTo(-24, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Active element emblem inside Boss chest
      const chestIcon = assets.getImage(this.elementId);
      if (chestIcon) {
        ctx.drawImage(chestIcon, -14, -14, 28, 28);
      }

      // Crown & glowing eyes
      ctx.fillStyle = phase.core;
      ctx.beginPath();
      ctx.ellipse(8, -24, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (this.hitFlash > 0.1) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(this.hitFlash * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Shield Ring when wrong element is selected
      if (!isCountered && weakElem) {
        ctx.save();
        ctx.strokeStyle = weakElem.color;
        ctx.globalAlpha = this.shieldFlash > 0 ? 0.95 : 0.45;
        ctx.lineWidth = this.shieldFlash > 0 ? 3.5 : 2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(this.x, this.y, 54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Attack Telegraph Warning
      if (this.aiState === "telegraph") {
        ctx.save();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 28 + this.telegraphTimer * 45, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#fde047";
        ctx.font = "800 13px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        const tag = this.currentPattern === "skyRain"
          ? "⚠ SKY DROP"
          : this.currentPattern === "charge"
          ? "⚠ TITAN CHARGE"
          : "⚠ BARRAGE";
        ctx.fillText(tag, this.x, this.y - this.halfHeight - 34);
        ctx.restore();
      }

      // Overhead Boss Weakness Badge
      if (weakElem) {
        const badgeW = 104;
        const badgeH = 20;
        const bx = this.x - badgeW / 2;
        const by = this.y - this.halfHeight - 26;

        ctx.save();
        ctx.fillStyle = isCountered ? "rgba(15, 23, 42, 0.95)" : "rgba(8, 12, 24, 0.88)";
        ctx.strokeStyle = isCountered ? weakElem.color : "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = isCountered ? 2 : 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, badgeW, badgeH, 6);
        ctx.fill();
        ctx.stroke();

        const wIcon = assets.getImage(weakElem.id);
        if (wIcon) {
          ctx.drawImage(wIcon, bx + 5, by + 3, 14, 14);
        }
        ctx.fillStyle = isCountered ? weakElem.color : "#f8fafc";
        ctx.font = "700 10.5px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText(`WEAK [${weakElem.key}] ${weakElem.name.toUpperCase()}`, bx + 22, by + 13.5);
        ctx.restore();
      }
    }
  }

  ElementSwitch.Boss = Boss;
})(window);
