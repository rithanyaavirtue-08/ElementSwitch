(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /** Main game controller managing the Canvas, loop, state, and rendering. */
  class Game {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {ElementSwitch.AssetLoader} assets
     * @param {(element: object, index: number) => void} [onElementChange]
     */
    constructor(canvas, assets, onElementChange) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.assets = assets;
      this.onElementChange = onElementChange;
      this.input = new ElementSwitch.InputHandler();
      this.player = new ElementSwitch.Player(
        ElementSwitch.CONFIG.canvasWidth / 2,
        ElementSwitch.CONFIG.floorY - ElementSwitch.CONFIG.player.radius
      );

      this.running = false;
      this.lastTime = 0;
      this.elapsedTime = 0;
      this.fps = 60;
      this._rafId = null;

      this._configureCanvas();
      this._loop = this._loop.bind(this);
    }

    _configureCanvas() {
      const cfg = ElementSwitch.CONFIG;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = cfg.canvasWidth * dpr;
      this.canvas.height = cfg.canvasHeight * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /** Start the requestAnimationFrame game loop. */
    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this._notifyElementChange();
      this._rafId = requestAnimationFrame(this._loop);
    }

    /**
     * Switch directly to an element index.
     * @param {number} index
     */
    switchElement(index) {
      if (this.player.setElement(index)) {
        this._notifyElementChange();
      }
    }

    /**
     * Cycle to the next (+1) or previous (-1) element.
     * @param {number} step
     */
    cycleElement(step) {
      this.switchElement(this.player.elementIndex + step);
    }

    _notifyElementChange() {
      if (typeof this.onElementChange === "function") {
        this.onElementChange(this.player.currentElement, this.player.elementIndex);
      }
    }

    _loop(timestamp) {
      if (!this.running) return;
      const rawDt = (timestamp - this.lastTime) / 1000;
      const dt = Math.min(rawDt, 0.05);
      this.lastTime = timestamp;
      this.elapsedTime += dt;

      if (rawDt > 0) {
        this.fps = Math.round(this.fps * 0.9 + (1 / rawDt) * 0.1);
      }

      this._update(dt);
      this._render();

      this._rafId = requestAnimationFrame(this._loop);
    }

    _update(dt) {
      const digitKeys = ["Digit1", "Digit2", "Digit3", "Digit4"];
      digitKeys.forEach((code, idx) => {
        if (this.input.wasAnyJustPressed([code])) {
          this.switchElement(idx);
        }
      });

      if (this.input.wasAnyJustPressed(["Space", "KeyE"])) {
        this.cycleElement(1);
      } else if (this.input.wasAnyJustPressed(["KeyQ"])) {
        this.cycleElement(-1);
      }

      this.player.update(dt, this.input);
      this.input.endFrame();
    }

    _render() {
      const ctx = this.ctx;
      const cfg = ElementSwitch.CONFIG;
      const elem = this.player.currentElement;

      // Base backdrop
      ctx.fillStyle = "#080c16";
      ctx.fillRect(0, 0, cfg.canvasWidth, cfg.canvasHeight);

      // Subtle elemental radial atmosphere
      const glow = ctx.createRadialGradient(
        this.player.x,
        this.player.y,
        20,
        this.player.x,
        this.player.y,
        320
      );
      glow.addColorStop(0, elem.bgTint);
      glow.addColorStop(1, "rgba(8, 12, 22, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, cfg.canvasWidth, cfg.canvasHeight);

      this._renderGrid(ctx, cfg);
      this._renderFloor(ctx, cfg, elem);
      this.player.render(ctx, this.assets);
      this._renderOverlayInfo(ctx, elem);
    }

    _renderGrid(ctx, cfg) {
      ctx.save();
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
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, cfg.floorY, cfg.canvasWidth, cfg.canvasHeight - cfg.floorY);

      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, cfg.floorY);
      ctx.lineTo(cfg.canvasWidth, cfg.floorY);
      ctx.stroke();
      ctx.restore();
    }

    _renderOverlayInfo(ctx, elem) {
      ctx.save();
      ctx.fillStyle = "rgba(241, 245, 249, 0.86)";
      ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`Active Element: ${elem.name}`, 20, 30);

      ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
      ctx.font = "12px ui-monospace, Consolas, monospace";
      ctx.fillText(`FPS: ${this.fps}`, ElementSwitch.CONFIG.canvasWidth - 78, 28);
      ctx.restore();
    }
  }

  ElementSwitch.Game = Game;
})(window);
