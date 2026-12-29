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
      baseSpeed: 310,
      jumpVelocity: -545,
      baseGravity: 1350,
      attackDuration: 0.28,
      attackCooldown: 0.34,
    },
    elements: [
      {
        id: "fire",
        name: "Fire",
        key: "1",
        color: "#ff6d00",
        glowColor: "rgba(255, 109, 0, 0.45)",
        bgTint: "rgba(255, 90, 20, 0.12)",
        iconPath: "assets/images/fire.svg",
        speedMultiplier: 1.15,
        gravityMultiplier: 1.0,
      },
      {
        id: "water",
        name: "Water",
        key: "2",
        color: "#00b0ff",
        glowColor: "rgba(0, 176, 255, 0.45)",
        bgTint: "rgba(0, 160, 255, 0.12)",
        iconPath: "assets/images/water.svg",
        speedMultiplier: 1.0,
        gravityMultiplier: 0.92,
      },
      {
        id: "earth",
        name: "Earth",
        key: "3",
        color: "#4caf50",
        glowColor: "rgba(76, 175, 80, 0.45)",
        bgTint: "rgba(67, 160, 71, 0.12)",
        iconPath: "assets/images/earth.svg",
        speedMultiplier: 0.85,
        gravityMultiplier: 1.25,
      },
      {
        id: "air",
        name: "Air",
        key: "4",
        color: "#b388ff",
        glowColor: "rgba(179, 136, 255, 0.45)",
        bgTint: "rgba(160, 120, 255, 0.12)",
        iconPath: "assets/images/air.svg",
        speedMultiplier: 1.25,
        gravityMultiplier: 0.72,
      },
    ],
  };
})(window);
