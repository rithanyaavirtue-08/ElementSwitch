(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  const ELEMENT_BY_ID = () => {
    const map = new Map();
    for (const el of ElementSwitch.CONFIG.elements) {
      map.set(el.id, el);
    }
    return map;
  };

  /** Data-driven configuration for the 3 elemental enemy archetypes. */
  const ENEMY_TYPES = {
    fire: {
      id: "fire",
      name: "Ember Brute",
      elementId: "fire",
      weaknessId: "ice",
      maxHp: 120,
      speed: 56,
      halfWidth: 22,
      halfHeight: 28,
      contactDamage: 18,
      color: "#ff6d00",
      bodyDark: "#2b130d",
      coreColor: "#ffe082",
      hover: false,
    },
    ice: {
      id: "ice",
      name: "Frost Wraith",
      elementId: "ice",
      weaknessId: "lightning",
      maxHp: 90,
      speed: 78,
      halfWidth: 19,
      halfHeight: 28,
      contactDamage: 14,
      color: "#38bdf8",
      bodyDark: "#0c2238",
      coreColor: "#e0f2fe",
      hover: true,
    },
    lightning: {
      id: "lightning",
      name: "Storm Stalker",
      elementId: "lightning",
      weaknessId: "fire",
      maxHp: 80,
      speed: 112,
      halfWidth: 18,
      halfHeight: 24,
      contactDamage: 16,
      color: "#facc15",
      bodyDark: "#252009",
      coreColor: "#fef9c3",
      hover: false,
    },
  };

  let nextEnemyId = 1;

  /** Individual elemental enemy with patrol movement, weakness damage logic, and HUD indicators. */
  class Enemy {
    constructor(typeId, x, surfaceY, patrolMinX, patrolMaxX) {
      const def = ENEMY_TYPES[typeId];
      this.id = nextEnemyId++;
      this.def = def;
      this.typeId = typeId;
      this.name = def.name;
      this.elementId = def.elementId;
      this.weaknessId = def.weaknessId;

      this.halfWidth = def.halfWidth;
      this.halfHeight = def.halfHeight;
      this.surfaceY = surfaceY;
      this.x = x;
      this.y = surfaceY - this.halfHeight;
      this.patrolMinX = patrolMinX + this.halfWidth;
      this.patrolMaxX = patrolMaxX - this.halfWidth;

      this.facing = x < ElementSwitch.CONFIG.canvasWidth / 2 ? 1 : -1;
      this.speed = def.speed;
      this.contactDamage = def.contactDamage;
      this.maxHp = def.maxHp;
      this.hp = def.maxHp;
      this.displayHp = def.maxHp;
      this.alive = true;

      this.animTime = Math.random() * 6;
      this.hitFlash = 0;
      this.shieldFlash = 0;
      this.slowTimer = 0;
      this.requireWeakness = false;
      this.aiEnabled = false;
      this.aiState = "patrol";
      this.aiCooldown = 1.2 + Math.random() * 1.4;
      this.telegraphTimer = 0;
      this.attackTimer = 0;
      this.attackVx = 0;
      this.knockbackVx = 0;
      this.lastHitAttackId = -1;
    }

    /**
     * Apply elemental damage based on weakness/resistance rules.
     * In Level 2+ (`requireWeakness`), wrong elements are blocked by the enemy's elemental shield.
     */
    takeDamage(baseDamage, attackerElementId, knockbackDir) {
      if (!this.alive) return null;

      if (this.requireWeakness && attackerElementId !== this.weaknessId) {
        this.shieldFlash = 1.0;
        this.knockbackVx = knockbackDir * 55;
        return {
          damage: 0,
          effectiveness: "blocked",
          defeated: false,
          requiredElementId: this.weaknessId,
        };
      }

      const combat = ElementSwitch.CONFIG.combat;
      let multiplier = 1;
      let effectiveness = "normal";
      if (attackerElementId === this.weaknessId) {
        multiplier = combat.weaknessMultiplier;
        effectiveness = "weak";
      } else if (attackerElementId === this.elementId) {
        multiplier = combat.resistMultiplier;
        effectiveness = "resist";
      }

      if (attackerElementId === "ice") {
        this.slowTimer = 1.8;
      }

      const damage = Math.round(baseDamage * multiplier);
      this.hp = Math.max(0, this.hp - damage);
      this.hitFlash = 1.0;
      this.knockbackVx = knockbackDir * (effectiveness === "weak" ? 190 : 120);

      if (this.hp <= 0) {
        this.alive = false;
      }

      return { damage, effectiveness, defeated: !this.alive };
    }

    update(dt, player = null, onEnemyAttack = null, wave = 1) {
      if (!this.alive) return;
      this.animTime += dt;
      this.displayHp += (this.hp - this.displayHp) * Math.min(1, dt * 8);

      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 5);
      }
      if (this.shieldFlash > 0) {
        this.shieldFlash = Math.max(0, this.shieldFlash - dt * 4);
      }
      if (this.slowTimer > 0) {
        this.slowTimer = Math.max(0, this.slowTimer - dt);
      }
      if (this.aiCooldown > 0) {
        this.aiCooldown = Math.max(0, this.aiCooldown - dt);
      }

      const activeSpeed = this.slowTimer > 0 ? this.speed * 0.45 : this.speed;
      const baseCooldown = Math.max(1.65, 2.6 - (wave - 2) * 0.18);

      // Knockback overrides AI temporarily
      if (Math.abs(this.knockbackVx) > 4) {
        this.x += this.knockbackVx * dt;
        this.knockbackVx *= Math.pow(0.03, dt);
        this.aiState = "patrol";
        this.telegraphTimer = 0;
        this.attackTimer = 0;
      } else if (this.aiEnabled && player && player.alive) {
        this.knockbackVx = 0;
        const dx = player.x - this.x;
        const dy = Math.abs(player.y - this.y);
        const dist = Math.abs(dx);

        if (this.aiState === "telegraph") {
          this.facing = dx >= 0 ? 1 : -1;
          this.telegraphTimer -= dt;
          if (this.telegraphTimer <= 0) {
            if (this.typeId === "ice") {
              if (typeof onEnemyAttack === "function") {
                onEnemyAttack({ type: "frostBolt", enemy: this });
              }
              this.aiState = "patrol";
              this.aiCooldown = baseCooldown;
            } else {
              this.aiState = "attack";
              this.attackTimer = this.typeId === "lightning" ? 0.28 : 0.34;
              const dashSpeed = this.typeId === "lightning" ? 360 : 265;
              this.attackVx = this.facing * (this.slowTimer > 0 ? dashSpeed * 0.6 : dashSpeed);
            }
          }
        } else if (this.aiState === "attack") {
          this.x += this.attackVx * dt;
          this.attackTimer -= dt;
          if (this.attackTimer <= 0) {
            this.aiState = "patrol";
            this.attackVx = 0;
            this.aiCooldown = baseCooldown;
          }
        } else {
          // Patrol + player-aware pursuit
          if (this.typeId !== "ice" && dy < 110 && dist < 245 && dist > 20) {
            this.facing = dx >= 0 ? 1 : -1;
          }
          this.x += this.facing * activeSpeed * dt;

          const canRange = this.typeId === "ice" && dist < 390;
          const canRush = this.typeId !== "ice" && dy < 95 && dist < 195 && dist > 36;
          if (this.aiCooldown <= 0 && (canRange || canRush)) {
            this.aiState = "telegraph";
            this.telegraphTimer = this.typeId === "lightning" ? 0.36 : 0.45;
          }
        }
      } else {
        this.knockbackVx = 0;
        this.x += this.facing * activeSpeed * dt;
      }

      if (this.x <= this.patrolMinX) {
        this.x = this.patrolMinX;
        this.facing = 1;
        if (this.aiState === "attack") this.aiState = "patrol";
      } else if (this.x >= this.patrolMaxX) {
        this.x = this.patrolMaxX;
        this.facing = -1;
        if (this.aiState === "attack") this.aiState = "patrol";
      }

      const hoverOffset = this.def.hover ? Math.sin(this.animTime * 3.5) * 6 - 6 : 0;
      this.y = this.surfaceY - this.halfHeight + hoverOffset;
    }

    render(ctx, assets, activePlayerElementId, elementMap) {
      if (!this.alive) return;
      const def = this.def;
      const pulse = Math.sin(this.animTime * 4);

      // Ground shadow
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.ellipse(this.x, this.surfaceY + 3, this.halfWidth * 0.9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Enemy body
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(this.facing, 1);

      ctx.shadowColor = this.hitFlash > 0.2 ? "#ffffff" : def.color;
      ctx.shadowBlur = this.hitFlash > 0.2 ? 22 : 14;

      if (this.typeId === "fire") {
        this._drawEmberBrute(ctx, def, pulse);
      } else if (this.typeId === "ice") {
        this._drawFrostWraith(ctx, def, pulse);
      } else {
        this._drawStormStalker(ctx, def, pulse);
      }

      if (this.hitFlash > 0.1) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(this.hitFlash * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, this.halfWidth, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Chilled frost shimmer ring when slowed by Ice
      if (this.slowTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "#7dd3fc";
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(this.x, this.surfaceY + 1, this.halfWidth + 4, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Elemental Barrier Ring in Level 2+ when player has not switched to the weakness element
      if (this.requireWeakness && activePlayerElementId !== this.weaknessId) {
        const weakElem = elementMap.get(this.weaknessId);
        const shieldColor = weakElem ? weakElem.color : "#94a3b8";
        ctx.save();
        ctx.strokeStyle = shieldColor;
        ctx.globalAlpha = this.shieldFlash > 0 ? 0.95 : 0.45;
        ctx.lineWidth = this.shieldFlash > 0 ? 3.2 : 1.8;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(this.x, this.y, Math.max(this.halfWidth, this.halfHeight) + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Attack telegraph charge ring + alert symbol
      if (this.aiState === "telegraph") {
        ctx.save();
        ctx.strokeStyle = def.coreColor;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 18 + this.telegraphTimer * 32, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#fde047";
        ctx.font = "800 15px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", this.x, this.y - this.halfHeight - 44);
        ctx.restore();
      }

      // Health & Weakness indicators above enemy
      this._renderIndicators(ctx, assets, activePlayerElementId, elementMap);
    }

    _drawEmberBrute(ctx, def, pulse) {
      const bob = Math.abs(pulse) * 2;
      // Heavy armored magma torso
      ctx.fillStyle = def.bodyDark;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18, 22);
      ctx.lineTo(-22, -6 - bob);
      ctx.lineTo(-10, -24 - bob);
      ctx.lineTo(10, -24 - bob);
      ctx.lineTo(22, -6 - bob);
      ctx.lineTo(18, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Horns
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(-14, -20 - bob);
      ctx.lineTo(-22, -32 - bob);
      ctx.lineTo(-6, -24 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, -20 - bob);
      ctx.lineTo(22, -32 - bob);
      ctx.lineTo(6, -24 - bob);
      ctx.closePath();
      ctx.fill();

      // Glowing molten core & eye
      ctx.fillStyle = def.coreColor;
      ctx.beginPath();
      ctx.arc(0, 2 - bob, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(4, -14 - bob, 8, 4);
    }

    _drawFrostWraith(ctx, def, pulse) {
      // Crystalline hovering shroud
      ctx.fillStyle = def.bodyDark;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(18, -6);
      ctx.lineTo(13, 22);
      ctx.lineTo(4, 14 + pulse * 2);
      ctx.lineTo(0, 24);
      ctx.lineTo(-6, 14 - pulse * 2);
      ctx.lineTo(-14, 22);
      ctx.lineTo(-18, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ice crystal crown + eye
      ctx.fillStyle = def.coreColor;
      ctx.beginPath();
      ctx.moveTo(-5, -24);
      ctx.lineTo(0, -35);
      ctx.lineTo(5, -24);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(5, -7, 4.5, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawStormStalker(ctx, def, pulse) {
      const lean = 2 + pulse * 1.5;
      // Agile jagged volt body
      ctx.fillStyle = def.bodyDark;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-16, 20);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-2, -24);
      ctx.lineTo(16 + lean, -10);
      ctx.lineTo(10, 8);
      ctx.lineTo(16, 22);
      ctx.lineTo(2, 14);
      ctx.lineTo(-8, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin lightning fins + visor
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(-6, -20);
      ctx.lineTo(-16, -34);
      ctx.lineTo(2, -22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = def.coreColor;
      ctx.beginPath();
      ctx.arc(6, -9, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    _renderIndicators(ctx, assets, activePlayerElementId, elementMap) {
      const weakElem = elementMap.get(this.weaknessId);
      const isPlayerCountering = activePlayerElementId === this.weaknessId;

      const barW = 72;
      const barH = 8;
      const barX = this.x - barW / 2;
      const barY = this.y - this.halfHeight - 20;

      ctx.save();

      // Weakness badge directly above HP bar
      if (weakElem) {
        const badgeW = 78;
        const badgeH = 18;
        const badgeX = this.x - badgeW / 2;
        const badgeY = barY - badgeH - 5;

        ctx.fillStyle = isPlayerCountering ? "rgba(15, 23, 42, 0.94)" : "rgba(8, 12, 24, 0.84)";
        ctx.strokeStyle = isPlayerCountering ? weakElem.color : "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = isPlayerCountering ? 1.8 : 1;
        if (isPlayerCountering) {
          ctx.shadowColor = weakElem.color;
          ctx.shadowBlur = 10;
        }
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        const weakIcon = assets.getImage(weakElem.id);
        if (weakIcon) {
          ctx.drawImage(weakIcon, badgeX + 4, badgeY + 2, 14, 14);
        }

        ctx.fillStyle = isPlayerCountering ? weakElem.color : "#e2e8f0";
        ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText(`WEAK [${weakElem.key}]`, badgeX + 21, badgeY + 12.5);
      }

      // Enemy Name & HP bar
      ctx.fillStyle = "rgba(8, 12, 24, 0.88)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 4);
      ctx.fill();
      ctx.stroke();

      const hpRatio = Math.max(0, this.hp / this.maxHp);
      const trailRatio = Math.max(hpRatio, this.displayHp / this.maxHp);
      if (trailRatio > hpRatio) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.beginPath();
        ctx.roundRect(barX + 1, barY + 1, Math.max(4, (barW - 2) * trailRatio), barH - 2, 3);
        ctx.fill();
      }
      if (hpRatio > 0) {
        const hpColor = hpRatio > 0.5 ? "#22c55e" : hpRatio > 0.25 ? "#f59e0b" : "#ef4444";
        ctx.fillStyle = hpColor;
        ctx.beginPath();
        ctx.roundRect(barX + 1, barY + 1, Math.max(4, (barW - 2) * hpRatio), barH - 2, 3);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
      ctx.font = "600 9.5px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${this.name} (${this.hp})`, this.x, barY + barH + 10);
      ctx.textAlign = "left";

      ctx.restore();
    }
  }

  const BEST_SCORE_KEY = "elementswitch_best_score";
  const LEVEL2_UNLOCK_KEY = "elementswitch_level2_unlocked";
  const LEVEL3_UNLOCK_KEY = "elementswitch_level3_unlocked";

  /** Manages wave spawning, challenge countdowns, scoring, combat hits, and defeat bursts. */
  class EnemyManager {
    constructor(platforms = []) {
      this.platforms = platforms;
      this.elementMap = ELEMENT_BY_ID();
      this.enemies = [];
      this.enemyProjectiles = [];
      this.impactRings = [];
      this.popups = [];
      this.particles = [];
      this.wave = 1;
      this.defeatedCount = 0;
      this.score = 0;
      this.bestScore = this._loadBestScore();
      this.level2Unlocked = this._loadLevel2Unlocked();
      this.level3Unlocked = this._loadLevel3Unlocked();
      this.boss = null;
      this.respawnTimer = 0;
      this.waveCleared = false;
      this.victoryLevel = 0;
      this.timedOut = false;
      this.challengeTimeLeft = this.getChallengeDuration(1);
      this.levelBannerText = "";
      this.levelBannerTimer = 0;
      this.usedElements = new Set(["fire"]);

      this.spawnWave();
    }

    get isTrainingLevel() {
      return this.wave === 1;
    }

    get isBossLevel() {
      return this.wave === 3;
    }

    get level1Victory() {
      return this.victoryLevel === 1;
    }

    get bossVictory() {
      return this.victoryLevel === 3;
    }

    /** Record that the player has tried a given element during training. */
    markElementUsed(elementId) {
      if (elementId) {
        this.usedElements.add(elementId);
      }
    }

    /** Build a beginner-friendly training guide prompt for Level 1. */
    getTrainingPrompt(activeElementId) {
      const nextTarget = this.enemies.find((e) => e.alive);
      if (!nextTarget) {
        return "Great job! Advancing to Challenge Level 2...";
      }
      const weakElem = this.elementMap.get(nextTarget.weaknessId);
      if (!weakElem) return "Use [1]-[3] to switch elements and [J]/[K] to attack!";

      if (activeElementId === weakElem.id) {
        return `${weakElem.name} ready! Hit ${nextTarget.name} with [J] Slash or [K] Shot!`;
      }
      return `Press [${weakElem.key}] ${weakElem.name.toUpperCase()} to counter ${nextTarget.name}!`;
    }

    _loadBestScore() {
      try {
        const val = Number(window.localStorage.getItem(BEST_SCORE_KEY));
        return Number.isFinite(val) && val > 0 ? val : 0;
      } catch (_) {
        return 0;
      }
    }

    _saveBestScore() {
      try {
        window.localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch (_) {
        // Ignore storage restrictions
      }
    }

    _loadLevel2Unlocked() {
      try {
        return window.localStorage.getItem(LEVEL2_UNLOCK_KEY) === "1";
      } catch (_) {
        return false;
      }
    }

    _saveLevel2Unlocked() {
      try {
        window.localStorage.setItem(LEVEL2_UNLOCK_KEY, "1");
      } catch (_) {
        // Ignore storage restrictions
      }
    }

    _loadLevel3Unlocked() {
      try {
        return window.localStorage.getItem(LEVEL3_UNLOCK_KEY) === "1";
      } catch (_) {
        return false;
      }
    }

    _saveLevel3Unlocked() {
      try {
        window.localStorage.setItem(LEVEL3_UNLOCK_KEY, "1");
      } catch (_) {
        // Ignore storage restrictions
      }
    }

    /** Clear saved level unlocks and best score back to fresh state. */
    resetProgress() {
      this.level2Unlocked = false;
      this.level3Unlocked = false;
      this.bestScore = 0;
      try {
        window.localStorage.removeItem(LEVEL2_UNLOCK_KEY);
        window.localStorage.removeItem(LEVEL3_UNLOCK_KEY);
        window.localStorage.removeItem(BEST_SCORE_KEY);
      } catch (_) {
        // Ignore storage restrictions
      }
      this.startLevel(1, false);
    }

    /** Add points to score and update bestScore if exceeded. */
    addScore(points) {
      if (points <= 0) return;
      this.score += points;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this._saveBestScore();
      }
    }

    /** Compute challenge level countdown duration (seconds). */
    getChallengeDuration(level) {
      const ch = ElementSwitch.CONFIG.challenge;
      if (level === 1) return ch.trainingDurationSeconds;
      if (level === 3) return ch.bossDurationSeconds;
      return Math.max(ch.minTimeSeconds, ch.baseTimeSeconds - (level - 2) * ch.timeStepPerLevel);
    }

    /** Spawn Level 1 training enemies, Level 2+ challenge waves, or Level 3 Boss. */
    spawnWave() {
      const floorY = ElementSwitch.CONFIG.floorY;
      const centerPlat = this.platforms[1] || { x: 382, y: 292, width: 196 };

      if (this.isBossLevel && ElementSwitch.Boss) {
        this.boss = new ElementSwitch.Boss(ElementSwitch.CONFIG.canvasWidth * 0.72, floorY);
        this.enemies = [this.boss];
        this.level3Unlocked = true;
        this._saveLevel3Unlocked();
        return;
      }

      this.boss = null;
      this.enemies = [
        new Enemy("fire", 170, floorY, 45, 360),
        new Enemy("ice", centerPlat.x + centerPlat.width / 2, centerPlat.y, centerPlat.x, centerPlat.x + centerPlat.width),
        new Enemy("lightning", 785, floorY, 595, 915),
      ];

      if (this.isTrainingLevel) {
        const trainingHp = { fire: 60, ice: 50, lightning: 50 };
        for (const enemy of this.enemies) {
          enemy.maxHp = trainingHp[enemy.typeId] || 50;
          enemy.hp = enemy.maxHp;
          enemy.displayHp = enemy.maxHp;
          enemy.speed = Math.round(enemy.speed * 0.42);
          enemy.contactDamage = 5;
          enemy.requireWeakness = false;
          enemy.aiEnabled = false;
        }
      } else {
        const scale = 1 + (this.wave - 2) * 0.14;
        const speedMult = Math.min(1.85, 1.45 + (this.wave - 2) * 0.12);
        for (const enemy of this.enemies) {
          enemy.maxHp = Math.round(enemy.maxHp * scale);
          enemy.hp = enemy.maxHp;
          enemy.displayHp = enemy.maxHp;
          enemy.speed = Math.round(enemy.speed * speedMult);
          enemy.requireWeakness = true;
          enemy.aiEnabled = true;
        }
      }
    }

    _spawnDefeatBurst(enemy) {
      for (let i = 0; i < 18; i += 1) {
        const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
        const speed = 80 + Math.random() * 150;
        this.particles.push({
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 3 + Math.random() * 3.5,
          color: enemy.def.color,
        });
      }
    }

    _addDamagePopup(enemy, result, attackerColor) {
      let label = `-${result.damage}`;
      let color = "#f8fafc";
      if (result.effectiveness === "blocked") {
        const req = this.elementMap.get(result.requiredElementId);
        label = req ? `USE [${req.key}] ${req.name.toUpperCase()}!` : "SHIELDED!";
        color = req ? req.color : "#f8fafc";
      } else if (result.effectiveness === "weak") {
        label = `WEAK! -${result.damage}`;
        color = attackerColor;
      } else if (result.effectiveness === "resist") {
        label = `RESIST -${result.damage}`;
        color = "#94a3b8";
      }

      this.popups.push({
        x: enemy.x,
        y: enemy.y - enemy.halfHeight - 36,
        vy: -48,
        life: 0.75,
        maxLife: 0.75,
        label,
        color,
        scale: result.effectiveness === "weak" ? 1.15 : 1.0,
      });
    }

    /** Reset challenge wave, timer, and score for a fresh run. */
    reset() {
      this.startLevel(1, false);
    }

    /** Start a specific level, optionally preserving current score/KO tally. */
    startLevel(levelNumber, preserveScore = false) {
      this.wave = levelNumber;
      if (!preserveScore) {
        this.defeatedCount = 0;
        this.score = 0;
      }
      this.respawnTimer = 0;
      this.waveCleared = false;
      this.victoryLevel = 0;
      this.timedOut = false;
      this.challengeTimeLeft = this.getChallengeDuration(levelNumber);
      if (levelNumber === 3) {
        this.levelBannerText = "LEVEL 3 BOSS: ELEMENTAL ARCHON!";
        this.levelBannerTimer = 2.4;
      } else if (levelNumber >= 2) {
        this.levelBannerText = `LEVEL ${levelNumber}: SWITCH TO WEAKNESS TO DEFEAT!`;
        this.levelBannerTimer = 2.4;
      } else {
        this.levelBannerText = "";
        this.levelBannerTimer = 0;
      }
      if (levelNumber === 1) {
        this.usedElements = new Set(["fire"]);
      }
      this.popups = [];
      this.particles = [];
      this.enemyProjectiles = [];
      this.impactRings = [];
      this.spawnWave();
    }

    _spawnHitVfx(target, color, isWeak) {
      const count = isWeak ? 12 : 6;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = (isWeak ? 110 : 65) + Math.random() * 110;
        this.particles.push({
          x: target.x,
          y: target.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.32,
          maxLife: 0.32,
          size: isWeak ? 4 : 2.6,
          color,
        });
      }
      this.impactRings.push({
        x: target.x,
        y: target.y,
        radius: 10,
        maxRadius: isWeak ? 54 : 34,
        life: 0.24,
        maxLife: 0.24,
        color,
      });
    }

    _applyHit(enemy, baseDamage, elementId, knockbackDir, onCombatEvent) {
      const ch = ElementSwitch.CONFIG.challenge;
      const attackerElem = this.elementMap.get(elementId);
      const result = enemy.takeDamage(baseDamage, elementId, knockbackDir);
      if (!result) return;

      if (result.effectiveness === "weak") {
        this.addScore(ch.weakHitBonus);
      }

      const vfxColor = result.effectiveness === "blocked"
        ? "#94a3b8"
        : attackerElem
        ? attackerElem.color
        : "#ffffff";
      this._spawnHitVfx(enemy, vfxColor, result.effectiveness === "weak");

      this._addDamagePopup(enemy, result, attackerElem ? attackerElem.color : "#ffffff");
      if (typeof onCombatEvent === "function") {
        onCombatEvent(result);
      }
      if (result.defeated) {
        this.defeatedCount += 1;
        this.addScore(enemy.isBoss ? ch.bossDefeatScore : ch.enemyDefeatScore);
        this._spawnDefeatBurst(enemy);
      }
    }

    _handleBossEvent(evt, player, onCombatEvent) {
      const boss = evt.boss;
      const color = boss.currentPhase.color;

      if (evt.type === "bossShift") {
        this.levelBannerText = `BOSS SHIFTED: ${evt.phase.title}!`;
        this.levelBannerTimer = 1.4;
        this._spawnHitVfx(boss, color, true);
        if (typeof onCombatEvent === "function") {
          onCombatEvent({ bossAttack: "bossShift" });
        }
      } else if (evt.type === "charge") {
        this._spawnHitVfx(boss, color, true);
        if (typeof onCombatEvent === "function") {
          onCombatEvent({ bossAttack: "charge" });
        }
      } else if (evt.type === "barrage" && player) {
        this._spawnHitVfx(boss, color, false);
        if (typeof onCombatEvent === "function") {
          onCombatEvent({ bossAttack: "barrage" });
        }
        const baseAngle = Math.atan2(player.y - boss.y, player.x - boss.x);
        for (const offset of [-0.28, -0.09, 0.09, 0.28]) {
          const ang = baseAngle + offset;
          this.enemyProjectiles.push({
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 280,
            vy: Math.sin(ang) * 280,
            radius: 8,
            damage: 13,
            color,
            alive: true,
          });
        }
      } else if (evt.type === "skyDrop") {
        if (typeof onCombatEvent === "function") {
          onCombatEvent({ bossAttack: "skyDrop" });
        }
        this.enemyProjectiles.push({
          x: evt.x,
          y: 12,
          vx: 0,
          vy: 335,
          radius: 9,
          damage: 14,
          color,
          alive: true,
        });
      } else if (evt.type === "nova") {
        this._spawnHitVfx(boss, color, true);
        if (typeof onCombatEvent === "function") {
          onCombatEvent({ bossAttack: "nova" });
        }
        for (let i = 0; i < 6; i += 1) {
          const ang = (Math.PI * 2 * i) / 6;
          this.enemyProjectiles.push({
            x: boss.x,
            y: boss.y,
            vx: Math.cos(ang) * 240,
            vy: Math.sin(ang) * 240,
            radius: 8,
            damage: 12,
            color,
            alive: true,
          });
        }
      }
    }

    _spawnFrostBolt(enemy, player) {
      if (!player) return;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const speed = Math.min(340, 275 + (this.wave - 2) * 18);
      this.enemyProjectiles.push({
        x: enemy.x + enemy.facing * 18,
        y: enemy.y - 2,
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed,
        radius: 7,
        damage: 12,
        color: "#38bdf8",
        alive: true,
      });
    }

    update(dt, attackHitbox, projectileManager = null, player = null, onCombatEvent = null, collision = null, obstacles = []) {
      const col = collision || new ElementSwitch.CollisionSystem();
      const ch = ElementSwitch.CONFIG.challenge;

      if (this.levelBannerTimer > 0) {
        this.levelBannerTimer = Math.max(0, this.levelBannerTimer - dt);
      }

      if (player && player.alive && !this.timedOut) {
        // 1. Validate & resolve forward melee slash hits
        col.resolveMeleeHits(player, attackHitbox, this.enemies, (enemy, dmg, elemId, dir) => {
          this._applyHit(enemy, dmg, elemId, dir, onCombatEvent);
        });

        // 2. Resolve Fire, Ice & Lightning projectile hits, platform impacts & arena bounds
        col.resolveProjectileCollisions(
          projectileManager,
          this.enemies,
          this.platforms,
          (enemy, dmg, elemId, dir) => {
            this._applyHit(enemy, dmg, elemId, dir, onCombatEvent);
          }
        );
      }

      // 3. Update living enemies & Boss AI, clamp to arena boundaries
      let aliveCount = 0;
      for (const enemy of this.enemies) {
        if (enemy.alive) {
          aliveCount += 1;
          if (!this.timedOut) {
            if (enemy.isBoss) {
              enemy.update(dt, player, (evt) => this._handleBossEvent(evt, player, onCombatEvent));
            } else {
              enemy.update(
                dt,
                player,
                (evt) => {
                  if (evt.type === "frostBolt") {
                    this._spawnFrostBolt(evt.enemy, player);
                  }
                },
                this.wave
              );
            }
            col.clampToArena(enemy);
          }
        }
      }

      // 3b. Update & resolve enemy projectiles against obstacles, platforms, and player
      for (let i = this.enemyProjectiles.length - 1; i >= 0; i -= 1) {
        const ep = this.enemyProjectiles[i];
        ep.x += ep.vx * dt;
        ep.y += ep.vy * dt;
        if (!ep.alive) {
          this.enemyProjectiles.splice(i, 1);
        }
      }

      if (!this.timedOut) {
        col.resolveEnemyProjectiles(
          this.enemyProjectiles,
          player,
          this.platforms,
          obstacles,
          (ep, knockDir) => {
            if (player.takeDamage(ep.damage, knockDir)) {
              this.popups.push({
                x: player.x,
                y: player.y - player.halfHeight - 16,
                vy: -52,
                life: 0.75,
                maxLife: 0.75,
                label: `-${ep.damage}`,
                color: "#38bdf8",
                scale: 1.15,
              });
              if (typeof onCombatEvent === "function") {
                onCombatEvent({ playerDamaged: true });
              }
            }
          }
        );
      }

      for (let i = this.enemyProjectiles.length - 1; i >= 0; i -= 1) {
        if (!this.enemyProjectiles[i].alive) {
          this.enemyProjectiles.splice(i, 1);
        }
      }

      // 4. Prevent enemies from overlapping one another
      col.resolveEnemySeparation(this.enemies);

      // 5. Resolve player-vs-enemy contact, anti-overlap separation & damage
      if (!this.timedOut) {
        col.resolvePlayerEnemyCollisions(player, this.enemies, (enemy, knockDir) => {
          if (player.takeDamage(enemy.contactDamage, knockDir)) {
            this.popups.push({
              x: player.x,
              y: player.y - player.halfHeight - 16,
              vy: -52,
              life: 0.75,
              maxLife: 0.75,
              label: `-${enemy.contactDamage}`,
              color: "#ef4444",
              scale: 1.15,
            });
            if (typeof onCombatEvent === "function") {
              onCombatEvent({ playerDamaged: true });
            }
          }
        });
      }

      // 6. Challenge countdown & unified Win/Loss progression across Levels 1, 2, and 3
      const paused = this.timedOut || this.victoryLevel > 0;
      if (aliveCount > 0 && player && player.alive && !paused) {
        this.challengeTimeLeft = Math.max(0, this.challengeTimeLeft - dt);
        if (this.challengeTimeLeft <= 0) {
          this.timedOut = true;
        }
      } else if (aliveCount === 0 && player && player.alive && !paused) {
        if (!this.waveCleared) {
          this.waveCleared = true;
          const timeBonus = Math.ceil(this.challengeTimeLeft) * ch.timeBonusPerSecond + ch.levelClearBonus;
          this.addScore(timeBonus);
          this.victoryLevel = this.wave;

          if (this.wave === 1) {
            this.level2Unlocked = true;
            this._saveLevel2Unlocked();
          } else if (this.wave === 2) {
            this.level3Unlocked = true;
            this._saveLevel3Unlocked();
          } else if (this.wave === 3) {
            this.level3Unlocked = true;
            this._saveLevel3Unlocked();
          }
        }
      }

      for (let i = this.popups.length - 1; i >= 0; i -= 1) {
        const p = this.popups[i];
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.popups.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.impactRings.length - 1; i >= 0; i -= 1) {
        const r = this.impactRings[i];
        r.life -= dt;
        if (r.life <= 0) this.impactRings.splice(i, 1);
      }
    }

    render(ctx, assets, activePlayerElementId) {
      for (const enemy of this.enemies) {
        enemy.render(ctx, assets, activePlayerElementId, this.elementMap);
      }

      for (const r of this.impactRings) {
        const progress = 1 - r.life / r.maxLife;
        const radius = r.radius + (r.maxRadius - r.radius) * progress;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, 1 - progress) * 0.85;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const ep of this.enemyProjectiles) {
        if (!ep.alive) continue;
        ctx.save();
        ctx.shadowColor = ep.color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = ep.color;
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, ep.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, ep.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const pt of this.particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const pop of this.popups) {
        const alpha = Math.max(0, pop.life / pop.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pop.color;
        ctx.font = `700 ${Math.round(13 * pop.scale)}px 'Segoe UI', system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
        ctx.shadowBlur = 6;
        ctx.fillText(pop.label, pop.x, pop.y);
        ctx.restore();
      }
    }
  }

  ElementSwitch.Enemy = Enemy;
  ElementSwitch.EnemyManager = EnemyManager;
})(window);
