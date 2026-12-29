(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /**
   * Responsive 2D Canvas sizing and layered rendering system.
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

      this._stars = this._createAmbientStars(ElementSwitch.CONFIG.ambientStarCount);
      this._handleResize = this.resize.bind(this);

      if (typeof ResizeObserver === "function" && canvas.parentElement) {
        this._resizeObserver = new ResizeObserver(this._handleResize);
        this._resizeObserver.observe(canvas.parentElement);
      }
      window.addEventListener("resize", this._handleResize);
      this.resize();
    }

    _createAmbientStars(count) {
      const stars = [];
      for (let i = 0; i < count; i += 1) {
        stars.push({
          x: Math.random() * this.logicalWidth,
          y: Math.random() * (ElementSwitch.CONFIG.floorY - 30),
          radius: 0.8 + Math.random() * 1.6,
          phase: Math.random() * Math.PI * 2,
          speed: 0.8 + Math.random() * 1.4,
        });
      }
      return stars;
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
     * Render one complete 2D frame across all visual layers.
     * @param {{ player: ElementSwitch.Player, elapsedTime: number, fps: number }} state
     */
    renderFrame(state) {
      const ctx = this.ctx;
      const cfg = ElementSwitch.CONFIG;
      const { player, elapsedTime, fps } = state;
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

      this._renderBackdrop(ctx, cfg, player, elapsedTime);
      this._renderParallaxStage(ctx, cfg, player);
      this._renderFloor(ctx, cfg, elem);
      player.render(ctx, this.assets);
      this._renderOverlay(ctx, cfg, elem, fps);

      ctx.restore();
    }

    _renderBackdrop(ctx, cfg, player, elapsedTime) {
      const elem = player.currentElement;
      const sky = ctx.createLinearGradient(0, 0, 0, cfg.floorY);
      sky.addColorStop(0, "#070b14");
      sky.addColorStop(1, "#0f172a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, cfg.canvasWidth, cfg.floorY);

      // Ambient twinkling motes
      for (const star of this._stars) {
        const alpha = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(elapsedTime * star.speed + star.phase));
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Elemental radial aura behind player
      const glow = ctx.createRadialGradient(
        player.x,
        player.y,
        24,
        player.x,
        player.y,
        340
      );
      glow.addColorStop(0, elem.bgTint);
      glow.addColorStop(1, "rgba(8, 12, 22, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, cfg.canvasWidth, cfg.floorY);
    }

    _renderParallaxStage(ctx, cfg, player) {
      // Subtle distant monolithic silhouettes shifted slightly by player X
      const parallaxOffset = ((player.x / cfg.canvasWidth) - 0.5) * -28;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      const pillars = [
        { x: 70, w: 62, h: 150 },
        { x: 240, w: 46, h: 105 },
        { x: 470, w: 80, h: 175 },
        { x: 690, w: 54, h: 120 },
        { x: 840, w: 68, h: 160 },
      ];
      for (const p of pillars) {
        ctx.fillRect(p.x + parallaxOffset, cfg.floorY - p.h, p.w, p.h);
      }

      // World arena grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= cfg.canvasWidth; x += cfg.gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cfg.floorY);
        ctx.stroke();
      }
      for (let y = 0; y <= cfg.floorY; y += cfg.gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cfg.canvasWidth, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderFloor(ctx, cfg, elem) {
      ctx.save();
      const groundGrad = ctx.createLinearGradient(0, cfg.floorY, 0, cfg.canvasHeight);
      groundGrad.addColorStop(0, "#111b30");
      groundGrad.addColorStop(1, "#090d16");
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, cfg.floorY, cfg.canvasWidth, cfg.canvasHeight - cfg.floorY);

      // Subtle floor distance ticks
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= cfg.canvasWidth; x += cfg.gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, cfg.floorY + 2);
        ctx.lineTo(x, cfg.floorY + 12);
        ctx.stroke();
      }

      // Illuminated elemental horizon line
      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, cfg.floorY);
      ctx.lineTo(cfg.canvasWidth, cfg.floorY);
      ctx.stroke();
      ctx.restore();
    }

    _renderOverlay(ctx, cfg, elem, fps) {
      ctx.save();
      ctx.fillStyle = "rgba(241, 245, 249, 0.88)";
      ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`Active Element: ${elem.name}`, 20, 30);

      ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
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
