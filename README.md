# ElementSwitch

An HTML5 Canvas elemental action/switching game built phase by phase.

## Phase 1: Project Setup
- Created core `index.html`, `css/style.css`, and modular `js/` files (`config.js`, `assets.js`, `input.js`, `player.js`, `game.js`, `main.js`).
- Organized game assets under `assets/` (`images/`, `sprites/`, `audio/`).

## Phase 2: Game Screen & Rendering System
- Built a responsive 2D game screen in [index.html](index.html) and [css/style.css](css/style.css) that adapts smoothly to desktop, mobile, and fullscreen (`F` or fullscreen button) viewports while preserving a 16:9 stage.
- Extracted a dedicated `Renderer` in [js/renderer.js](js/renderer.js) with `ResizeObserver`, `devicePixelRatio` backing buffer scaling, uniform logical-to-device coordinate mapping (`960×540`), and a layered 2D pipeline.

## Phase 3: Fantasy Battle Background Design
- Added [js/environment.js](js/environment.js) featuring two switchable fantasy battle arenas (**Obsidian Sanctum** and **Astral Ruins**, toggleable with `R` or the Realm button).
- Added solid elevated battleground platforms, faceted rock formations, carved rune obelisks, crystal clusters, flickering braziers, light rays, motes, mist, and vignette.

## Phase 4: Player Creation & Animations
- Created an articulated 2D elemental character in [js/player.js](js/player.js) with **idle**, **walking**, **jumping**, and **attacking** animations.
- Supported full **WASD** (`W`/`A`/`S`/`D`) and **Arrow-key** movement alongside attack (`J`/`K`/`Z`/`X`/`Enter`/Canvas click/mobile `⚔` button).

## Phase 5: Element Switching
- Added the 3 core elements — **Fire** (`1`), **Ice** (`2`), and **Lightning** (`3`) — with custom SVG emblems ([fire.svg](assets/images/fire.svg), [ice.svg](assets/images/ice.svg), [lightning.svg](assets/images/lightning.svg)) and distinct elemental slash visuals (**Blaze Slash**, **Frost Cleave**, **Volt Strike**).
- Wired keys `1`, `2`, and `3` (plus `Numpad1`–`3`, `Space`, `Q`/`E`, and HUD buttons) for instant element switching in [js/game.js](js/game.js).
- Displayed the selected element and `[1]` `[2]` `[3]` switcher slots in both the in-canvas game HUD ([js/renderer.js](js/renderer.js)) and top/bottom UI bars ([index.html](index.html), [js/main.js](js/main.js)).

## Phase 6: Enemy System
- Created three distinct elemental enemies in [js/enemy.js](js/enemy.js):
  - **Ember Brute** (Fire) — Weak to **Ice (`[2]`)**
  - **Frost Wraith** (Ice) — Weak to **Lightning (`[3]`)**
  - **Storm Stalker** (Lightning) — Weak to **Fire (`[1]`)**
- Implemented elemental damage multipliers (`2×` on weakness, `0.5×` on matching resistance, `1×` neutral), floating damage popups, knockback, and wave respawning.
- Rendered live **HP bars** and **weakness badges** (with matching element icon and hotkey) directly above every enemy, glowing when the player selects the countering element.

## Phase 7: Attack System
- Added [js/projectiles.js](js/projectiles.js) with Fire, Ice, and Lightning projectile attacks:
  - **Fireball** (arcing blaze with AoE splash damage)
  - **Frost Lance** (fast ice shard that chills/slows enemies)
  - **Volt Bolt** (high-velocity crackling lightning spear)
- Implemented 3 distinct attack controls via keyboard:
  - `J` / `Z` / `Enter`: Melee Elemental Slash
  - `K` / `X` (or Right-Click): Elemental Projectile Shot
  - `L` / `C` (or `Shift+Click`): Elemental Special Burst (**Meteor Volley**, **Glacier Fan**, or piercing **Storm Surge**)

## Phase 8: Health and Damage System
- Added a full player health system (`100 HP`, invulnerability frames, knockback, wave-clear healing, and Defeated/Restart flow) in [js/player.js](js/player.js) and [js/game.js](js/game.js).
- Added enemy contact damage alongside the `2×` weakness bonus damage (`WEAK!`) and `0.5×` resistance system in [js/enemy.js](js/enemy.js).
- Added smooth trailing damage-drain health bars for both the player and all enemies, micro screen-shake, red edge damage vignette, hit-flashes, and floating damage popups in [js/renderer.js](js/renderer.js).

## Phase 9: Collision System
- Added centralized [js/collision.js](js/collision.js) (`CollisionSystem`) for exact circle-vs-AABB projectile detection, player-vs-enemy contact & separation, and enemy-vs-enemy anti-overlap separation.
- Enforced strict arena wall, ceiling, floor, and solid platform boundary collisions for players, enemies, and projectiles.
- Guarded against incorrect attacks (dead-state locks, attack-overlap locks, backward melee hit prevention, and duplicate/post-impact projectile hits) in [js/player.js](js/player.js) and [js/collision.js](js/collision.js).

## Phase 10: HUD, Score & Challenge Timer
- Added scoring (`+25` weakness bonus hits, `+100` enemy defeat, `+150` challenge clear + time bonus) and persistent Best Score (`localStorage`) in [js/enemy.js](js/enemy.js).
- Added Challenge Level countdown timers (starting at `45s`, scaling down on higher levels) with level-clear celebration banners and `TIME'S UP!` timeout handling.
- Expanded the In-Canvas HUD ([js/renderer.js](js/renderer.js)) and HTML Top Bar ([index.html](index.html), [js/main.js](js/main.js)) to display **Player Health**, **Enemy Health Roster**, **Selected Element**, **Score**, **Defeated Enemies**, and the **Challenge Countdown Timer**.

## Phase 11: Level 1 — Elemental Training
- Turned Level 1 into a beginner-friendly **Elemental Training Arena** ([js/enemy.js](js/enemy.js), [js/environment.js](js/environment.js), [js/renderer.js](js/renderer.js)) with a `90s` training timer, floor training beacons (`[1] FIRE`, `[2] ICE`, `[3] VOLT`), slower/gentler basic enemies (`5` contact damage, `50–60 HP`), dynamic guidance prompts, and a 3-element mastery checklist before advancing into Level 2+ Challenge waves.

## Phase 12: Level 1 Progression & Victory Screen
- Added a **Level 1 Victory & Completion Screen** ([index.html](index.html), [css/style.css](css/style.css), [js/main.js](js/main.js)) displaying **Final Score**, **Defeated Enemies**, and **Best Score** upon completing Level 1.
- Added persistent **Level 2 Unlock** progression (`localStorage`) with a top-bar `Lvl 2` status button (`🔒 Lvl 2` → `🔓 Play Lvl 2`).
- Added interactive **Replay Level 1** (`↻ Replay Level 1` / `R`) and **Next Level** (`▶ Next Level (Lvl 2)` / `Enter`) buttons in [js/game.js](js/game.js) and [js/enemy.js](js/enemy.js).

## Phase 13: Level 2 — Element Challenges
- Upgraded Level 2+ into **Element Challenges** ([js/enemy.js](js/enemy.js), [js/environment.js](js/environment.js), [js/collision.js](js/collision.js)) with faster enemies (`1.45×`–`1.85×` speed), an active `45s` challenge countdown timer, and **3 moving rune monolith blockers** that obstruct movement and intercept projectiles.
- Enforced **correct element switching** in Level 2+: enemies carry elemental shields that deflect wrong-element attacks (`0` damage + `USE [X] ELEMENT!` prompt), requiring the player to switch to each enemy's weakness (`[1]` / `[2]` / `[3]`) to break shields and defeat them.

## Phase 14: Advanced Obstacles & Enemy AI
- Upgraded obstacles in [js/environment.js](js/environment.js) and [js/collision.js](js/collision.js) with solid flanking rock cover, speed-scaled moving rune barriers, a Level 3+ floor sweeper hazard barrier, and enemy-projectile cover collisions.
- Implemented telegraphed player-aware Enemy AI in [js/enemy.js](js/enemy.js) (`patrol` → `telegraph` → `attack`):
  - **Ember Brute**: Tracks nearby players and executes a telegraphed **Magma Lunge**.
  - **Frost Wraith**: Fires aimed **Frost Bolts** that can be dodged or blocked using platforms, rocks, and moving barriers.
  - **Storm Stalker**: Executes rapid telegraphed **Volt Dashes**.

## Phases 15 & 16: Level 3 Boss Battle (Elemental Archon)
- Added [js/boss.js](js/boss.js) featuring the **Elemental Archon** boss (`450 HP`, `60s` limited-time battle).
- Implemented **dynamic element & weakness shifting** every `8.5s` and at `66%` / `33%` HP thresholds (**Pyro** → weak to Ice `[2]`, **Cryo** → weak to Lightning `[3]`, **Volt** → weak to Fire `[1]`).
- Implemented **4 Boss attack patterns & specials**: **Elemental Fan Barrage**, **Sky Drop Warning Beams**, **Titan Charge**, and **Phase-Shift Radial Nova**.
- Added a dedicated bottom-center **Boss Health & Changing Weakness HUD Bar** in [js/renderer.js](js/renderer.js), overhead weakness badges, and a **Boss Defeated Victory Screen** with Replay Boss & New Run controls.

## Phase 17: Win & Loss System
- Unified **victory conditions across all 3 levels** (Level 1 Training, Level 2 Element Challenges, and Level 3 Elemental Archon Boss) in [js/enemy.js](js/enemy.js) and [js/game.js](js/game.js).
- Added explicit **game-over conditions** for both **Player Health (`0 HP`)** and **Countdown Timer (`0:00`)**.
- Built unified interactive **Victory & Defeat screens** ([index.html](index.html), [css/style.css](css/style.css), [js/main.js](js/main.js)) displaying outcome reason, Final Score, Defeated Enemies, Best Score, **Retry Level**, and **Next Level** / **Back to Level 1** buttons.

## Phase 18: Main Menu, Level Selection & Sound Settings
- Added an interactive **Main Menu** ([index.html](index.html), [css/style.css](css/style.css), [js/main.js](js/main.js)) with **Play / Resume**, **Level Select**, **Instructions**, **Sound & Settings**, and **Restart Level** options (`Esc` toggles Menu).
- Enforced **completion-based level unlocking** (`Level 1` → `Level 2` → `Level 3 Boss`) with persistent `localStorage` unlocks and a **Reset Progress** option.
- Added [js/audio.js](js/audio.js) (`SoundManager`) using the Web Audio API for elemental switches, attacks, hits, victory, and defeat sound effects with Mute & Volume controls.

## Phase 19: Sound & Visual Effects
- Added adaptive **procedural background music** (Menu, Battle, and Boss Battle themes) alongside dedicated Special Attack (`playSpecial`) and Boss Attack (`playBossAttack`) sound effects in [js/audio.js](js/audio.js), plus independent **Sound** (`🔊`/`🔇`) and **Music** (`🎵`/`🔕`) ON/OFF controls in the top bar and Settings.
- Improved **elemental animations & VFX** in [js/player.js](js/player.js) and [js/projectiles.js](js/projectiles.js) (double-ring element switch flash, Fire embers, orbiting Ice diamonds, crackling Lightning arcs, and flickering projectile trails).
- Added **enemy damage & Boss attack VFX** in [js/enemy.js](js/enemy.js) and [js/boss.js](js/boss.js) (expanding elemental impact rings, directional hit-sparks, frost-chill ground rings, and Titan Charge afterimage trails).

## Project Structure
```text
ElementSwitch/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── config.js
│   ├── assets.js
│   ├── audio.js
│   ├── input.js
│   ├── environment.js
│   ├── collision.js
│   ├── projectiles.js
│   ├── boss.js
│   ├── enemy.js
│   ├── player.js
│   ├── renderer.js
│   ├── game.js
│   └── main.js
└── assets/
    ├── images/
    │   ├── fire.svg
    │   ├── ice.svg
    │   └── lightning.svg
    ├── sprites/
    └── audio/
```

## Running Locally
Start a local static server from the project root:
```bash
python -m http.server 5500
```
Then visit `http://localhost:5500`.
