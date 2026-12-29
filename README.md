# ElementSwitch

An HTML5 Canvas 2D fantasy action game built around rapid **Element Switching** between **Fire**, **Ice**, and **Lightning**, featuring a responsive game screen, animated character combat, telegraphed enemy AI, moving obstacles, a 3-phase shifting Boss battle, and procedural Web Audio music & sound effects.

---

## How to Play

### Running Locally
Start any static HTTP server from the project root (or open `index.html` in a modern browser):
```bash
python -m http.server 5500
```
Then open `http://localhost:5500`.

### Controls
| Action | Keyboard | Mouse / Touch |
| --- | --- | --- |
| Move Left / Right | `A` / `D` or `◀` / `▶` | Touch `◀` / `▶` |
| Jump | `W` or `▲` | Touch `▲` |
| Drop Through Platform | `S` or `▼` | Touch `▼` |
| Switch Element | `1` (Fire), `2` (Ice), `3` (Lightning), `Space`, `Q` / `E` | HUD Element Buttons |
| Melee Elemental Slash | `J`, `Z`, or `Enter` | Left-Click Canvas / `⚔` |
| Elemental Projectile | `K` or `X` | Right-Click Canvas / `✦` |
| Elemental Special Burst | `L` or `C` | `Shift + Click` / `★` |
| Switch Fantasy Realm | `R` | Top-bar **Realm** button |
| Fullscreen | `F` | Top-bar `⛶` button |
| Main Menu / Pause | `Esc` | Top-bar `🏠 Menu` button |

---

## Elemental Weakness System
Match your active element to each enemy's overhead **WEAK** indicator to deal **2× bonus damage** and break Level 2/3 elemental shields:

| Active Element | Key | Strong Against (2×) | Special Effect / Attack |
| --- | --- | --- | --- |
| **Fire** | `1` | **Storm Stalker** (Lightning) | **Fireball** (splash damage) & **Meteor Volley** |
| **Ice** | `2` | **Ember Brute** (Fire) | **Frost Lance** (chills & slows enemies) & **Glacier Fan** |
| **Lightning** | `3` | **Frost Wraith** (Ice) | **Volt Bolt** (high speed) & **Storm Surge** (piercing) |

---

## Game Progression (3 Levels)
1. **Level 1 — Elemental Training (`90s`)**: Beginner-friendly training arena with floor beacons, gentle basic enemies, dynamic guidance prompts, and a 3-element mastery checklist. Completing Level 1 unlocks Level 2.
2. **Level 2 — Element Challenges (`45s`)**: Faster AI enemies with telegraphed attacks (**Magma Lunge**, aimed **Frost Bolts**, **Volt Dash**), moving rune barriers, solid rock cover, and weakness-required shields. Completing Level 2 unlocks Level 3.
3. **Level 3 — Boss Battle: Elemental Archon (`60s`)**: A multi-pattern Boss (`450 HP`) that shifts its element and weakness every `8.5s` and at `66%` / `33%` HP thresholds, unleashing **Elemental Fan Barrages**, **Sky Drop Warning Beams**, **Titan Charges**, and **Phase-Shift Radial Novas**.

---

## Features & Architecture (Phases 1–20)
- **Responsive 2D Rendering (`js/renderer.js`)**: `ResizeObserver` + `devicePixelRatio` backing buffer scaling, uniform `960×540` logical coordinate mapping, and layered rendering with screen shake & damage vignettes.
- **Fantasy Environments (`js/environment.js`)**: Two switchable battle realms (**Obsidian Sanctum** and **Astral Ruins**) with solid platforms, rocks, obelisks, crystals, braziers, light rays, and moving barriers.
- **Centralized Collision Engine (`js/collision.js`)**: Arena boundary clamping, platform landings, moving barrier/rock obstacle collisions, anti-overlap entity separation, and forward melee/projectile validation.
- **Audio Engine (`js/audio.js`)**: Procedural Web Audio API sound effects and adaptive Menu/Battle/Boss background music with independent Sound (`🔊`/`🔇`), Music (`🎵`/`🔕`), and Volume controls.
- **Performance Optimizations**: Cached DOM HUD dirty-checking, precomputed element lookup maps, batched canvas particle rendering, and `window.blur` input cleanup.

## Project Structure
```text
ElementSwitch/
├── index.html
├── README.md
├── .gitignore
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
