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

  /** Update top-bar score, defeated count, HP, and challenge timer pills. */
  function updateDomStats(stats) {
    const hpEl = document.getElementById("hudHpStat");
    const scoreEl = document.getElementById("hudScoreStat");
    const koEl = document.getElementById("hudDefeatedStat");
    const timerEl = document.getElementById("hudTimerStat");

    if (hpEl) hpEl.textContent = `HP ${stats.hp}/${stats.maxHp}`;
    if (scoreEl) scoreEl.textContent = `Score ${stats.score}`;
    if (koEl) koEl.textContent = `KO ${stats.defeated}`;
    if (timerEl) {
      const secs = Math.ceil(stats.timeLeft);
      const mins = Math.floor(secs / 60);
      const rem = String(secs % 60).padStart(2, "0");
      timerEl.textContent = `Lvl ${stats.wave} • ${mins}:${rem}`;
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

    if (loadingOverlay) {
      loadingOverlay.classList.add("hidden");
    }

    game.start();
  }

  window.addEventListener("DOMContentLoaded", bootstrap);
})(window);
