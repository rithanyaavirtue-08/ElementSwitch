(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /** Build HUD element buttons and wire them to the Game instance. */
  function setupElementButtons(container, game) {
    const buttons = ElementSwitch.CONFIG.elements.map((elem, index) => {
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

    return buttons;
  }

  /** Synchronize HUD badge and buttons whenever the active element changes. */
  function updateHud(elem, activeIndex, buttons) {
    document.documentElement.style.setProperty("--accent-color", elem.color);
    const hudName = document.getElementById("hudElementName");
    const hudIcon = document.getElementById("hudElementIcon");
    if (hudName) hudName.textContent = elem.name;
    if (hudIcon) {
      hudIcon.src = elem.iconPath;
      hudIcon.alt = elem.name;
    }
    buttons.forEach((btn, idx) => {
      btn.classList.toggle("active", idx === activeIndex);
    });
  }

  async function bootstrap() {
    const canvas = document.getElementById("gameCanvas");
    const loadingOverlay = document.getElementById("loadingOverlay");
    const buttonContainer = document.getElementById("elementButtons");

    const assets = new ElementSwitch.AssetLoader();
    await assets.loadAll();

    let hudButtons = [];
    const game = new ElementSwitch.Game(canvas, assets, (elem, idx) => {
      updateHud(elem, idx, hudButtons);
    });

    hudButtons = setupElementButtons(buttonContainer, game);
    if (loadingOverlay) {
      loadingOverlay.classList.add("hidden");
    }

    game.start();
  }

  window.addEventListener("DOMContentLoaded", bootstrap);
})(window);
