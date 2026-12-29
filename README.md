# ElementSwitch

An HTML5 Canvas elemental action/switching game built phase by phase.

## Phase 1: Project Setup
- Created core `index.html`, `css/style.css`, and modular `js/` files (`config.js`, `assets.js`, `input.js`, `player.js`, `game.js`, `main.js`).
- Organized game assets under `assets/` (`images/`, `sprites/`, `audio/`) with SVG emblems for **Fire**, **Water**, **Earth**, and **Air**.
- Added basic playable orb movement (`A`/`D` or Left/Right), jumping (`W` or Up), and element switching (`1`–`4`, `Space`, `Q`/`E`, or HUD buttons).

## Phase 2: Game Screen & Rendering System
- Built a responsive 2D game screen in [index.html](index.html) and [css/style.css](css/style.css) that adapts smoothly to desktop, mobile, and fullscreen (`F` or fullscreen button) viewports while preserving a 16:9 stage.
- Extracted a dedicated `Renderer` in [js/renderer.js](js/renderer.js) with `ResizeObserver`, `devicePixelRatio` backing buffer scaling, uniform logical-to-device coordinate mapping (`960×540`), and a layered 2D pipeline (backdrop, ambient stars, parallax silhouettes, grid, elemental floor, player entities, and HUD overlay).
- Added pointer/touch movement controls on narrow and touch viewports via [js/input.js](js/input.js) and [js/main.js](js/main.js).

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
Start a local static server from the project root (or open `index.html` in a browser):
```bash
python -m http.server 5500
```
Then visit `http://localhost:5500`.
