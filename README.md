# ElementSwitch

An HTML5 Canvas elemental action/switching game built phase by phase.

## Phase 1: Project Setup
- Created core `index.html`, `css/style.css`, and modular `js/` files (`config.js`, `assets.js`, `input.js`, `player.js`, `game.js`, `main.js`).
- Organized game assets under `assets/` (`images/`, `sprites/`, `audio/`) with SVG emblems for **Fire**, **Water**, **Earth**, and **Air**.
- Added basic playable orb movement (`A`/`D` or Left/Right), jumping (`W` or Up), and element switching (`1`–`4`, `Space`, `Q`/`E`, or HUD buttons).

## Phase 2: Game Screen & Rendering System
- Built a responsive 2D game screen in [index.html](index.html) and [css/style.css](css/style.css) that adapts smoothly to desktop, mobile, and fullscreen (`F` or fullscreen button) viewports while preserving a 16:9 stage.
- Extracted a dedicated `Renderer` in [js/renderer.js](js/renderer.js) with `ResizeObserver`, `devicePixelRatio` backing buffer scaling, uniform logical-to-device coordinate mapping (`960×540`), and a layered 2D pipeline.
- Added pointer/touch movement controls on narrow and touch viewports via [js/input.js](js/input.js) and [js/main.js](js/main.js).

## Phase 3: Fantasy Battle Background Design
- Added [js/environment.js](js/environment.js) featuring two switchable fantasy battle arenas (**Obsidian Sanctum** and **Astral Ruins**, toggleable with `R` or the Realm button).
- Added solid elevated battleground platforms with hanging chains and rune trim, faceted rock formations, carved rune obelisks, crystal clusters, and flickering braziers.
- Added platform landing and drop-through (`S` / `▼`) physics plus dynamic platform/floor shadow projection in [js/player.js](js/player.js).
- Added atmospheric sky gradients, crescent moon halo, parallax mountains & floating citadel isle, diagonal light rays, flickering brazier light pools, rising luminous motes, drifting ground mist, and a soft vignette.

## Phase 4: Player Creation & Animations
- Created an articulated 2D elemental character in [js/player.js](js/player.js) with flowing cloak, legs/boots, elemental-crested torso, hooded visor head, and an elemental staff/blade.
- Implemented state-driven **idle**, **walking** (stride cycle + body bob + footfall dust), **jumping**, and **attacking** (3-stage swing + forward lunge + elemental slash crescent & spark burst) animations.
- Supported full **WASD** (`W`/`A`/`S`/`D`) and **Arrow-key** movement alongside attack (`J`/`K`/`Z`/`X`/`Enter`/Canvas click/mobile `⚔` button).

## Project Structure
```text
ElementSwitch/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── config.js
│   ├── assets.js
│   ├── input.js
│   ├── environment.js
│   ├── player.js
│   ├── renderer.js
│   ├── game.js
│   └── main.js
└── assets/
    ├── images/
    │   ├── fire.svg
    │   ├── water.svg
    │   ├── earth.svg
    │   └── air.svg
    ├── sprites/
    └── audio/
```

## Running Locally
Start a local static server from the project root:
```bash
python -m http.server 5500
```
Then visit `http://localhost:5500`.
