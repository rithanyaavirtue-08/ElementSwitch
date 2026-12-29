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
      const { player, environment, elapsedTime, fps } = state;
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
      player.render(ctx, this.assets, environment.platforms);
      environment.renderForegroundEffects(ctx, { elapsedTime });
      this._renderOverlay(ctx, cfg, elem, environment.currentRealm, player.state, fps);

      ctx.restore();
    }

    _renderOverlay(ctx, cfg, elem, realm, playerState, fps) {
      ctx.save();
      ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
      ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`Element: ${elem.name}  •  ${playerState.toUpperCase()}  •  ${realm.name}`, 20, 28);

      ctx.fillStyle = "rgba(186, 198, 214, 0.85)";
      ctx.font = "12px ui-monospace, Consolas, monospace";
      const info = `${this.metrics.displayWidth}×${this.metrics.displayHeight} | FPS: ${fps}`;
      const textWidth = ctx.measureText(info).width;
      ctx.fillText(info, cfg.canvasWidth - textWidth - 20, 28);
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
