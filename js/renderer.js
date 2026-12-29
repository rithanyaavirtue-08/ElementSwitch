(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /**
   * Responsive 2D Canvas sizing and layered fantasy rendering system.
   * Maps a fixed logical world (960x540) onto any container size with DPR scaling.
   */
  class Renderer {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {ElementSwitch.AssetLoader} assets
     * @param {(metrics: object) => void} [onResize]
     */
    constructor(canvas, assets, onResize) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.assets = assets;
      this.onResize = onResize;

      this.logicalWidth = ElementSwitch.CONFIG.canvasWidth;
      this.logicalHeight = ElementSwitch.CONFIG.canvasHeight;
      this.metrics = {
        logicalWidth: this.logicalWidth,
        logicalHeight: this.logicalHeight,
        displayWidth: this.logicalWidth,
        displayHeight: this.logicalHeight,
        backingWidth: this.logicalWidth,
        backingHeight: this.logicalHeight,
        dpr: 1,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
      };

      this.shakeTimer = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;

      this._handleResize = this.resize.bind(this);

      if (typeof ResizeObserver === "function" && canvas.parentElement) {
        this._resizeObserver = new ResizeObserver(this._handleResize);
        this._resizeObserver.observe(canvas.parentElement);
      }
      window.addEventListener("resize", this._handleResize);
      this.resize();
    }

    /** Recompute backing buffer dimensions and logical-to-device transform. */
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const displayWidth = Math.max(1, Math.round(rect.width || this.logicalWidth));
      const displayHeight = Math.max(1, Math.round(rect.height || this.logicalHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, ElementSwitch.CONFIG.maxDevicePixelRatio);

      const backingWidth = Math.max(1, Math.round(displayWidth * dpr));
      const backingHeight = Math.max(1, Math.round(displayHeight * dpr));

      if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
        this.canvas.width = backingWidth;
        this.canvas.height = backingHeight;
      }

      const scale = Math.min(
        backingWidth / this.logicalWidth,
        backingHeight / this.logicalHeight
      );
      const offsetX = (backingWidth - this.logicalWidth * scale) / 2;
      const offsetY = (backingHeight - this.logicalHeight * scale) / 2;

      this.metrics = {
        logicalWidth: this.logicalWidth,
        logicalHeight: this.logicalHeight,
        displayWidth,
        displayHeight,
        backingWidth,
        backingHeight,
        dpr,
        scale,
        offsetX,
        offsetY,
      };

      if (typeof this.onResize === "function") {
        this.onResize(this.metrics);
      }
    }

    /** Trigger a short screen-shake effect on heavy/weakness hits or player damage. */
    triggerShake(intensity = 5, duration = 0.16) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeDuration = Math.max(this.shakeDuration, duration);
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }

    /** Advance transient camera effects. */
    updateEffects(dt) {
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.shakeTimer === 0) {
          this.shakeIntensity = 0;
        }
      }
    }

    /**
     * Render one complete 2D frame across background, arena, entity, and lighting layers.
     * @param {{ player: ElementSwitch.Player, environment: ElementSwitch.Environment, elapsedTime: number, fps: number }} state
     */
    renderFrame(state) {
      const ctx = this.ctx;
      const cfg = ElementSwitch.CONFIG;
      const { player, environment, enemyManager, projectileManager, elapsedTime, fps } = state;

      // Clear physical backing buffer (covers any letterbox margin)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#060911";
      ctx.fillRect(0, 0, this.metrics.backingWidth, this.metrics.backingHeight);

      // Apply logical coordinate transform (960x540 -> physical buffer)
      ctx.setTransform(
        this.metrics.scale,
        0,
        0,
        this.metrics.scale,
        this.metrics.offsetX,
        this.metrics.offsetY
      );

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this.logicalWidth, this.logicalHeight);
      ctx.clip();

      // Apply micro screen shake to world layers
      ctx.save();
      if (this.shakeTimer > 0 && this.shakeDuration > 0) {
        const mag = this.shakeIntensity * (this.shakeTimer / this.shakeDuration);
        ctx.translate((Math.random() - 0.5) * 2 * mag, (Math.random() - 0.5) * 2 * mag);
      }

      environment.renderBackground(ctx, { player, elapsedTime });
      environment.renderArena(ctx, {
        player,
        elapsedTime,
        isTraining: Boolean(enemyManager && enemyManager.isTrainingLevel),
        wave: enemyManager ? enemyManager.wave : 1,
      });
      if (enemyManager) {
        enemyManager.render(ctx, this.assets, player.currentElement.id);
      }
      if (projectileManager) {
        projectileManager.render(ctx);
      }
      player.render(ctx, this.assets, environment.platforms);
      environment.renderForegroundEffects(ctx, { elapsedTime });
      ctx.restore();

      this._renderOverlay(ctx, cfg, player, environment.currentRealm, enemyManager, fps);

      ctx.restore();
    }

    _renderOverlay(ctx, cfg, player, realm, enemyManager, fps) {
      const elem = player.currentElement;
      const elements = cfg.elements;

      ctx.save();

      // In-canvas Selected Element HUD Card (top-left)
      const cardX = 16;
      const cardY = 14;
      const cardW = 248;
      const cardH = 56;
      ctx.fillStyle = "rgba(8, 12, 24, 0.78)";
      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 10);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      const activeIcon = this.assets.getImage(elem.id);
      if (activeIcon) {
        ctx.drawImage(activeIcon, cardX + 10, cardY + 10, 36, 36);
      }

      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`[${elem.key}] ${elem.name.toUpperCase()}`, cardX + 56, cardY + 25);

      ctx.fillStyle = elem.color;
      ctx.font = "600 11.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`${elem.attackLabel}  •  ${player.state.toUpperCase()}`, cardX + 56, cardY + 43);

      // Compact 1-2-3 element slot indicators next to the HUD card
      let slotX = cardX + cardW + 10;
      const slotW = 46;
      const slotH = 56;
      elements.forEach((item, idx) => {
        const isActive = idx === player.elementIndex;
        ctx.fillStyle = isActive ? "rgba(15, 23, 42, 0.9)" : "rgba(8, 12, 24, 0.62)";
        ctx.strokeStyle = isActive ? item.color : "rgba(148, 163, 184, 0.25)";
        ctx.lineWidth = isActive ? 2 : 1;
        ctx.beginPath();
        ctx.roundRect(slotX, cardY, slotW, slotH, 8);
        ctx.fill();
        ctx.stroke();

        const icon = this.assets.getImage(item.id);
        if (icon) {
          ctx.globalAlpha = isActive ? 1 : 0.55;
          ctx.drawImage(icon, slotX + 11, cardY + 7, 24, 24);
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = isActive ? "#f8fafc" : "#94a3b8";
        ctx.font = "700 10.5px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`[${item.key}]`, slotX + slotW / 2, cardY + 47);
        ctx.textAlign = "left";

        slotX += slotW + 6;
      });

      // Player Health Bar directly below HUD card
      const hpBarX = cardX;
      const hpBarY = cardY + cardH + 6;
      const hpBarW = 276;
      const hpBarH = 20;
      const hpRatio = Math.max(0, player.hp / player.maxHp);
      const trailRatio = Math.max(hpRatio, player.displayHp / player.maxHp);

      ctx.fillStyle = "rgba(8, 12, 24, 0.84)";
      ctx.strokeStyle = hpRatio <= 0.3 ? "#ef4444" : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(hpBarX, hpBarY, hpBarW, hpBarH, 6);
      ctx.fill();
      ctx.stroke();

      if (trailRatio > hpRatio) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        ctx.beginPath();
        ctx.roundRect(hpBarX + 2, hpBarY + 2, Math.max(4, (hpBarW - 4) * trailRatio), hpBarH - 4, 4);
        ctx.fill();
      }
      if (hpRatio > 0) {
        const hpColor = hpRatio > 0.5 ? "#22c55e" : hpRatio > 0.28 ? "#f59e0b" : "#ef4444";
        ctx.fillStyle = hpColor;
        ctx.beginPath();
        ctx.roundRect(hpBarX + 2, hpBarY + 2, Math.max(4, (hpBarW - 4) * hpRatio), hpBarH - 4, 4);
        ctx.fill();
      }

      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 11px ui-monospace, Consolas, monospace";
      ctx.fillText(`HP  ${player.hp} / ${player.maxHp}`, hpBarX + 10, hpBarY + 13.5);

      // Attack skills & Special cooldown strip below Player Health Bar
      const barY = hpBarY + hpBarH + 6;
      const specMax = cfg.player.specialCooldown;
      const specReady = player.specialCooldownTimer <= 0;
      const specFill = specReady ? 1 : Math.max(0, 1 - player.specialCooldownTimer / specMax);

      ctx.fillStyle = "rgba(8, 12, 24, 0.72)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cardX, barY, 276, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 10.5px ui-monospace, Consolas, monospace";
      ctx.fillText("[J] Slash   [K] Shot   [L] Special", cardX + 9, barY + 14.5);

      const cdBarX = cardX + 226;
      const cdBarW = 42;
      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(cdBarX, barY + 7, cdBarW, 8);
      ctx.fillStyle = specReady ? elem.color : "#94a3b8";
      ctx.fillRect(cdBarX, barY + 7, cdBarW * specFill, 8);

      // Top-Center Challenge Level & Countdown Timer Badge
      if (enemyManager) {
        const secs = Math.ceil(enemyManager.challengeTimeLeft);
        const mins = Math.floor(secs / 60);
        const rem = String(secs % 60).padStart(2, "0");
        const timeStr = `${mins}:${rem}`;
        const urgent = secs <= 10;
        const warn = secs <= 15 && !urgent;
        const timerColor = urgent ? "#ef4444" : warn ? "#f59e0b" : "#38bdf8";

        const tcW = 152;
        const tcH = 48;
        const tcX = (cfg.canvasWidth - tcW) / 2;
        const tcY = 14;

        ctx.fillStyle = "rgba(8, 12, 24, 0.82)";
        ctx.strokeStyle = timerColor;
        ctx.lineWidth = urgent ? 2 : 1.5;
        ctx.beginPath();
        ctx.roundRect(tcX, tcY, tcW, tcH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = enemyManager.isTrainingLevel
          ? "#86efac"
          : enemyManager.isBossLevel
          ? "#f87171"
          : "#facc15";
        ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
        const levelLabel = enemyManager.isTrainingLevel
          ? "LVL 1 • TRAINING"
          : enemyManager.isBossLevel
          ? "LVL 3 • BOSS BATTLE"
          : `LVL ${enemyManager.wave} • CHALLENGE`;
        ctx.fillText(levelLabel, cfg.canvasWidth / 2, tcY + 16);

        ctx.fillStyle = urgent ? "#fca5a5" : "#f8fafc";
        ctx.font = "800 20px ui-monospace, Consolas, monospace";
        ctx.fillText(timeStr, cfg.canvasWidth / 2, tcY + 40);

        // Level 2+ Element Challenge Rule Hint
        if (!enemyManager.isTrainingLevel && !enemyManager.timedOut && player.alive) {
          ctx.fillStyle = "rgba(8, 12, 24, 0.72)";
          ctx.strokeStyle = "rgba(250, 204, 21, 0.32)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(cfg.canvasWidth / 2 - 122, tcY + tcH + 5, 244, 20, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#fde047";
          ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
          ctx.fillText("SWITCH TO WEAKNESS TO BREAK SHIELDS", cfg.canvasWidth / 2, tcY + tcH + 18.5);
        }

        // Beginner Training Guide Banner & 3-Element Checklist (Level 1 only)
        if (enemyManager.isTrainingLevel && !enemyManager.timedOut && player.alive) {
          const tip = enemyManager.getTrainingPrompt(elem.id);
          const guideW = 304;
          const guideH = 44;
          const guideX = (cfg.canvasWidth - guideW) / 2;
          const guideY = tcY + tcH + 6;

          ctx.fillStyle = "rgba(8, 12, 24, 0.8)";
          ctx.strokeStyle = "rgba(134, 239, 172, 0.35)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(guideX, guideY, guideW, guideH, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#e2e8f0";
          ctx.font = "600 10.5px 'Segoe UI', system-ui, sans-serif";
          ctx.fillText(tip, cfg.canvasWidth / 2, guideY + 16);

          let pillX = cfg.canvasWidth / 2 - 102;
          for (const item of elements) {
            const done = enemyManager.usedElements.has(item.id);
            ctx.fillStyle = done ? item.color : "#64748b";
            ctx.font = "700 10px ui-monospace, Consolas, monospace";
            ctx.fillText(`${done ? "✓" : "○"} [${item.key}] ${item.name}`, pillX + 34, guideY + 34);
            pillX += 70;
          }
        }
        ctx.textAlign = "left";

        // Top-Right Score, Defeated Enemies & Enemy Health Roster Panel
        const rpW = 216;
        const rpH = 92;
        const rpX = cfg.canvasWidth - rpW - 16;
        const rpY = 14;

        ctx.fillStyle = "rgba(8, 12, 24, 0.82)";
        ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(rpX, rpY, rpW, rpH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f8fafc";
        ctx.font = "800 13px ui-monospace, Consolas, monospace";
        ctx.fillText(`SCORE ${enemyManager.score}`, rpX + 12, rpY + 21);

        ctx.fillStyle = "#facc15";
        ctx.font = "700 10.5px ui-monospace, Consolas, monospace";
        ctx.textAlign = "right";
        ctx.fillText(`BEST ${enemyManager.bestScore}`, rpX + rpW - 12, rpY + 21);
        ctx.textAlign = "left";

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText(`Defeated: ${enemyManager.defeatedCount}`, rpX + 12, rpY + 38);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "10.5px ui-monospace, Consolas, monospace";
        ctx.textAlign = "right";
        ctx.fillText(`${realm.name.split(" ")[0]} • ${fps} FPS`, rpX + rpW - 12, rpY + 38);
        ctx.textAlign = "left";

        // Mini Enemy Health Roster inside the Score/HUD Panel
        let rowY = rpY + 46;
        for (const en of enemyManager.enemies) {
          const icon = this.assets.getImage(en.elementId);
          ctx.globalAlpha = en.alive ? 1 : 0.35;
          if (icon) {
            ctx.drawImage(icon, rpX + 12, rowY, 12, 12);
          }
          ctx.fillStyle = en.alive ? "#e2e8f0" : "#64748b";
          ctx.font = "600 9.5px 'Segoe UI', system-ui, sans-serif";
          ctx.fillText(en.name.split(" ")[0], rpX + 28, rowY + 9.5);

          const eBarX = rpX + 80;
          const eBarW = 88;
          const eBarH = 7;
          ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
          ctx.fillRect(eBarX, rowY + 3, eBarW, eBarH);

          if (en.alive) {
            const ratio = Math.max(0, en.hp / en.maxHp);
            ctx.fillStyle = en.def.color;
            ctx.fillRect(eBarX, rowY + 3, eBarW * ratio, eBarH);
          }

          ctx.fillStyle = en.alive ? "#cbd5e1" : "#64748b";
          ctx.font = "600 9.5px ui-monospace, Consolas, monospace";
          ctx.textAlign = "right";
          ctx.fillText(en.alive ? `${en.hp}` : "KO", rpX + rpW - 12, rowY + 9.5);
          ctx.textAlign = "left";
          ctx.globalAlpha = 1;

          rowY += 14;
        }

        // Level 3 Boss Health & Changing Weakness Bar (bottom floor strip)
        if (enemyManager.boss && enemyManager.boss.alive) {
          this._renderBossHudBar(ctx, cfg, enemyManager.boss, elements);
        }

        // Challenge Level Clear Celebration Banner
        if (enemyManager.levelBannerTimer > 0 && enemyManager.levelBannerText) {
          const bAlpha = Math.min(1, enemyManager.levelBannerTimer * 1.6);
          ctx.save();
          ctx.globalAlpha = bAlpha;
          ctx.textAlign = "center";
          ctx.fillStyle = "#fde047";
          ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
          ctx.shadowBlur = 10;
          ctx.font = "800 24px 'Segoe UI', system-ui, sans-serif";
          ctx.fillText(enemyManager.levelBannerText, cfg.canvasWidth / 2, 118);
          ctx.restore();
        }
      }

      // Red damage screen-edge flash when player takes a hit
      if (player.damageFlash > 0) {
        const dmgVig = ctx.createRadialGradient(
          cfg.canvasWidth / 2,
          cfg.canvasHeight / 2,
          cfg.canvasWidth * 0.25,
          cfg.canvasWidth / 2,
          cfg.canvasHeight / 2,
          cfg.canvasWidth * 0.65
        );
        dmgVig.addColorStop(0, "rgba(239, 68, 68, 0)");
        dmgVig.addColorStop(1, `rgba(239, 68, 68, ${(player.damageFlash * 0.42).toFixed(3)})`);
        ctx.fillStyle = dmgVig;
        ctx.fillRect(0, 0, cfg.canvasWidth, cfg.canvasHeight);
      }

      // Game Over / Challenge Timeout overlay
      const isEnded = !player.alive || (enemyManager && enemyManager.timedOut);
      const isVictory = enemyManager && (enemyManager.level1Victory || enemyManager.bossVictory);
      if (isEnded && !isVictory) {
        const timedOut = enemyManager && enemyManager.timedOut && player.alive;
        ctx.fillStyle = "rgba(6, 9, 18, 0.76)";
        ctx.fillRect(0, 0, cfg.canvasWidth, cfg.canvasHeight);

        ctx.textAlign = "center";
        ctx.fillStyle = timedOut ? "#f59e0b" : "#ef4444";
        ctx.font = "800 42px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText(timedOut ? "TIME'S UP!" : "DEFEATED", cfg.canvasWidth / 2, cfg.canvasHeight / 2 - 34);

        ctx.fillStyle = "#f8fafc";
        ctx.font = "700 20px ui-monospace, Consolas, monospace";
        const scoreVal = enemyManager ? enemyManager.score : 0;
        const bestVal = enemyManager ? enemyManager.bestScore : 0;
        ctx.fillText(`FINAL SCORE: ${scoreVal}  (BEST: ${bestVal})`, cfg.canvasWidth / 2, cfg.canvasHeight / 2 + 4);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
        const stats = enemyManager
          ? `Challenge Level ${enemyManager.wave}  •  Enemies Defeated: ${enemyManager.defeatedCount}`
          : "Battle Ended";
        ctx.fillText(stats, cfg.canvasWidth / 2, cfg.canvasHeight / 2 + 32);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 14px ui-monospace, Consolas, monospace";
        ctx.fillText("Press ENTER, SPACE, or Click to Restart", cfg.canvasWidth / 2, cfg.canvasHeight / 2 + 64);
        ctx.textAlign = "left";
      }

      ctx.restore();
    }

    _renderBossHudBar(ctx, cfg, boss, elements) {
      const elemMap = new Map(elements.map((e) => [e.id, e]));
      const phase = boss.currentPhase;
      const weakElem = elemMap.get(boss.weaknessId);

      const bw = 620;
      const bh = 50;
      const bx = (cfg.canvasWidth - bw) / 2;
      const by = cfg.floorY + 12;

      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 24, 0.9)";
      ctx.strokeStyle = phase.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();
      ctx.stroke();

      // Boss Name & Shifting Element Countdown
      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`BOSS: ${boss.name.toUpperCase()}`, bx + 14, by + 18);

      ctx.fillStyle = phase.color;
      ctx.font = "700 10.5px ui-monospace, Consolas, monospace";
      const shiftSec = Math.ceil(boss.shiftRemaining);
      ctx.fillText(`${phase.title}  •  SHIFT IN ${shiftSec}s`, bx + 205, by + 18);

      // Weakness Indicator on right side of Boss HUD bar
      if (weakElem) {
        ctx.textAlign = "right";
        ctx.fillStyle = weakElem.color;
        ctx.font = "800 11.5px ui-monospace, Consolas, monospace";
        ctx.fillText(`WEAKNESS: [${weakElem.key}] ${weakElem.name.toUpperCase()}`, bx + bw - 14, by + 18);
        ctx.textAlign = "left";
      }

      // Boss Health Bar + 66%/33% phase notches
      const barX = bx + 14;
      const barY = by + 26;
      const barW = bw - 28;
      const barH = 14;
      const hpRatio = Math.max(0, boss.hp / boss.maxHp);
      const trailRatio = Math.max(hpRatio, boss.displayHp / boss.maxHp);

      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 5);
      ctx.fill();

      if (trailRatio > hpRatio) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
        ctx.beginPath();
        ctx.roundRect(barX + 1, barY + 1, Math.max(4, (barW - 2) * trailRatio), barH - 2, 4);
        ctx.fill();
      }
      if (hpRatio > 0) {
        ctx.fillStyle = phase.color;
        ctx.beginPath();
        ctx.roundRect(barX + 1, barY + 1, Math.max(4, (barW - 2) * hpRatio), barH - 2, 4);
        ctx.fill();
      }

      // 33% & 66% threshold notches
      ctx.strokeStyle = "rgba(8, 12, 24, 0.75)";
      ctx.lineWidth = 2;
      for (const frac of [0.33, 0.66]) {
        const nx = barX + barW * frac;
        ctx.beginPath();
        ctx.moveTo(nx, barY);
        ctx.lineTo(nx, barY + barH);
        ctx.stroke();
      }

      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${boss.hp} / ${boss.maxHp} HP`, barX + barW / 2, barY + 10.5);
      ctx.textAlign = "left";
      ctx.restore();
    }

    /** Clean up resize observers and listeners. */
    destroy() {
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
      }
      window.removeEventListener("resize", this._handleResize);
    }
  }

  ElementSwitch.Renderer = Renderer;
})(window);
