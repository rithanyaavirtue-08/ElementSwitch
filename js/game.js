(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /** Main game controller coordinating loop, input, environment, player, and Renderer. */
  class Game {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {ElementSwitch.AssetLoader} assets
     * @param {{ onElementChange?: Function, onViewportChange?: Function, onRealmChange?: Function }} [callbacks]
     */
    constructor(canvas, assets, callbacks = {}) {
      this.canvas = canvas;
      this.assets = assets;
      this.onElementChange = callbacks.onElementChange;
      this.onRealmChange = callbacks.onRealmChange;
      this.onHudUpdate = callbacks.onHudUpdate;
      this.input = new ElementSwitch.InputHandler();
      this.sound = new ElementSwitch.SoundManager();
      this.environment = new ElementSwitch.Environment();
      this.collision = new ElementSwitch.CollisionSystem();
      this.enemyManager = new ElementSwitch.EnemyManager(this.environment.platforms);
      this.projectileManager = new ElementSwitch.ProjectileManager();
      this.renderer = new ElementSwitch.Renderer(canvas, assets, callbacks.onViewportChange);
      this.player = new ElementSwitch.Player(
        ElementSwitch.CONFIG.canvasWidth / 2,
        ElementSwitch.CONFIG.floorY - ElementSwitch.CONFIG.player.halfHeight
      );

      this.inMenu = true;
      this.hasActiveRun = false;
      this._playedEndSound = false;
      this._lastHudKey = "";
      this.running = false;
      this.lastTime = 0;
      this.elapsedTime = 0;
      this.fps = 60;
      this._rafId = null;

      this._loop = this._loop.bind(this);
    }

    /** Start the requestAnimationFrame game loop. */
    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.renderer.resize();
      this._notifyElementChange();
      this._notifyRealmChange();
      this._notifyHudUpdate();
      this._rafId = requestAnimationFrame(this._loop);
    }

    /**
     * Switch directly to an element index.
     * @param {number} index
     */
    switchElement(index) {
      if (this.player.setElement(index)) {
        this.enemyManager.markElementUsed(this.player.currentElement.id);
        this.sound.playSwitch(index);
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

    /** Switch between alternative fantasy battle realms. */
    cycleRealm() {
      this.environment.cycleRealm();
      this._notifyRealmChange();
    }

    /** Check whether the current run has ended by defeat or timeout. */
    isRunEnded() {
      return !this.player.alive || this.enemyManager.timedOut;
    }

    /** Open the Main Menu overlay (pauses active gameplay). */
    openMenu() {
      this.inMenu = true;
      this.sound.playClick();
      this._notifyHudUpdate();
    }

    /** Play from Main Menu (resumes if mid-run, or starts Level 1). */
    playFromMenu() {
      this.sound.playClick();
      if (this.hasActiveRun && !this.isRunEnded() && this.enemyManager.victoryLevel === 0) {
        this.inMenu = false;
        this._notifyHudUpdate();
      } else {
        this._beginLevel(1, false);
      }
    }

    /** Start a specific unlocked level from the Level Select screen. */
    selectLevel(levelNumber) {
      if (levelNumber === 2 && !this.enemyManager.level2Unlocked) return false;
      if (levelNumber === 3 && !this.enemyManager.level3Unlocked) return false;
      this.sound.playClick();
      this._beginLevel(levelNumber, false);
      return true;
    }

    /** Reset all unlocked levels and best score back to Level 1. */
    resetAllProgress() {
      this.sound.playClick();
      this.hasActiveRun = false;
      this._playedEndSound = false;
      this.enemyManager.resetProgress();
      const cfg = ElementSwitch.CONFIG;
      this.player.reset(cfg.canvasWidth / 2, cfg.floorY - cfg.player.halfHeight);
      this.projectileManager.projectiles = [];
      this.projectileManager.particles = [];
      this._notifyHudUpdate();
    }

    _beginLevel(levelNumber, preserveScore) {
      const cfg = ElementSwitch.CONFIG;
      this.inMenu = false;
      this.hasActiveRun = true;
      this._playedEndSound = false;
      this.player.reset(cfg.canvasWidth / 2, cfg.floorY - cfg.player.halfHeight);
      this.projectileManager.projectiles = [];
      this.projectileManager.particles = [];
      this.enemyManager.startLevel(levelNumber, preserveScore);
      this._notifyHudUpdate();
    }

    /** Retry the current level after defeat, timeout, or victory. */
    restart() {
      this._beginLevel(this.enemyManager.wave, false);
    }

    /** Replay Level 1 Elemental Training from scratch. */
    replayLevel1() {
      this._beginLevel(1, false);
    }

    /** Advance from any Victory screen to the next unlocked level (or Level 1 after Boss). */
    advanceFromVictory() {
      const won = this.enemyManager.victoryLevel;
      if (won === 1 && this.enemyManager.level2Unlocked) {
        this._beginLevel(2, true);
      } else if (won === 2 && this.enemyManager.level3Unlocked) {
        this._beginLevel(3, true);
      } else {
        this._beginLevel(1, false);
      }
    }

    /** Advance into unlocked Level 2 Challenge Arena. */
    startNextLevel() {
      if (!this.enemyManager.level2Unlocked) return;
      this._beginLevel(2, true);
    }

    /** Jump directly into Level 3 Boss Battle (once unlocked). */
    startBossLevel() {
      if (!this.enemyManager.level3Unlocked && this.enemyManager.wave < 3) return;
      this._beginLevel(3, false);
    }

    /** Replay the Level 3 Boss Battle. */
    replayBossLevel() {
      this._beginLevel(3, false);
    }

    _notifyHudUpdate(force = false) {
      if (typeof this.onHudUpdate !== "function") return;
      const defeatReason = !this.player.alive
        ? "health"
        : this.enemyManager.timedOut
        ? "timer"
        : null;
      const secs = Math.ceil(this.enemyManager.challengeTimeLeft);
      const isEnded = this.isRunEnded();

      const key = [
        this.player.hp,
        this.enemyManager.score,
        this.enemyManager.bestScore,
        this.enemyManager.defeatedCount,
        this.enemyManager.wave,
        secs,
        this.enemyManager.victoryLevel,
        isEnded,
        defeatReason,
        this.inMenu,
        this.hasActiveRun,
        this.enemyManager.level2Unlocked,
        this.enemyManager.level3Unlocked,
        this.sound.enabled,
        this.sound.musicEnabled,
        Math.round(this.sound.volume * 100),
      ].join("|");

      if (!force && key === this._lastHudKey) return;
      this._lastHudKey = key;

      this.onHudUpdate({
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        score: this.enemyManager.score,
        bestScore: this.enemyManager.bestScore,
        defeated: this.enemyManager.defeatedCount,
        wave: this.enemyManager.wave,
        timeLeft: this.enemyManager.challengeTimeLeft,
        victoryLevel: this.enemyManager.victoryLevel,
        isEnded,
        defeatReason,
        inMenu: this.inMenu,
        hasActiveRun: this.hasActiveRun,
        level2Unlocked: this.enemyManager.level2Unlocked,
        level3Unlocked: this.enemyManager.level3Unlocked,
        soundEnabled: this.sound.enabled,
        musicEnabled: this.sound.musicEnabled,
        soundVolume: this.sound.volume,
      });
    }

    _notifyElementChange() {
      if (typeof this.onElementChange === "function") {
        this.onElementChange(this.player.currentElement, this.player.elementIndex);
      }
    }

    _notifyRealmChange() {
      if (typeof this.onRealmChange === "function") {
        this.onRealmChange(this.environment.currentRealm);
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
      this.renderer.renderFrame({
        player: this.player,
        environment: this.environment,
        enemyManager: this.enemyManager,
        projectileManager: this.projectileManager,
        elapsedTime: this.elapsedTime,
        fps: this.fps,
      });

      this._rafId = requestAnimationFrame(this._loop);
    }

    _update(dt) {
      const bgmMode = this.inMenu
        ? "menu"
        : this.enemyManager.isBossLevel
        ? "boss"
        : "battle";
      this.sound.setBgmMode(bgmMode);
      this.sound.updateMusic(dt);

      if (this.input.wasAnyJustPressed(["Escape"])) {
        if (this.inMenu && this.hasActiveRun) {
          this.playFromMenu();
        } else if (!this.inMenu && this.enemyManager.victoryLevel === 0 && !this.isRunEnded()) {
          this.openMenu();
        }
        this.input.endFrame();
        return;
      }

      if (this.inMenu) {
        this.environment.update(dt, 1);
        this.input.endFrame();
        this._notifyHudUpdate();
        return;
      }

      if (this.enemyManager.victoryLevel > 0) {
        if (!this._playedEndSound) {
          this._playedEndSound = true;
          this.sound.playVictory();
        }
        if (this.input.wasAnyJustPressed(["Enter", "Space"])) {
          this.advanceFromVictory();
        } else if (this.input.wasAnyJustPressed(["KeyR"])) {
          this.restart();
        }
        this.renderer.updateEffects(dt);
        this.input.endFrame();
        this._notifyHudUpdate();
        return;
      }

      if (this.isRunEnded()) {
        if (!this._playedEndSound) {
          this._playedEndSound = true;
          this.sound.playDefeat();
        }
        if (this.input.wasAnyJustPressed(["Enter", "Space"])) {
          this.restart();
        } else if (this.input.wasAnyJustPressed(["KeyR"])) {
          this.replayLevel1();
        }
        this.renderer.updateEffects(dt);
        this.input.endFrame();
        this._notifyHudUpdate();
        return;
      }

      const elementBindings = [
        ["Digit1", "Numpad1"],
        ["Digit2", "Numpad2"],
        ["Digit3", "Numpad3"],
      ];
      elementBindings.forEach((codes, idx) => {
        if (this.input.wasAnyJustPressed(codes)) {
          this.switchElement(idx);
        }
      });

      if (this.input.wasAnyJustPressed(["Space", "KeyE"])) {
        this.cycleElement(1);
      } else if (this.input.wasAnyJustPressed(["KeyQ"])) {
        this.cycleElement(-1);
      } else if (this.input.wasAnyJustPressed(["KeyR"])) {
        this.cycleRealm();
      }

      if (this.input.wasAnyJustPressed(["KeyJ", "KeyZ", "Enter"])) {
        if (this.player.attackCooldownTimer <= 0 && this.player.attackTimer <= 0) {
          this.sound.playSlash();
        }
      } else if (this.input.wasAnyJustPressed(["KeyK", "KeyX"])) {
        if (this.player.projectileCooldownTimer <= 0 && this.player.attackTimer <= 0) {
          this.sound.playProjectile(this.player.currentElement.id);
        }
      } else if (this.input.wasAnyJustPressed(["KeyL", "KeyC"])) {
        if (this.player.specialCooldownTimer <= 0 && this.player.attackTimer <= 0) {
          this.sound.playSpecial(this.player.currentElement.id);
        }
      }

      const wave = this.enemyManager.wave;
      const obstacles = this.environment.getActiveObstacles(wave);

      this.environment.update(dt, wave);
      this.renderer.updateEffects(dt);
      this.player.update(dt, this.input, this.environment.platforms, this.projectileManager);
      this.collision.clampToArena(this.player);
      this.projectileManager.update(dt);
      this.collision.resolveBlockerCollisions(
        this.player,
        this.projectileManager,
        obstacles,
        (hazard, knockDir) => {
          if (this.player.takeDamage(10, knockDir)) {
            this.sound.playHurt();
            this.renderer.triggerShake(6, 0.16);
          }
        }
      );
      this.enemyManager.update(
        dt,
        this.player.getAttackHitbox(),
        this.projectileManager,
        this.player,
        (evt) => {
          if (evt.playerDamaged) {
            this.sound.playHurt();
            this.renderer.triggerShake(7, 0.2);
          } else if (evt.bossAttack) {
            this.sound.playBossAttack(evt.bossAttack);
            if (evt.bossAttack === "nova" || evt.bossAttack === "bossShift") {
              this.renderer.triggerShake(5, 0.18);
            }
          } else if (evt.effectiveness) {
            this.sound.playHit(evt.effectiveness);
            if (evt.effectiveness === "weak") {
              this.renderer.triggerShake(4.5, 0.14);
            }
          }
        },
        this.collision,
        obstacles
      );
      this._notifyHudUpdate();
      this.input.endFrame();
    }

    /** Stop the loop and release listeners/observers. */
    destroy() {
      this.running = false;
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
      }
      this.input.destroy();
      this.renderer.destroy();
    }
  }

  ElementSwitch.Game = Game;
})(window);
