(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /** Core canvas, world, rendering, player, and elemental tuning configuration. */
  ElementSwitch.CONFIG = {
    canvasWidth: 960,
    canvasHeight: 540,
    maxDevicePixelRatio: 2,
    floorY: 468,
    gridSize: 48,
    ambientStarCount: 42,
    player: {
      halfWidth: 18,
      halfHeight: 30,
      maxHp: 100,
      invulnDuration: 0.9,
      baseSpeed: 310,
      jumpVelocity: -545,
      baseGravity: 1350,
      attackDuration: 0.28,
      attackCooldown: 0.34,
      projectileCooldown: 0.30,
      specialCooldown: 1.4,
    },
    combat: {
      weaknessMultiplier: 2.0,
      resistMultiplier: 0.5,
      waveClearHeal: 20,
    },
    challenge: {
      trainingDurationSeconds: 90,
      baseTimeSeconds: 45,
      bossDurationSeconds: 60,
      timeStepPerLevel: 4,
      minTimeSeconds: 25,
      weakHitBonus: 25,
      enemyDefeatScore: 100,
      bossDefeatScore: 500,
      timeBonusPerSecond: 10,
      levelClearBonus: 150,
    },
    elements: [
      {
        id: "fire",
        name: "Fire",
        key: "1",
        attackLabel: "Blaze Slash",
        color: "#ff6d00",
        glowColor: "rgba(255, 109, 0, 0.45)",
        bgTint: "rgba(255, 90, 20, 0.14)",
        iconPath: "assets/images/fire.svg",
        speedMultiplier: 1.12,
        gravityMultiplier: 1.0,
      },
      {
        id: "ice",
        name: "Ice",
        key: "2",
        attackLabel: "Frost Cleave",
        color: "#38bdf8",
        glowColor: "rgba(56, 189, 248, 0.45)",
        bgTint: "rgba(56, 189, 248, 0.14)",
        iconPath: "assets/images/ice.svg",
        speedMultiplier: 0.96,
        gravityMultiplier: 0.88,
      },
      {
        id: "lightning",
        name: "Lightning",
        key: "3",
        attackLabel: "Volt Strike",
        color: "#facc15",
        glowColor: "rgba(250, 204, 21, 0.5)",
        bgTint: "rgba(250, 204, 21, 0.14)",
        iconPath: "assets/images/lightning.svg",
        speedMultiplier: 1.28,
        gravityMultiplier: 0.94,
      },
    ],
  };
})(window);
