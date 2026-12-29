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

  /** Switch visible sub-view inside the Main Menu overlay. */
  function showMenuView(viewName) {
    const cards = document.querySelectorAll("#mainMenuOverlay .menu-card");
    cards.forEach((card) => {
      card.classList.toggle("hidden", card.dataset.view !== viewName);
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

  /** Update top-bar stats, Main Menu level cards, sound controls, and Victory/Defeat modal. */
  function updateDomStats(stats) {
    const hpEl = document.getElementById("hudHpStat");
    const scoreEl = document.getElementById("hudScoreStat");
    const koEl = document.getElementById("hudDefeatedStat");
    const timerEl = document.getElementById("hudTimerStat");
    const lvl2Btn = document.getElementById("level2NavBtn");
    const lvl3Btn = document.getElementById("level3NavBtn");
    const soundToggleBtn = document.getElementById("soundToggleBtn");
    const musicToggleBtn = document.getElementById("musicToggleBtn");

    // Main Menu elements
    const menuOverlay = document.getElementById("mainMenuOverlay");
    const menuPlayBtn = document.getElementById("menuPlayBtn");
    const menuBest = document.getElementById("menuBestScore");
    const levelCard2 = document.getElementById("levelCard2");
    const levelCard3 = document.getElementById("levelCard3");
    const levelStatus2 = document.getElementById("levelStatus2");
    const levelStatus3 = document.getElementById("levelStatus3");
    const settingSoundBtn = document.getElementById("settingSoundBtn");
    const settingMusicBtn = document.getElementById("settingMusicBtn");
    const settingVolVal = document.getElementById("settingVolumeVal");
    const settingVolSlider = document.getElementById("settingVolumeSlider");

    // Victory/Defeat modal elements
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
    }
    if (lvl3Btn) {
      lvl3Btn.disabled = !stats.level3Unlocked;
      lvl3Btn.textContent = stats.level3Unlocked ? "👑 Boss Lvl 3" : "🔒 Boss";
    }

    // Sound & Music state sync
    const pct = Math.round((stats.soundVolume ?? 0.45) * 100);
    if (soundToggleBtn) soundToggleBtn.textContent = stats.soundEnabled ? "🔊" : "🔇";
    if (musicToggleBtn) musicToggleBtn.textContent = stats.musicEnabled && stats.soundEnabled ? "🎵" : "🔕";
    if (settingSoundBtn) settingSoundBtn.textContent = stats.soundEnabled ? "🔊 Enabled" : "🔇 Muted";
    if (settingMusicBtn) settingMusicBtn.textContent = stats.musicEnabled ? "🎵 Enabled" : "🔕 Off";
    if (settingVolVal) settingVolVal.textContent = `${pct}%`;
    if (settingVolSlider && document.activeElement !== settingVolSlider) {
      settingVolSlider.value = String(pct);
    }

    // Main Menu state sync
    if (menuOverlay) menuOverlay.classList.toggle("hidden", !stats.inMenu);
    if (menuBest) menuBest.textContent = `Best Score: ${stats.bestScore}`;
    if (menuPlayBtn) {
      const canResume = stats.hasActiveRun && !stats.isEnded && stats.victoryLevel === 0;
      menuPlayBtn.textContent = canResume ? `▶ Resume Level ${stats.wave}` : "▶ Play Game";
    }

    if (levelCard2 && levelStatus2) {
      levelCard2.disabled = !stats.level2Unlocked;
      levelStatus2.textContent = stats.level2Unlocked ? "🔓 Unlocked" : "🔒 Locked";
      levelStatus2.className = `level-status ${stats.level2Unlocked ? "unlocked" : "locked"}`;
    }
    if (levelCard3 && levelStatus3) {
      levelCard3.disabled = !stats.level3Unlocked;
      levelStatus3.textContent = stats.level3Unlocked ? "🔓 Unlocked" : "🔒 Locked";
      levelStatus3.className = `level-status ${stats.level3Unlocked ? "unlocked" : "locked"}`;
    }

    // Victory / Defeat modal sync
    const showVictory = !stats.inMenu && stats.victoryLevel > 0;
    const showDefeat = !stats.inMenu && !showVictory && Boolean(stats.isEnded);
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

  function wireMenuControls(game) {
    const feedback = document.getElementById("settingsFeedback");
    const setFeedback = (msg) => {
      if (feedback) feedback.textContent = msg;
    };

    document.getElementById("menuBtn")?.addEventListener("click", () => {
      showMenuView("home");
      game.openMenu();
    });
    document.getElementById("restartTopBtn")?.addEventListener("click", () => {
      game.sound.playClick();
      game.restart();
    });
    document.getElementById("menuPlayBtn")?.addEventListener("click", () => game.playFromMenu());
    document.getElementById("menuLevelsBtn")?.addEventListener("click", () => {
      game.sound.playClick();
      showMenuView("levels");
    });
    document.getElementById("menuInstructionsBtn")?.addEventListener("click", () => {
      game.sound.playClick();
      showMenuView("instructions");
    });
    document.getElementById("menuSettingsBtn")?.addEventListener("click", () => {
      game.sound.playClick();
      setFeedback("");
      showMenuView("settings");
    });
    document.getElementById("menuRestartBtn")?.addEventListener("click", () => {
      game.sound.playClick();
      game.restart();
    });

    document.querySelectorAll("#mainMenuOverlay .menu-back-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        game.sound.playClick();
        showMenuView(btn.dataset.back || "home");
      });
    });

    document.querySelectorAll("#mainMenuOverlay .level-card").forEach((card) => {
      card.addEventListener("click", () => {
        const lvl = Number(card.dataset.level);
        game.selectLevel(lvl);
      });
    });

    const toggleSound = () => {
      game.sound.unlock();
      game.sound.setEnabled(!game.sound.enabled);
      if (game.sound.enabled) game.sound.playClick();
      game._notifyHudUpdate();
    };

    const toggleMusic = () => {
      game.sound.unlock();
      game.sound.setMusicEnabled(!game.sound.musicEnabled);
      if (game.sound.enabled) game.sound.playClick();
      game._notifyHudUpdate();
    };

    document.getElementById("soundToggleBtn")?.addEventListener("click", toggleSound);
    document.getElementById("settingSoundBtn")?.addEventListener("click", toggleSound);
    document.getElementById("musicToggleBtn")?.addEventListener("click", toggleMusic);
    document.getElementById("settingMusicBtn")?.addEventListener("click", toggleMusic);
    document.getElementById("settingVolumeSlider")?.addEventListener("input", (e) => {
      game.sound.setVolume(Number(e.target.value) / 100);
      game._notifyHudUpdate();
    });
    document.getElementById("settingTestSoundBtn")?.addEventListener("click", () => {
      game.sound.playVictory();
      setFeedback(game.sound.enabled ? "Played test chime!" : "Sound is currently muted.");
    });
    document.getElementById("settingRestartBtn")?.addEventListener("click", () => {
      game.sound.playClick();
      game.restart();
    });
    document.getElementById("resetProgressBtn")?.addEventListener("click", () => {
      game.resetAllProgress();
      setFeedback("Progress reset: Level 2 & Boss locked, Best Score cleared.");
    });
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
    const menuFromEndBtn = document.getElementById("menuFromEndBtn");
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
    wireMenuControls(game);

    const unlockAudio = () => game.sound.unlock();
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      if (game.inMenu) return;
      if (game.isRunEnded()) {
        game.restart();
        return;
      }
      if (e.button === 2) {
        if (game.player.triggerProjectile(game.projectileManager)) {
          game.sound.playProjectile(game.player.currentElement.id);
        }
      } else if (e.shiftKey) {
        if (game.player.triggerSpecial(game.projectileManager)) {
          game.sound.playSpecial(game.player.currentElement.id);
        }
      } else if (game.player.triggerAttack()) {
        game.sound.playSlash();
      }
    });

    realmBtn?.addEventListener("click", () => game.cycleRealm());
    replayBtn?.addEventListener("click", () => game.restart());
    nextLevelBtn?.addEventListener("click", () => {
      if (game.enemyManager.victoryLevel > 0) {
        game.advanceFromVictory();
      } else {
        game.replayLevel1();
      }
    });
    menuFromEndBtn?.addEventListener("click", () => {
      showMenuView("home");
      game.openMenu();
    });
    level2NavBtn?.addEventListener("click", () => game.selectLevel(2));
    level3NavBtn?.addEventListener("click", () => game.selectLevel(3));

    if (loadingOverlay) {
      loadingOverlay.classList.add("hidden");
    }

    showMenuView("home");
    game.start();
  }

  window.addEventListener("DOMContentLoaded", bootstrap);
})(window);
