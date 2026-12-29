(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  const SOUND_ENABLED_KEY = "elementswitch_sound_enabled";
  const MUSIC_ENABLED_KEY = "elementswitch_music_enabled";
  const SOUND_VOLUME_KEY = "elementswitch_sound_volume";

  // D-minor / fantasy pentatonic frequencies (Hz)
  const MENU_NOTES = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23];
  const BATTLE_NOTES = [293.66, 440.0, 349.23, 523.25, 440.0, 587.33, 523.25, 392.0];
  const BOSS_NOTES = [146.83, 220.0, 174.61, 261.63, 155.56, 233.08, 220.0, 293.66];

  /** Web Audio API sound effects + adaptive background music synthesizer. */
  class SoundManager {
    constructor() {
      this.enabled = this._loadBool(SOUND_ENABLED_KEY, true);
      this.musicEnabled = this._loadBool(MUSIC_ENABLED_KEY, true);
      this.volume = this._loadVolume();
      this._ctx = null;
      this._bgmMode = "menu"; // "menu" | "battle" | "boss"
      this._bgmTimer = 0;
      this._bgmStep = 0;
      this._unlocked = false;
    }

    _loadBool(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw === null ? fallback : raw === "1";
      } catch (_) {
        return fallback;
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

    /** Unlock AudioContext on first user gesture for browser autoplay compliance. */
    unlock() {
      this._unlocked = true;
      this._ensureContext();
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      try {
        window.localStorage.setItem(SOUND_ENABLED_KEY, this.enabled ? "1" : "0");
      } catch (_) {
        // Ignore storage errors
      }
    }

    setMusicEnabled(flag) {
      this.musicEnabled = Boolean(flag);
      try {
        window.localStorage.setItem(MUSIC_ENABLED_KEY, this.musicEnabled ? "1" : "0");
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

    setBgmMode(mode) {
      if (this._bgmMode !== mode) {
        this._bgmMode = mode;
        this._bgmStep = 0;
        this._bgmTimer = 0;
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

    /** Advance adaptive background music step scheduler. */
    updateMusic(dt) {
      if (!this._unlocked || !this.enabled || !this.musicEnabled || this.volume <= 0) {
        return;
      }

      const interval = this._bgmMode === "boss" ? 0.24 : this._bgmMode === "battle" ? 0.34 : 0.56;
      this._bgmTimer -= dt;
      if (this._bgmTimer > 0) return;
      this._bgmTimer = interval;

      const notes = this._bgmMode === "boss"
        ? BOSS_NOTES
        : this._bgmMode === "battle"
        ? BATTLE_NOTES
        : MENU_NOTES;
      const note = notes[this._bgmStep % notes.length];

      if (this._bgmMode === "boss") {
        this._tone(note, note * 0.99, 0.22, "sawtooth", 0.08);
        if (this._bgmStep % 2 === 0) {
          this._tone(note * 2, note * 2, 0.16, "triangle", 0.07);
        }
      } else if (this._bgmMode === "battle") {
        this._tone(note, note, 0.28, "triangle", 0.085);
        if (this._bgmStep % 4 === 0) {
          this._tone(note * 0.5, note * 0.5, 0.45, "sine", 0.09);
        }
      } else {
        this._tone(note, note, 0.48, "sine", 0.075);
      }

      this._bgmStep += 1;
    }

    playClick() {
      this._tone(520, 660, 0.06, "triangle", 0.2);
    }

    playSwitch(elementIndex = 0) {
      const base = [360, 480, 620][elementIndex % 3] || 420;
      this._tone(base, base * 1.4, 0.12, "triangle", 0.28);
      this._tone(base * 1.5, base * 2.0, 0.14, "sine", 0.18, 0.04);
    }

    playSlash() {
      this._tone(340, 110, 0.11, "sawtooth", 0.22);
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

    playSpecial(elementId) {
      if (elementId === "fire") {
        this._tone(220, 70, 0.28, "sawtooth", 0.3);
        this._tone(330, 140, 0.24, "triangle", 0.22, 0.05);
      } else if (elementId === "ice") {
        this._tone(880, 520, 0.18, "sine", 0.26);
        this._tone(1040, 660, 0.2, "triangle", 0.22, 0.05);
      } else {
        this._tone(1100, 180, 0.22, "square", 0.22);
        this._tone(660, 980, 0.18, "sawtooth", 0.2, 0.04);
      }
    }

    playBossAttack(pattern) {
      if (pattern === "nova" || pattern === "bossShift") {
        this._tone(180, 440, 0.28, "sawtooth", 0.28);
      } else if (pattern === "skyDrop") {
        this._tone(620, 180, 0.22, "triangle", 0.24);
      } else if (pattern === "charge") {
        this._tone(150, 90, 0.26, "sawtooth", 0.28);
      } else {
        this._tone(320, 180, 0.16, "square", 0.2);
      }
    }

    playHit(effectiveness) {
      if (effectiveness === "blocked") {
        this._tone(210, 170, 0.09, "square", 0.22);
      } else if (effectiveness === "weak") {
        this._tone(520, 880, 0.14, "triangle", 0.34);
        this._tone(880, 1180, 0.12, "sine", 0.22, 0.04);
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
