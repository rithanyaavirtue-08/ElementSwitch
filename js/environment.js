(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  const REALMS = [
    {
      id: "sanctum",
      name: "Obsidian Sanctum",
      skyStops: ["#080915", "#18132c", "#2d1b3d"],
      moonColor: "#ffdca8",
      moonGlow: "rgba(255, 190, 110, 0.24)",
      rayColor: "rgba(255, 200, 140, 0.06)",
      farMountain: "#121024",
      midMountain: "#1b1633",
      ruinColor: "#231d3b",
      rockDark: "#1d1a2c",
      rockMid: "#2d2842",
      rockHighlight: "#474066",
      platformTop: "#3c3456",
      platformBody: "#1c182c",
      floorTop: "#241f38",
      floorBottom: "#0a0912",
      accentGlow: "#ff9e44",
      mistColor: "rgba(180, 150, 220, 0.08)",
      moteColor: "#ffd180",
    },
    {
      id: "astral",
      name: "Astral Ruins",
      skyStops: ["#040b18", "#0b1f3a", "#133452"],
      moonColor: "#a5f3fc",
      moonGlow: "rgba(56, 189, 248, 0.28)",
      rayColor: "rgba(125, 211, 252, 0.07)",
      farMountain: "#09172b",
      midMountain: "#0f233f",
      ruinColor: "#142c4a",
      rockDark: "#112238",
      rockMid: "#1b3454",
      rockHighlight: "#315884",
      platformTop: "#294b72",
      platformBody: "#102136",
      floorTop: "#142942",
      floorBottom: "#060e19",
      accentGlow: "#38bdf8",
      mistColor: "rgba(125, 211, 252, 0.08)",
      moteColor: "#7dd3fc",
    },
  ];

  /**
   * Fantasy battle arena environment with solid platforms, rocks,
   * ancient rune props, atmospheric lighting, and animated background effects.
   */
  class Environment {
    constructor() {
      this.realmIndex = 0;

      // Solid battleground platforms (one-way top collision)
      this.platforms = [
        { x: 110, y: 360, width: 175, height: 22, hasChains: true },
        { x: 382, y: 292, width: 196, height: 24, hasChains: false, hasBrazier: true },
        { x: 675, y: 356, width: 175, height: 22, hasChains: true },
        { x: 245, y: 210, width: 130, height: 18, hasChains: false },
        { x: 585, y: 210, width: 130, height: 18, hasChains: false },
      ];

      // Faceted rock formations along floor and outcrops (large flanking boulders are solid cover)
      this.rocks = [
        { x: 46, y: 468, w: 68, h: 42, peaks: [0.22, 0.56, 0.85], solid: true },
        { x: 168, y: 468, w: 46, h: 26, peaks: [0.3, 0.72], solid: false },
        { x: 744, y: 468, w: 54, h: 30, peaks: [0.28, 0.68], solid: false },
        { x: 842, y: 468, w: 78, h: 48, peaks: [0.18, 0.5, 0.82], solid: true },
        { x: 416, y: 292, w: 34, h: 16, peaks: [0.35, 0.7], solid: false },
      ];

      // Decorative fantasy props: rune obelisks, crystal clusters, and braziers
      this.obelisks = [
        { x: 298, y: 468, w: 28, h: 92 },
        { x: 634, y: 468, w: 28, h: 92 },
      ];

      this.crystals = [
        { x: 84, y: 468, scale: 1.0, tilt: -0.18 },
        { x: 142, y: 360, scale: 0.72, tilt: 0.14 },
        { x: 816, y: 356, scale: 0.75, tilt: -0.12 },
        { x: 882, y: 468, scale: 1.1, tilt: 0.2 },
      ];

      this.braziers = [
        { x: 212, y: 468 },
        { x: 480, y: 292 },
        { x: 748, y: 468 },
      ];

      // Moving barriers active in Level 2+ (4th floor sweeper unlocks at Level 3+)
      this.blockers = [
        { baseX: 326, baseY: 335, x: 326, y: 335, halfWidth: 16, halfHeight: 36, axis: "y", range: 86, speed: 1.85, phase: 0, minWave: 2 },
        { baseX: 634, baseY: 335, x: 634, y: 335, halfWidth: 16, halfHeight: 36, axis: "y", range: 86, speed: 1.85, phase: Math.PI, minWave: 2 },
        { baseX: 480, baseY: 178, x: 480, y: 178, halfWidth: 28, halfHeight: 14, axis: "x", range: 92, speed: 2.1, phase: 0.7, minWave: 2 },
        { baseX: 480, baseY: 444, x: 480, y: 444, halfWidth: 20, halfHeight: 20, axis: "x", range: 130, speed: 2.35, phase: 1.4, minWave: 3, isHazard: true },
      ];
      this._blockerTime = 0;

      this.stars = this._createStars(55);
      this.motes = this._createMotes(34);
      this.mistBands = [
        { x: 0, y: 430, speed: 12, width: 420, alpha: 0.9 },
        { x: 480, y: 444, speed: 18, width: 380, alpha: 0.7 },
        { x: 220, y: 416, speed: 9, width: 460, alpha: 0.6 },
      ];
    }

    get currentRealm() {
      return REALMS[this.realmIndex];
    }

    /** Cycle to the next fantasy battle realm. */
    cycleRealm() {
      this.realmIndex = (this.realmIndex + 1) % REALMS.length;
      return this.currentRealm;
    }

    _createStars(count) {
      const cfg = ElementSwitch.CONFIG;
      const stars = [];
      for (let i = 0; i < count; i += 1) {
        stars.push({
          x: Math.random() * cfg.canvasWidth,
          y: Math.random() * (cfg.floorY - 90),
          r: 0.7 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2,
          speed: 0.7 + Math.random() * 1.5,
        });
      }
      return stars;
    }

    _createMotes(count) {
      const cfg = ElementSwitch.CONFIG;
      const motes = [];
      for (let i = 0; i < count; i += 1) {
        motes.push({
          x: Math.random() * cfg.canvasWidth,
          y: Math.random() * cfg.floorY,
          r: 1.2 + Math.random() * 2.2,
          vy: -(10 + Math.random() * 20),
          swayAmp: 8 + Math.random() * 14,
          swaySpeed: 0.8 + Math.random() * 1.2,
          phase: Math.random() * Math.PI * 2,
        });
      }
      return motes;
    }

    /** Return active moving barriers + solid rock obstacles for the given wave. */
    getActiveObstacles(wave) {
      const list = [];
      for (const b of this.blockers) {
        if (wave >= b.minWave) {
          list.push(b);
        }
      }
      if (wave >= 2) {
        for (const r of this.rocks) {
          if (r.solid) {
            list.push({
              x: r.x + r.w / 2,
              y: r.y - r.h * 0.42,
              halfWidth: r.w * 0.42,
              halfHeight: r.h * 0.42,
              isRock: true,
            });
          }
        }
      }
      return list;
    }

    /** Animate background motes, mist bands, and Level 2+ moving barriers. */
    update(dt, wave = 1) {
      const cfg = ElementSwitch.CONFIG;
      if (wave >= 2) {
        this._blockerTime += dt;
        const speedScale = Math.min(1.35, 1 + (wave - 2) * 0.1);
        for (const b of this.blockers) {
          if (wave < b.minWave) continue;
          const offset = Math.sin(this._blockerTime * b.speed * speedScale + b.phase) * b.range;
          b.x = b.axis === "x" ? b.baseX + offset : b.baseX;
          b.y = b.axis === "y" ? b.baseY + offset : b.baseY;
        }
      }
      for (const m of this.motes) {
        m.y += m.vy * dt;
        m.phase += m.swaySpeed * dt;
        if (m.y < -10) {
          m.y = cfg.floorY + 6;
          m.x = Math.random() * cfg.canvasWidth;
        }
      }

      for (const band of this.mistBands) {
        band.x += band.speed * dt;
        if (band.x > cfg.canvasWidth + 120) {
          band.x = -band.width - 60;
        }
      }
    }

    /**
     * Render sky, celestial moon/portal, parallax mountains, distant citadel ruins, and god-rays.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ player: ElementSwitch.Player, elapsedTime: number }} state
     */
    renderBackground(ctx, state) {
      const cfg = ElementSwitch.CONFIG;
      const realm = this.currentRealm;
      const { player, elapsedTime } = state;
      const parallaxNorm = player.x / cfg.canvasWidth - 0.5;

      // 1. Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, cfg.floorY);
      sky.addColorStop(0, realm.skyStops[0]);
      sky.addColorStop(0.55, realm.skyStops[1]);
      sky.addColorStop(1, realm.skyStops[2]);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, cfg.canvasWidth, cfg.floorY);

      // 2. Twinkling stars
      for (const s of this.stars) {
        const alpha = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(elapsedTime * s.speed + s.phase));
        ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Celestial moon + mystic halo
      const moonX = 760 - parallaxNorm * 14;
      const moonY = 104;
      const halo = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 145);
      halo.addColorStop(0, realm.moonGlow);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 145, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.fillStyle = realm.moonColor;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = realm.skyStops[1];
      ctx.beginPath();
      ctx.arc(moonX + 12, moonY - 7, 29, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Diagonal light shafts (god-rays)
      this._renderLightRays(ctx, cfg, realm, elapsedTime);

      // 5. Parallax mountains & floating islands
      this._renderMountains(ctx, cfg, realm, parallaxNorm);
      this._renderDistantRuins(ctx, cfg, realm, parallaxNorm);

      // 6. Reactive elemental glow behind player
      const elem = player.currentElement;
      const aura = ctx.createRadialGradient(player.x, player.y, 18, player.x, player.y, 260);
      aura.addColorStop(0, elem.bgTint);
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, cfg.canvasWidth, cfg.floorY);
    }

    _renderLightRays(ctx, cfg, realm, elapsedTime) {
      ctx.save();
      const pulse = 0.85 + 0.15 * Math.sin(elapsedTime * 0.7);
      ctx.globalAlpha = pulse;
      const rays = [
        { x1: 680, w1: 70, x2: 430, w2: 185 },
        { x1: 790, w1: 55, x2: 610, w2: 155 },
        { x1: 540, w1: 48, x2: 260, w2: 145 },
      ];
      ctx.fillStyle = realm.rayColor;
      for (const ray of rays) {
        ctx.beginPath();
        ctx.moveTo(ray.x1, 0);
        ctx.lineTo(ray.x1 + ray.w1, 0);
        ctx.lineTo(ray.x2 + ray.w2, cfg.floorY);
        ctx.lineTo(ray.x2, cfg.floorY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _renderMountains(ctx, cfg, realm, parallaxNorm) {
      const farShift = -parallaxNorm * 18;
      const midShift = -parallaxNorm * 32;

      // Far jagged peaks
      ctx.fillStyle = realm.farMountain;
      ctx.beginPath();
      ctx.moveTo(-40, cfg.floorY);
      const farPts = [
        [-40, 340], [90, 220], [190, 290], [310, 185], [440, 275],
        [565, 195], [690, 285], [820, 205], [940, 275], [1020, 240],
      ];
      for (const [px, py] of farPts) {
        ctx.lineTo(px + farShift, py);
      }
      ctx.lineTo(cfg.canvasWidth + 40, cfg.floorY);
      ctx.closePath();
      ctx.fill();

      // Mid mountain ridge + floating rock islands
      ctx.fillStyle = realm.midMountain;
      ctx.beginPath();
      ctx.moveTo(-40, cfg.floorY);
      const midPts = [
        [-40, 390], [120, 305], [260, 365], [390, 290], [520, 360],
        [660, 280], [790, 355], [930, 300], [1020, 350],
      ];
      for (const [px, py] of midPts) {
        ctx.lineTo(px + midShift, py);
      }
      ctx.lineTo(cfg.canvasWidth + 40, cfg.floorY);
      ctx.closePath();
      ctx.fill();

      // Distant floating citadel isle
      const isleX = 180 + farShift * 1.1;
      const isleY = 148;
      ctx.beginPath();
      ctx.moveTo(isleX - 42, isleY);
      ctx.lineTo(isleX + 42, isleY);
      ctx.lineTo(isleX + 20, isleY + 28);
      ctx.lineTo(isleX - 4, isleY + 38);
      ctx.lineTo(isleX - 28, isleY + 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(isleX - 18, isleY - 26, 12, 26);
      ctx.fillRect(isleX + 4, isleY - 36, 14, 36);
    }

    _renderDistantRuins(ctx, cfg, realm, parallaxNorm) {
      const shift = -parallaxNorm * 26;
      ctx.save();
      ctx.fillStyle = realm.ruinColor;

      // Broken twin arch pillars in background
      ctx.fillRect(355 + shift, 265, 22, cfg.floorY - 265);
      ctx.fillRect(575 + shift, 265, 22, cfg.floorY - 265);
      ctx.beginPath();
      ctx.arc(476 + shift, 272, 118, Math.PI, Math.PI * 1.42);
      ctx.lineWidth = 14;
      ctx.strokeStyle = realm.ruinColor;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(476 + shift, 272, 118, Math.PI * 1.62, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Render mid/foreground arena architecture: floor, rune obelisks, rocks,
     * solid floating platforms, braziers, crystals, mist, and ambient lighting.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ player: ElementSwitch.Player, elapsedTime: number }} state
     */
    renderArena(ctx, state) {
      const cfg = ElementSwitch.CONFIG;
      const realm = this.currentRealm;
      const { player, elapsedTime, isTraining, wave = 1 } = state;
      const elem = player.currentElement;

      this._renderObelisks(ctx, realm, elem, elapsedTime);
      if (isTraining) {
        this._renderTrainingBeacons(ctx, cfg, elapsedTime);
      }
      this._renderFloor(ctx, cfg, realm, elem);
      this._renderPlatforms(ctx, realm, elem);
      if (!isTraining) {
        this._renderBlockers(ctx, realm, elem, wave);
      }
      this._renderRocks(ctx, realm);
      this._renderCrystals(ctx, realm, elem, elapsedTime);
      this._renderBraziers(ctx, realm, elapsedTime);
    }

    /** Render subtle elemental training shrines on the floor during Level 1. */
    _renderTrainingBeacons(ctx, cfg, elapsedTime) {
      const spots = [
        { x: 145, color: "#ff6d00", label: "[1] FIRE" },
        { x: 480, color: "#38bdf8", label: "[2] ICE" },
        { x: 815, color: "#facc15", label: "[3] VOLT" },
      ];
      const pulse = 0.7 + 0.3 * Math.sin(elapsedTime * 2.5);

      for (const s of spots) {
        ctx.save();
        const beam = ctx.createLinearGradient(s.x, cfg.floorY - 95, s.x, cfg.floorY);
        beam.addColorStop(0, "rgba(0, 0, 0, 0)");
        beam.addColorStop(1, s.color);
        ctx.globalAlpha = 0.14 * pulse;
        ctx.fillStyle = beam;
        ctx.fillRect(s.x - 18, cfg.floorY - 95, 36, 95);

        ctx.globalAlpha = 0.75;
        ctx.fillStyle = s.color;
        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(s.label, s.x, cfg.floorY - 12);
        ctx.restore();
      }
    }

    /**
     * Render foreground drifting mist, floating light motes, and subtle vignette.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ elapsedTime: number }} state
     */
    renderForegroundEffects(ctx, state) {
      const cfg = ElementSwitch.CONFIG;
      const realm = this.currentRealm;
      const { elapsedTime } = state;

      // Floating glowing motes
      for (const m of this.motes) {
        const mx = m.x + Math.sin(m.phase) * m.swayAmp;
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(elapsedTime * 2 + m.phase);
        ctx.fillStyle = realm.moteColor;
        ctx.shadowColor = realm.moteColor;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(mx, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ground mist drift
      for (const band of this.mistBands) {
        const grad = ctx.createRadialGradient(
          band.x + band.width / 2,
          band.y,
          20,
          band.x + band.width / 2,
          band.y,
          band.width / 2
        );
        grad.addColorStop(0, realm.mistColor);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.save();
        ctx.globalAlpha = band.alpha;
        ctx.fillStyle = grad;
        ctx.fillRect(band.x, band.y - 40, band.width, 80);
        ctx.restore();
      }

      // Soft cinematic vignette
      const vig = ctx.createRadialGradient(
        cfg.canvasWidth / 2,
        cfg.canvasHeight / 2,
        cfg.canvasWidth * 0.28,
        cfg.canvasWidth / 2,
        cfg.canvasHeight / 2,
        cfg.canvasWidth * 0.68
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(4, 6, 12, 0.52)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cfg.canvasWidth, cfg.canvasHeight);
    }

    _renderObelisks(ctx, realm, elem, elapsedTime) {
      const pulse = 0.55 + 0.45 * Math.sin(elapsedTime * 2.4);
      for (const ob of this.obelisks) {
        ctx.save();
        ctx.fillStyle = realm.rockDark;
        ctx.beginPath();
        ctx.moveTo(ob.x - ob.w / 2, ob.y);
        ctx.lineTo(ob.x - ob.w * 0.36, ob.y - ob.h + 14);
        ctx.lineTo(ob.x, ob.y - ob.h);
        ctx.lineTo(ob.x + ob.w * 0.36, ob.y - ob.h + 14);
        ctx.lineTo(ob.x + ob.w / 2, ob.y);
        ctx.closePath();
        ctx.fill();

        // Carved glowing rune strip reacting to player's active element
        ctx.strokeStyle = elem.color;
        ctx.shadowColor = elem.color;
        ctx.shadowBlur = 10;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ob.x, ob.y - ob.h + 22);
        ctx.lineTo(ob.x, ob.y - 24);
        ctx.moveTo(ob.x - 5, ob.y - ob.h + 38);
        ctx.lineTo(ob.x + 5, ob.y - ob.h + 46);
        ctx.moveTo(ob.x + 5, ob.y - ob.h + 56);
        ctx.lineTo(ob.x - 5, ob.y - ob.h + 64);
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderFloor(ctx, cfg, realm, elem) {
      ctx.save();
      const groundGrad = ctx.createLinearGradient(0, cfg.floorY, 0, cfg.canvasHeight);
      groundGrad.addColorStop(0, realm.floorTop);
      groundGrad.addColorStop(1, realm.floorBottom);
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, cfg.floorY, cfg.canvasWidth, cfg.canvasHeight - cfg.floorY);

      // Carved stone tile joints
      ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
      ctx.lineWidth = 1.5;
      for (let x = 32; x < cfg.canvasWidth; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, cfg.floorY);
        ctx.lineTo(x - 10, cfg.canvasHeight);
        ctx.stroke();
      }

      // Elemental horizon edge
      ctx.strokeStyle = elem.color;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = elem.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, cfg.floorY);
      ctx.lineTo(cfg.canvasWidth, cfg.floorY);
      ctx.stroke();
      ctx.restore();
    }

    _renderPlatforms(ctx, realm, elem) {
      for (const plat of this.platforms) {
        ctx.save();

        // Hanging chains on outer platforms
        if (plat.hasChains) {
          ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(plat.x + 18, 0);
          ctx.lineTo(plat.x + 18, plat.y);
          ctx.moveTo(plat.x + plat.width - 18, 0);
          ctx.lineTo(plat.x + plat.width - 18, plat.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Tapered stone underside
        ctx.fillStyle = realm.platformBody;
        ctx.beginPath();
        ctx.moveTo(plat.x, plat.y);
        ctx.lineTo(plat.x + plat.width, plat.y);
        ctx.lineTo(plat.x + plat.width - 14, plat.y + plat.height + 10);
        ctx.lineTo(plat.x + plat.width * 0.5, plat.y + plat.height + 16);
        ctx.lineTo(plat.x + 14, plat.y + plat.height + 10);
        ctx.closePath();
        ctx.fill();

        // Top stone slab
        ctx.fillStyle = realm.platformTop;
        ctx.fillRect(plat.x, plat.y, plat.width, 8);

        // Subtle glowing rune trim along platform top
        ctx.strokeStyle = elem.color;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(plat.x + 4, plat.y + 1);
        ctx.lineTo(plat.x + plat.width - 4, plat.y + 1);
        ctx.stroke();
        ctx.restore();
      }
    }

    /** Render moving rune monolith barriers active for the current wave. */
    _renderBlockers(ctx, realm, elem, wave = 2) {
      for (const b of this.blockers) {
        if (wave < b.minWave) continue;
        ctx.save();
        ctx.translate(b.x, b.y);

        const borderColor = b.isHazard ? "#f97316" : realm.accentGlow;
        ctx.fillStyle = realm.platformBody;
        ctx.strokeStyle = borderColor;
        ctx.shadowColor = borderColor;
        ctx.shadowBlur = b.isHazard ? 14 : 10;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-b.halfWidth, -b.halfHeight, b.halfWidth * 2, b.halfHeight * 2, 6);
        ctx.fill();
        ctx.stroke();

        // Inner pulsing rune core
        ctx.shadowBlur = 0;
        ctx.strokeStyle = b.isHazard ? "#fde047" : elem.color;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-b.halfWidth + 5, -b.halfHeight + 5, b.halfWidth * 2 - 10, b.halfHeight * 2 - 10, 3);
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderRocks(ctx, realm) {
      for (const rock of this.rocks) {
        ctx.save();
        ctx.fillStyle = realm.rockMid;
        ctx.beginPath();
        ctx.moveTo(rock.x, rock.y);
        rock.peaks.forEach((p, idx) => {
          const px = rock.x + rock.w * p;
          const py = rock.y - rock.h * (idx % 2 === 0 ? 0.78 : 1.0);
          ctx.lineTo(px, py);
        });
        ctx.lineTo(rock.x + rock.w, rock.y);
        ctx.closePath();
        ctx.fill();

        // Lit facet on left side
        ctx.fillStyle = realm.rockHighlight;
        ctx.beginPath();
        ctx.moveTo(rock.x, rock.y);
        ctx.lineTo(rock.x + rock.w * rock.peaks[0], rock.y - rock.h * 0.78);
        ctx.lineTo(rock.x + rock.w * 0.42, rock.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    _renderCrystals(ctx, realm, elem, elapsedTime) {
      const shimmer = 0.7 + 0.3 * Math.sin(elapsedTime * 3.0);
      for (const c of this.crystals) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.tilt);
        ctx.scale(c.scale, c.scale);

        ctx.shadowColor = realm.accentGlow;
        ctx.shadowBlur = 12 * shimmer;
        ctx.fillStyle = realm.accentGlow;
        ctx.globalAlpha = 0.85;

        // Center crystal shard
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(-3, -28);
        ctx.lineTo(2, -36);
        ctx.lineTo(8, -22);
        ctx.lineTo(6, 0);
        ctx.closePath();
        ctx.fill();

        // Secondary smaller shard tinted by active element
        ctx.fillStyle = elem.color;
        ctx.globalAlpha = 0.75 * shimmer;
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(11, -20);
        ctx.lineTo(16, -15);
        ctx.lineTo(11, 0);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }
    }

    _renderBraziers(ctx, realm, elapsedTime) {
      for (let i = 0; i < this.braziers.length; i += 1) {
        const b = this.braziers[i];
        const flicker = 0.85 + 0.15 * Math.sin(elapsedTime * 9 + i * 2.1);

        ctx.save();
        // Warm light pool
        const light = ctx.createRadialGradient(b.x, b.y - 24, 4, b.x, b.y - 24, 72 * flicker);
        light.addColorStop(0, "rgba(255, 168, 76, 0.34)");
        light.addColorStop(1, "rgba(255, 120, 40, 0)");
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(b.x, b.y - 24, 72 * flicker, 0, Math.PI * 2);
        ctx.fill();

        // Stone pedestal bowl
        ctx.fillStyle = realm.rockDark;
        ctx.fillRect(b.x - 6, b.y - 18, 12, 18);
        ctx.beginPath();
        ctx.moveTo(b.x - 13, b.y - 22);
        ctx.lineTo(b.x + 13, b.y - 22);
        ctx.lineTo(b.x + 8, b.y - 16);
        ctx.lineTo(b.x - 8, b.y - 16);
        ctx.closePath();
        ctx.fill();

        // Flickering flame core
        ctx.fillStyle = "#ff9800";
        ctx.beginPath();
        ctx.arc(b.x, b.y - 26, 7 * flicker, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fff3b0";
        ctx.beginPath();
        ctx.arc(b.x, b.y - 25, 3.8 * flicker, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  ElementSwitch.Environment = Environment;
})(window);
