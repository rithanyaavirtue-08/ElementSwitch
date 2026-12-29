(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /** Tracks keyboard and virtual/touch button state plus single-frame edge presses. */
  class InputHandler {
    constructor() {
      this.heldKeys = new Set();
      this.justPressed = new Set();

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onBlur = this.clear.bind(this);

      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);
    }

    /** Clear all held/edge keys (e.g. on window blur to avoid stuck keys). */
    clear() {
      this.heldKeys.clear();
      this.justPressed.clear();
    }

    _handleKeyDown(event) {
      const code = event.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
        event.preventDefault();
      }
      this.setVirtualKey(code, true);
    }

    _handleKeyUp(event) {
      this.setVirtualKey(event.code, false);
    }

    /**
     * Programmatically set a key state (used by keyboard events and touch controls).
     * @param {string} code
     * @param {boolean} isDown
     */
    setVirtualKey(code, isDown) {
      if (isDown) {
        if (!this.heldKeys.has(code)) {
          this.justPressed.add(code);
        }
        this.heldKeys.add(code);
      } else {
        this.heldKeys.delete(code);
      }
    }

    /**
     * Check whether any of the provided key codes is currently held.
     * @param {string[]} codes
     * @returns {boolean}
     */
    isAnyHeld(codes) {
      return codes.some((code) => this.heldKeys.has(code));
    }

    /**
     * Check whether any of the provided key codes was pressed this frame.
     * @param {string[]} codes
     * @returns {boolean}
     */
    wasAnyJustPressed(codes) {
      return codes.some((code) => this.justPressed.has(code));
    }

    /** Clear single-frame edge presses at the end of an update tick. */
    endFrame() {
      this.justPressed.clear();
    }

    /** Remove event listeners if the game instance is torn down. */
    destroy() {
      window.removeEventListener("keydown", this._onKeyDown);
      window.removeEventListener("keyup", this._onKeyUp);
      window.removeEventListener("blur", this._onBlur);
    }
  }

  ElementSwitch.InputHandler = InputHandler;
})(window);
