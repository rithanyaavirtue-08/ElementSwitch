(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /** Preloads image assets defined in CONFIG and stores them by key. */
  class AssetLoader {
    constructor() {
      this.images = new Map();
    }

    /**
     * Load all elemental icon assets asynchronously.
     * Resolves even if an individual asset fails so the canvas stays runnable.
     * @returns {Promise<void>}
     */
    loadAll() {
      const elements = ElementSwitch.CONFIG.elements;
      const tasks = elements.map((el) => this.loadImage(el.id, el.iconPath));
      return Promise.all(tasks).then(() => undefined);
    }

    /**
     * Load a single image by id and path.
     * @param {string} key
     * @param {string} src
     * @returns {Promise<void>}
     */
    loadImage(key, src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          resolve();
        };
        img.onerror = () => {
          console.warn(`Failed to load asset: ${src}`);
          resolve();
        };
        img.src = src;
      });
    }

    /**
     * Retrieve a preloaded image by key.
     * @param {string} key
     * @returns {HTMLImageElement | undefined}
     */
    getImage(key) {
      return this.images.get(key);
    }
  }

  ElementSwitch.AssetLoader = AssetLoader;
})(window);
