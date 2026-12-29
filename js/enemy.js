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
      this.slowTimer = 0;
      this.knockbackVx = 0;
      this.lastHitAttackId = -1;
    }

    /**
     * Apply elemental damage based on weakness/resistance rules.
     * Weakness = 2x, Same Element = 0.5x, Neutral = 1x.
     */
    takeDamage(baseDamage, attackerElementId, knockbackDir) {
      if (!this.alive) return null;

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

    update(dt) {
      if (!this.alive) return;
      this.animTime += dt;
      this.displayHp += (this.hp - this.displayHp) * Math.min(1, dt * 8);

      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 5);
      }
      if (this.slowTimer > 0) {
        this.slowTimer = Math.max(0, this.slowTimer - dt);
      }

      const activeSpeed = this.slowTimer > 0 ? this.speed * 0.45 : this.speed;

      // Patrol + knockback decay
      if (Math.abs(this.knockbackVx) > 4) {
        this.x += this.knockbackVx * dt;
        this.knockbackVx *= Math.pow(0.03, dt);
      } else {
        this.knockbackVx = 0;
        this.x += this.facing * activeSpeed * dt;
      }

      if (this.x <= this.patrolMinX) {
        this.x = this.patrolMinX;
        this.facing = 1;
      } else if (this.x >= this.patrolMaxX) {
        this.x = this.patrolMaxX;
        this.facing = -1;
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

  /** Manages wave spawning, combat hit resolution, damage popups, and defeat bursts. */
  class EnemyManager {
    constructor(platforms = []) {
      this.platforms = platforms;
      this.elementMap = ELEMENT_BY_ID();
      this.enemies = [];
      this.popups = [];
      this.particles = [];
      this.wave = 1;
      this.defeatedCount = 0;
      this.respawnTimer = 0;

      this.spawnWave();
    }

    /** Spawn all 3 elemental enemy types across the battleground. */
    spawnWave() {
      const floorY = ElementSwitch.CONFIG.floorY;
      const centerPlat = this.platforms[1] || { x: 382, y: 292, width: 196 };

      this.enemies = [
        new Enemy("fire", 170, floorY, 45, 360),
        new Enemy("ice", centerPlat.x + centerPlat.width / 2, centerPlat.y, centerPlat.x, centerPlat.x + centerPlat.width),
        new Enemy("lightning", 785, floorY, 595, 915),
      ];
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
      if (result.effectiveness === "weak") {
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

    /** Reset wave progress and respawn wave 1. */
    reset() {
      this.wave = 1;
      this.defeatedCount = 0;
      this.respawnTimer = 0;
      this.popups = [];
      this.particles = [];
      this.spawnWave();
    }

    _applyHit(enemy, baseDamage, elementId, knockbackDir, onCombatEvent) {
      const attackerElem = this.elementMap.get(elementId);
      const result = enemy.takeDamage(baseDamage, elementId, knockbackDir);
      if (!result) return;

      this._addDamagePopup(enemy, result, attackerElem ? attackerElem.color : "#ffffff");
      if (typeof onCombatEvent === "function") {
        onCombatEvent(result);
      }
      if (result.defeated) {
        this.defeatedCount += 1;
        this._spawnDefeatBurst(enemy);
      }
    }

    update(dt, attackHitbox, projectileManager = null, player = null, onCombatEvent = null) {
      // 1. Resolve melee slash hitbox against living enemies
      if (attackHitbox && attackHitbox.active) {
        for (const enemy of this.enemies) {
          if (!enemy.alive || enemy.lastHitAttackId === attackHitbox.attackId) continue;

          const overlapX =
            Math.abs(enemy.x - attackHitbox.x) <= enemy.halfWidth + attackHitbox.width / 2;
          const overlapY =
            Math.abs(enemy.y - attackHitbox.y) <= enemy.halfHeight + attackHitbox.height / 2;

          if (overlapX && overlapY) {
            enemy.lastHitAttackId = attackHitbox.attackId;
            this._applyHit(enemy, 25, attackHitbox.elementId, attackHitbox.facing, onCombatEvent);
          }
        }
      }

      // 2. Resolve Fire, Ice & Lightning projectile hits against living enemies
      if (projectileManager) {
        for (const proj of projectileManager.projectiles) {
          if (!proj.alive) continue;

          for (const enemy of this.enemies) {
            if (!enemy.alive || proj.hitEnemyIds.has(enemy.id)) continue;

            const hitX = Math.abs(enemy.x - proj.x) <= enemy.halfWidth + proj.radius;
            const hitY = Math.abs(enemy.y - proj.y) <= enemy.halfHeight + proj.radius;
            if (!hitX || !hitY) continue;

            proj.hitEnemyIds.add(enemy.id);
            this._applyHit(enemy, proj.damage, proj.elementId, proj.facing, onCombatEvent);
            projectileManager.spawnImpactBurst(proj.x, proj.y, proj.color, 10);

            // Fireball splash damages nearby enemies
            if (proj.splashRadius > 0) {
              for (const other of this.enemies) {
                if (!other.alive || other.id === enemy.id) continue;
                const dist = Math.hypot(other.x - proj.x, other.y - proj.y);
                if (dist <= proj.splashRadius + other.halfWidth) {
                  this._applyHit(other, Math.round(proj.damage * 0.6), proj.elementId, proj.facing, onCombatEvent);
                }
              }
            }

            if (!proj.pierce) {
              proj.alive = false;
              break;
            }
          }
        }
      }

      let aliveCount = 0;
      for (const enemy of this.enemies) {
        if (enemy.alive) {
          aliveCount += 1;
          enemy.update(dt);

          // 3. Enemy contact damage against player
          if (player && player.alive && player.invulnTimer <= 0) {
            const touchX = Math.abs(player.x - enemy.x) <= player.halfWidth + enemy.halfWidth - 4;
            const touchY = Math.abs(player.y - enemy.y) <= player.halfHeight + enemy.halfHeight - 6;
            if (touchX && touchY) {
              const knockDir = player.x >= enemy.x ? 1 : -1;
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
            }
          }
        }
      }

      if (aliveCount === 0) {
        this.respawnTimer += dt;
        if (this.respawnTimer >= 1.2) {
          this.respawnTimer = 0;
          this.wave += 1;
          if (player && player.alive) {
            player.heal(ElementSwitch.CONFIG.combat.waveClearHeal);
          }
          this.spawnWave();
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
    }

    render(ctx, assets, activePlayerElementId) {
      for (const enemy of this.enemies) {
        enemy.render(ctx, assets, activePlayerElementId, this.elementMap);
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
