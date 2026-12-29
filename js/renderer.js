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

    /**
     * Render one complete 2D frame across background, arena, entity, and lighting layers.
     * @param {{ player: ElementSwitch.Player, environment: ElementSwitch.Environment, elapsedTime: number, fps: number }} state
     */
    renderFrame(state) {
      const ctx = this.ctx;
      const cfg = ElementSwitch.CONFIG;
      const { player, environment, enemyManager, projectileManager, elapsedTime, fps } = state;
      const elem = player.currentElement;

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

      environment.renderBackground(ctx, { player, elapsedTime });
      environment.renderArena(ctx, { player, elapsedTime });
      if (enemyManager) {
        enemyManager.render(ctx, this.assets, player.currentElement.id);
      }
      if (projectileManager) {
        projectileManager.render(ctx);
      }
      player.render(ctx, this.assets, environment.platforms);
      environment.renderForegroundEffects(ctx, { elapsedTime });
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

      // Attack skills & Special cooldown strip below HUD card
      const barY = cardY + cardH + 6;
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

      // Top-right Wave, Realm, Resolution & FPS readout
      ctx.fillStyle = "rgba(186, 198, 214, 0.88)";
      ctx.font = "12px ui-monospace, Consolas, monospace";
      const waveText = enemyManager ? `Wave ${enemyManager.wave} • KO ${enemyManager.defeatedCount} | ` : "";
      const info = `${waveText}${realm.name} | FPS: ${fps}`;
      const textWidth = ctx.measureText(info).width;
      ctx.fillText(info, cfg.canvasWidth - textWidth - 18, 28);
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
