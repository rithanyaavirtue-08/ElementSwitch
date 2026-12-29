(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  const SOUND_ENABLED_KEY = "elementswitch_sound_enabled";
  const SOUND_VOLUME_KEY = "elementswitch_sound_volume";

  /** Lightweight Web Audio API sound synthesizer with persistent settings. */
  class SoundManager {
    constructor() {
      this.enabled = this._loadEnabled();
      this.volume = this._loadVolume();
      this._ctx = null;
    }

    _loadEnabled() {
      try {
        const raw = window.localStorage.getItem(SOUND_ENABLED_KEY);
        return raw === null ? true : raw === "1";
      } catch (_) {
        return true;
      }
    }

    _loadVolume() {
      try {
        const raw = Number(window.localStorage.getItem(SOUND_VOLUME_KEY));
        return Number.isFinite(raw) && raw >= 0 && raw <= 1 ? raw : 0.45;
      } catch (_) {
        return 0.45;
      }
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      try {
        window.localStorage.setItem(SOUND_ENABLED_KEY, this.enabled ? "1" : "0");
      } catch (_) {
        // Ignore storage errors
      }
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val)));
      try {
        window.localStorage.setItem(SOUND_VOLUME_KEY, String(this.volume));
      } catch (_) {
        // Ignore storage errors
      }
    }

    _ensureContext() {
      if (!this.enabled || this.volume <= 0) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this._ctx) {
        this._ctx = new AudioCtx();
      }
      if (this._ctx.state === "suspended") {
        this._ctx.resume().catch(() => undefined);
      }
      return this._ctx;
    }

    _tone(freqStart, freqEnd, duration, type = "sine", gainScale = 0.35, delay = 0) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }

      const peak = Math.max(0.001, this.volume * gainScale);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playClick() {
      this._tone(520, 660, 0.06, "triangle", 0.2);
    }

    playSwitch(elementIndex = 0) {
      const base = [360, 480, 620][elementIndex % 3] || 420;
      this._tone(base, base * 1.4, 0.12, "triangle", 0.28);
    }

    playSlash() {
      this._tone(340, 110, 0.11, "sawtooth", 0.2);
    }

    playProjectile(elementId) {
      if (elementId === "fire") {
        this._tone(260, 95, 0.16, "sawtooth", 0.24);
      } else if (elementId === "ice") {
        this._tone(780, 460, 0.14, "sine", 0.24);
      } else {
        this._tone(920, 220, 0.11, "square", 0.18);
      }
    }

    playHit(effectiveness) {
      if (effectiveness === "blocked") {
        this._tone(210, 170, 0.09, "square", 0.22);
      } else if (effectiveness === "weak") {
        this._tone(520, 880, 0.14, "triangle", 0.34);
      } else {
        this._tone(260, 140, 0.09, "triangle", 0.24);
      }
    }

    playHurt() {
      this._tone(180, 75, 0.2, "sawtooth", 0.34);
    }

    playVictory() {
      this._tone(440, 440, 0.12, "triangle", 0.28, 0);
      this._tone(554, 554, 0.12, "triangle", 0.28, 0.11);
      this._tone(659, 880, 0.24, "triangle", 0.32, 0.22);
    }

    playDefeat() {
      this._tone(330, 260, 0.18, "sawtooth", 0.24, 0);
      this._tone(240, 140, 0.28, "sawtooth", 0.26, 0.16);
    }
  }

  ElementSwitch.SoundManager = SoundManager;
})(window);
