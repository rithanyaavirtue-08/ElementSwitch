(function (global) {
  "use strict";

  const ElementSwitch = (global.ElementSwitch = global.ElementSwitch || {});

  /**
   * Centralized 2D collision detection and resolution system for:
   * - Arena wall, ceiling, floor, and platform boundaries
   * - Player vs Enemy collision + anti-overlap separation
   * - Enemy vs Enemy anti-overlap separation
   * - Melee slash & Projectile hit validation
   */
  class CollisionSystem {
    /**
     * Exact circle-vs-centered-AABB intersection test.
     * @param {number} cx
     * @param {number} cy
     * @param {number} radius
     * @param {{ x: number, y: number, halfWidth: number, halfHeight: number }} box
     * @returns {boolean}
     */
    circleIntersectsBox(cx, cy, radius, box) {
      const closestX = Math.max(box.x - box.halfWidth, Math.min(cx, box.x + box.halfWidth));
      const closestY = Math.max(box.y - box.halfHeight, Math.min(cy, box.y + box.halfHeight));
      const dx = cx - closestX;
      const dy = cy - closestY;
      return dx * dx + dy * dy <= radius * radius;
    }

    /**
     * Centered-AABB overlap test between two entities.
     * @param {{ x: number, y: number, halfWidth: number, halfHeight: number }} a
     * @param {{ x: number, y: number, halfWidth: number, halfHeight: number }} b
     * @returns {boolean}
     */
    boxesOverlap(a, b) {
      return (
        Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth &&
        Math.abs(a.y - b.y) < a.halfHeight + b.halfHeight
      );
    }

    /**
     * Clamp an entity strictly within arena walls, ceiling, and floor.
     * @param {{ x: number, y: number, halfWidth: number, halfHeight: number, vx?: number, vy?: number }} entity
     */
    clampToArena(entity) {
      const cfg = ElementSwitch.CONFIG;

      if (entity.x - entity.halfWidth < 0) {
        entity.x = entity.halfWidth;
        if (entity.vx && entity.vx < 0) entity.vx = 0;
      } else if (entity.x + entity.halfWidth > cfg.canvasWidth) {
        entity.x = cfg.canvasWidth - entity.halfWidth;
        if (entity.vx && entity.vx > 0) entity.vx = 0;
      }

      if (entity.y - entity.halfHeight < 0) {
        entity.y = entity.halfHeight;
        if (entity.vy && entity.vy < 0) entity.vy = 0;
      } else if (entity.y + entity.halfHeight > cfg.floorY) {
        entity.y = cfg.floorY - entity.halfHeight;
        if (entity.vy && entity.vy > 0) entity.vy = 0;
      }
    }

    /**
     * Prevent living enemies from stacking/overlapping one another.
     * @param {Array<ElementSwitch.Enemy>} enemies
     */
    resolveEnemySeparation(enemies) {
      for (let i = 0; i < enemies.length; i += 1) {
        const a = enemies[i];
        if (!a.alive) continue;

        for (let j = i + 1; j < enemies.length; j += 1) {
          const b = enemies[j];
          if (!b.alive) continue;

          if (Math.abs(a.y - b.y) >= a.halfHeight + b.halfHeight) continue;

          const overlapX = a.halfWidth + b.halfWidth - Math.abs(a.x - b.x);
          if (overlapX > 0) {
            const push = overlapX * 0.5;
            const dir = a.x <= b.x ? -1 : 1;
            a.x = Math.max(a.patrolMinX, Math.min(a.patrolMaxX, a.x + dir * push));
            b.x = Math.max(b.patrolMinX, Math.min(b.patrolMaxX, b.x - dir * push));
          }
        }
      }
    }

    /**
     * Detect player-vs-enemy contact, separate overlapping bodies, and apply contact damage.
     * @param {ElementSwitch.Player} player
     * @param {Array<ElementSwitch.Enemy>} enemies
     * @param {(enemy: ElementSwitch.Enemy, knockDir: number) => void} onContactDamage
     */
    resolvePlayerEnemyCollisions(player, enemies, onContactDamage) {
      if (!player || !player.alive) return;

      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        if (!this.boxesOverlap(player, enemy)) continue;

        // Separate overlapping bodies horizontally along shallowest push vector
        const overlapX = player.halfWidth + enemy.halfWidth - Math.abs(player.x - enemy.x);
        const overlapY = player.halfHeight + enemy.halfHeight - Math.abs(player.y - enemy.y);

        if (overlapX > 0 && overlapY > 4) {
          const pushDir = player.x >= enemy.x ? 1 : -1;
          player.x += pushDir * overlapX * 0.75;
          enemy.x = Math.max(
            enemy.patrolMinX,
            Math.min(enemy.patrolMaxX, enemy.x - pushDir * overlapX * 0.25)
          );
          this.clampToArena(player);
        }

        // Apply contact damage only when player is vulnerable
        if (player.invulnTimer <= 0 && typeof onContactDamage === "function") {
          const knockDir = player.x >= enemy.x ? 1 : -1;
          onContactDamage(enemy, knockDir);
        }
      }
    }

    /**
     * Validate and resolve forward melee slash hits (prevents dead/backward/duplicate hits).
     * @param {ElementSwitch.Player} player
     * @param {object} attackHitbox
     * @param {Array<ElementSwitch.Enemy>} enemies
     * @param {(enemy: ElementSwitch.Enemy, damage: number, elementId: string, knockDir: number) => void} onHit
     */
    resolveMeleeHits(player, attackHitbox, enemies, onHit) {
      if (!player || !player.alive || !attackHitbox || !attackHitbox.active) return;

      const hitboxBox = {
        x: attackHitbox.x,
        y: attackHitbox.y,
        halfWidth: attackHitbox.width / 2,
        halfHeight: attackHitbox.height / 2,
      };

      for (const enemy of enemies) {
        if (!enemy.alive || enemy.lastHitAttackId === attackHitbox.attackId) continue;

        // Prevent incorrect hits against enemies standing strictly behind the player
        const relX = (enemy.x - player.x) * player.facing;
        if (relX < -12) continue;

        if (this.boxesOverlap(enemy, hitboxBox)) {
          enemy.lastHitAttackId = attackHitbox.attackId;
          onHit(enemy, 25, attackHitbox.elementId, attackHitbox.facing);
        }
      }
    }

    /**
     * Resolve collisions between the player, projectiles, and moving barriers / solid rock obstacles.
     * @param {ElementSwitch.Player} player
     * @param {ElementSwitch.ProjectileManager} projectileManager
     * @param {Array<object>} blockers
     * @param {(blocker: object, knockDir: number) => void} [onHazardTouch]
     */
    resolveBlockerCollisions(player, projectileManager, blockers, onHazardTouch = null) {
      if (!blockers || blockers.length === 0) return;

      if (player && player.alive) {
        for (const b of blockers) {
          if (!this.boxesOverlap(player, b)) continue;

          const overlapX = player.halfWidth + b.halfWidth - Math.abs(player.x - b.x);
          const overlapY = player.halfHeight + b.halfHeight - Math.abs(player.y - b.y);

          if (overlapX < overlapY) {
            const pushDir = player.x < b.x ? -1 : 1;
            player.x += pushDir * overlapX;
            if ((pushDir < 0 && player.vx > 0) || (pushDir > 0 && player.vx < 0)) {
              player.vx = 0;
            }
          } else {
            const pushDir = player.y < b.y ? -1 : 1;
            player.y += pushDir * overlapY;
            if (pushDir < 0 && player.vy >= 0) {
              player.vy = 0;
              player.grounded = true;
            } else if (pushDir > 0 && player.vy < 0) {
              player.vy = 0;
            }
          }
          this.clampToArena(player);

          if (b.isHazard && player.invulnTimer <= 0 && typeof onHazardTouch === "function") {
            onHazardTouch(b, player.x >= b.x ? 1 : -1);
          }
        }
      }

      if (projectileManager) {
        for (const proj of projectileManager.projectiles) {
          if (!proj.alive) continue;
          for (const b of blockers) {
            if (this.circleIntersectsBox(proj.x, proj.y, proj.radius, b)) {
              projectileManager.spawnImpactBurst(proj.x, proj.y, proj.color, 8);
              proj.alive = false;
              break;
            }
          }
        }
      }
    }

    /**
     * Resolve enemy projectile collisions against arena boundaries, platforms, obstacles, and player.
     */
    resolveEnemyProjectiles(enemyProjectiles, player, platforms, blockers, onPlayerHit) {
      if (!enemyProjectiles || enemyProjectiles.length === 0) return;
      const cfg = ElementSwitch.CONFIG;

      for (const ep of enemyProjectiles) {
        if (!ep.alive) continue;

        if (
          ep.x - ep.radius <= 0 ||
          ep.x + ep.radius >= cfg.canvasWidth ||
          ep.y - ep.radius <= 0 ||
          ep.y + ep.radius >= cfg.floorY
        ) {
          ep.alive = false;
          continue;
        }

        let blocked = false;
        for (const b of blockers || []) {
          if (this.circleIntersectsBox(ep.x, ep.y, ep.radius, b)) {
            ep.alive = false;
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        for (const plat of platforms || []) {
          const withinX = ep.x + ep.radius * 0.5 >= plat.x && ep.x - ep.radius * 0.5 <= plat.x + plat.width;
          const hitsSlab = ep.y + ep.radius >= plat.y && ep.y - ep.radius <= plat.y + 10;
          if (withinX && hitsSlab) {
            ep.alive = false;
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        if (player && player.alive && this.circleIntersectsBox(ep.x, ep.y, ep.radius, player)) {
          ep.alive = false;
          if (typeof onPlayerHit === "function") {
            onPlayerHit(ep, ep.vx >= 0 ? 1 : -1);
          }
        }
      }
    }

    /**
     * Detect projectile hits against arena boundaries, solid platforms, and enemies.
     * @param {ElementSwitch.ProjectileManager} projectileManager
     * @param {Array<ElementSwitch.Enemy>} enemies
     * @param {Array<{ x: number, y: number, width: number, height: number }>} platforms
     * @param {(enemy: ElementSwitch.Enemy, damage: number, elementId: string, knockDir: number) => void} onHit
     */
    resolveProjectileCollisions(projectileManager, enemies, platforms, onHit) {
      if (!projectileManager) return;
      const cfg = ElementSwitch.CONFIG;

      for (const proj of projectileManager.projectiles) {
        if (!proj.alive) continue;

        // 1. Arena wall, ceiling, and floor boundary collisions
        const hitLeft = proj.x - proj.radius <= 0;
        const hitRight = proj.x + proj.radius >= cfg.canvasWidth;
        const hitCeiling = proj.y - proj.radius <= 0;
        const hitFloor = proj.y + proj.radius >= cfg.floorY;

        if (hitLeft || hitRight || hitCeiling || hitFloor) {
          proj.x = Math.max(proj.radius, Math.min(cfg.canvasWidth - proj.radius, proj.x));
          proj.y = Math.max(proj.radius, Math.min(cfg.floorY - proj.radius, proj.y));
          projectileManager.spawnImpactBurst(proj.x, proj.y, proj.color, 8);
          proj.alive = false;
          continue;
        }

        // 2. Solid platform surface collision for downward/arcing projectiles
        let hitPlatform = false;
        if (proj.vy > 0) {
          for (const plat of platforms) {
            const withinX = proj.x + proj.radius * 0.5 >= plat.x && proj.x - proj.radius * 0.5 <= plat.x + plat.width;
            const hitsTop = proj.y + proj.radius >= plat.y && proj.y - proj.radius <= plat.y + 10;
            if (withinX && hitsTop) {
              projectileManager.spawnImpactBurst(proj.x, plat.y, proj.color, 8);
              proj.alive = false;
              hitPlatform = true;
              break;
            }
          }
        }
        if (hitPlatform) continue;

        // 3. Enemy circle-vs-AABB hit detection
        for (const enemy of enemies) {
          if (!enemy.alive || proj.hitEnemyIds.has(enemy.id)) continue;
          if (!this.circleIntersectsBox(proj.x, proj.y, proj.radius, enemy)) continue;

          proj.hitEnemyIds.add(enemy.id);
          onHit(enemy, proj.damage, proj.elementId, proj.facing);
          projectileManager.spawnImpactBurst(proj.x, proj.y, proj.color, 10);

          // Fireball AoE splash radius
          if (proj.splashRadius > 0) {
            for (const other of enemies) {
              if (!other.alive || other.id === enemy.id) continue;
              const dist = Math.hypot(other.x - proj.x, other.y - proj.y);
              if (dist <= proj.splashRadius + other.halfWidth) {
                onHit(other, Math.round(proj.damage * 0.6), proj.elementId, proj.facing);
              }
            }
          }

          if (!proj.pierce) {
            proj.alive = false;
            break;
          }
        }
      }
    }
  }

  ElementSwitch.CollisionSystem = CollisionSystem;
})(window);
