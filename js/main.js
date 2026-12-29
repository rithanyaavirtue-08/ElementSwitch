(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  const TOUCH_KEY_MAP = {
    left: "ArrowLeft",
    right: "ArrowRight",
    jump: "ArrowUp",
    drop: "ArrowDown",
    attack: "KeyJ",
    cast: "KeyK",
    special: "KeyL",
  };

  /** Build HUD element buttons and wire them to the Game instance. */
  function setupElementButtons(container, game) {
    return ElementSwitch.CONFIG.elements.map((elem, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "element-btn";
      btn.style.setProperty("--btn-accent", elem.color);
      btn.dataset.elementId = elem.id;

      const icon = document.createElement("img");
      icon.src = elem.iconPath;
      icon.alt = elem.name;
      icon.width = 18;
      icon.height = 18;

      const label = document.createElement("span");
      label.textContent = elem.name;

      const keyTag = document.createElement("span");
      keyTag.className = "key-tag";
      keyTag.textContent = elem.key;

      btn.append(icon, label, keyTag);
      btn.addEventListener("click", () => game.switchElement(index));
      container.appendChild(btn);
      return btn;
    });
  }

  /** Bind on-screen touch movement buttons to InputHandler virtual keys. */
  function setupTouchControls(container, input) {
    if (!container) return;
    const buttons = container.querySelectorAll("[data-action]");
    buttons.forEach((btn) => {
      const code = TOUCH_KEY_MAP[btn.dataset.action];
      if (!code) return;

      const press = (e) => {
        e.preventDefault();
        input.setVirtualKey(code, true);
      };
      const release = (e) => {
        e.preventDefault();
        input.setVirtualKey(code, false);
      };

      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    });
  }

  /** Wire fullscreen toggle button and [F] keyboard shortcut. */
  function setupFullscreen(shell, button) {
    if (!shell || !button) return;

    const toggle = () => {
      if (!document.fullscreenElement) {
        shell.requestFullscreen?.().catch(() => undefined);
      } else {
        document.exitFullscreen?.().catch(() => undefined);
      }
    };

    button.addEventListener("click", toggle);
    window.addEventListener("keydown", (event) => {
      if (event.code === "KeyF" && !event.repeat) {
        toggle();
      }
    });
  }

  /** Synchronize HUD badge and buttons whenever the active element changes. */
  function updateHud(elem, activeIndex, buttons) {
    document.documentElement.style.setProperty("--accent-color", elem.color);
    const hudName = document.getElementById("hudElementName");
    const hudIcon = document.getElementById("hudElementIcon");
    if (hudName) hudName.textContent = `[${elem.key}] ${elem.name}`;
    if (hudIcon) {
      hudIcon.src = elem.iconPath;
      hudIcon.alt = elem.name;
    }
    buttons.forEach((btn, idx) => {
      btn.classList.toggle("active", idx === activeIndex);
    });
  }

  /** Update realm toggle button label whenever the fantasy arena switches. */
  function updateRealmButton(realm) {
    const btn = document.getElementById("realmBtn");
    if (btn) {
      btn.textContent = `Realm: ${realm.name}`;
    }
  }

  const VICTORY_COPY = {
    1: {
      badge: "🔓 LEVEL 2 UNLOCKED!",
      title: "LEVEL 1 VICTORY!",
      subtitle: "Elemental Training Complete",
      retry: "↻ Retry Level 1",
      next: "▶ Next Level (Lvl 2)",
    },
    2: {
      badge: "👑 BOSS LEVEL 3 UNLOCKED!",
      title: "LEVEL 2 VICTORY!",
      subtitle: "Element Challenges Conquered",
      retry: "↻ Retry Level 2",
      next: "▶ Next Level (Boss Lvl 3)",
    },
    3: {
      badge: "🏆 ARCHON VANQUISHED!",
      title: "LEVEL 3 VICTORY!",
      subtitle: "You defeated the Elemental Archon!",
      retry: "↻ Replay Boss (Lvl 3)",
      next: "▶ Play Again (Lvl 1)",
    },
  };

  /** Update top-bar stats, unlock state, and unified Victory/Defeat modal. */
  function updateDomStats(stats) {
    const hpEl = document.getElementById("hudHpStat");
    const scoreEl = document.getElementById("hudScoreStat");
    const koEl = document.getElementById("hudDefeatedStat");
    const timerEl = document.getElementById("hudTimerStat");
    const lvl2Btn = document.getElementById("level2NavBtn");
    const lvl3Btn = document.getElementById("level3NavBtn");
    const overlay = document.getElementById("victoryOverlay");
    const card = document.getElementById("victoryCard");
    const unlockBadge = document.getElementById("victoryUnlockBadge");
    const titleEl = document.getElementById("victoryTitle");
    const subtitleEl = document.getElementById("victorySubtitle");
    const replayBtn = document.getElementById("replayBtn");
    const nextLevelBtn = document.getElementById("nextLevelBtn");

    if (hpEl) hpEl.textContent = `HP ${stats.hp}/${stats.maxHp}`;
    if (scoreEl) scoreEl.textContent = `Score ${stats.score}`;
    if (koEl) koEl.textContent = `KO ${stats.defeated}`;
    if (timerEl) {
      const secs = Math.ceil(stats.timeLeft);
      const mins = Math.floor(secs / 60);
      const rem = String(secs % 60).padStart(2, "0");
      timerEl.textContent = `Lvl ${stats.wave} • ${mins}:${rem}`;
    }

    if (lvl2Btn) {
      lvl2Btn.disabled = !stats.level2Unlocked;
      lvl2Btn.textContent = stats.level2Unlocked ? "🔓 Lvl 2" : "🔒 Lvl 2";
      lvl2Btn.title = stats.level2Unlocked
        ? "Jump to unlocked Level 2 Challenge Arena"
        : "Complete Level 1 to unlock Level 2";
    }

    if (lvl3Btn) {
      lvl3Btn.disabled = !stats.level3Unlocked;
      lvl3Btn.textContent = stats.level3Unlocked ? "👑 Boss Lvl 3" : "🔒 Boss";
      lvl3Btn.title = stats.level3Unlocked
        ? "Jump to Level 3 Boss Battle"
        : "Complete Level 2 to unlock Boss Battle";
    }

    const showVictory = stats.victoryLevel > 0;
    const showDefeat = !showVictory && Boolean(stats.isEnded);
    const showModal = showVictory || showDefeat;

    if (overlay) {
      overlay.classList.toggle("hidden", !showModal);
      if (card) card.classList.toggle("defeat", showDefeat);

      if (showModal) {
        const vScore = document.getElementById("victoryScore");
        const vKo = document.getElementById("victoryDefeated");
        const vBest = document.getElementById("victoryBestScore");
        if (vScore) vScore.textContent = String(stats.score);
        if (vKo) vKo.textContent = String(stats.defeated);
        if (vBest) vBest.textContent = String(stats.bestScore);

        if (showVictory) {
          const copy = VICTORY_COPY[stats.victoryLevel] || VICTORY_COPY[1];
          if (unlockBadge) unlockBadge.textContent = copy.badge;
          if (titleEl) titleEl.textContent = copy.title;
          if (subtitleEl) subtitleEl.textContent = copy.subtitle;
          if (replayBtn) replayBtn.textContent = copy.retry;
          if (nextLevelBtn) nextLevelBtn.textContent = copy.next;
        } else {
          const isTimer = stats.defeatReason === "timer";
          if (unlockBadge) unlockBadge.textContent = isTimer ? "⏱ TIME EXPIRED" : "💀 HEALTH DEPLETED";
          if (titleEl) titleEl.textContent = isTimer ? "TIME'S UP!" : "GAME OVER";
          if (subtitleEl) subtitleEl.textContent = `Defeated on Level ${stats.wave} — Switch elements to counter!`;
          if (replayBtn) replayBtn.textContent = `↻ Retry Level ${stats.wave}`;
          if (nextLevelBtn) nextLevelBtn.textContent = "⟲ Back to Level 1";
        }
      }
    }
  }

  /** Update top-bar canvas resolution & DPR badge on resize. */
  function updateViewportBadge(metrics) {
    const badge = document.getElementById("viewportBadge");
    if (!badge) return;
    badge.textContent = `${metrics.displayWidth}×${metrics.displayHeight} @${metrics.dpr}x`;
  }

  async function bootstrap() {
    const appShell = document.getElementById("appShell");
    const canvas = document.getElementById("gameCanvas");
    const loadingOverlay = document.getElementById("loadingOverlay");
    const buttonContainer = document.getElementById("elementButtons");
    const touchContainer = document.getElementById("touchControls");
    const fullscreenBtn = document.getElementById("fullscreenBtn");
    const realmBtn = document.getElementById("realmBtn");
    const replayBtn = document.getElementById("replayBtn");
    const nextLevelBtn = document.getElementById("nextLevelBtn");
    const level2NavBtn = document.getElementById("level2NavBtn");
    const level3NavBtn = document.getElementById("level3NavBtn");

    const assets = new ElementSwitch.AssetLoader();
    await assets.loadAll();

    let hudButtons = [];
    const game = new ElementSwitch.Game(canvas, assets, {
      onElementChange: (elem, idx) => updateHud(elem, idx, hudButtons),
      onViewportChange: updateViewportBadge,
      onRealmChange: updateRealmButton,
      onHudUpdate: updateDomStats,
    });

    hudButtons = setupElementButtons(buttonContainer, game);
    setupTouchControls(touchContainer, game.input);
    setupFullscreen(appShell, fullscreenBtn);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      if (game.isRunEnded()) {
        game.restart();
        return;
      }
      if (e.button === 2) {
        game.player.triggerProjectile(game.projectileManager);
      } else if (e.shiftKey) {
        game.player.triggerSpecial(game.projectileManager);
      } else {
        game.player.triggerAttack();
      }
    });
    if (realmBtn) {
      realmBtn.addEventListener("click", () => game.cycleRealm());
    }
    if (replayBtn) {
      replayBtn.addEventListener("click", () => game.restart());
    }
    if (nextLevelBtn) {
      nextLevelBtn.addEventListener("click", () => {
        if (game.enemyManager.victoryLevel > 0) {
          game.advanceFromVictory();
        } else {
          game.replayLevel1();
        }
      });
    }
    if (level2NavBtn) {
      level2NavBtn.addEventListener("click", () => game.startNextLevel());
    }
    if (level3NavBtn) {
      level3NavBtn.addEventListener("click", () => game.startBossLevel());
    }

    if (loadingOverlay) {
      loadingOverlay.classList.add("hidden");
    }

    game.start();
  }

  window.addEventListener("DOMContentLoaded", bootstrap);
})(window);
