# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris on HTML5 Canvas. No dependencies, no `package.json`, no build step, no tests, no linter. The UI text and README are in Spanish; keep user-facing strings in Spanish.

## Running

Open `index.html` directly (`start index.html` on Windows), or serve the folder statically:

```bash
python -m http.server 8000   # then http://localhost:8000
npx serve .
```

## Architecture

Files: `index.html` (DOM: `#board` canvas, side panel with `#score`/`#lines`/`#level`/`#next-canvas`/`#skin-select`/`#theme-toggle`, and `#overlay` used for both pause and game over), `style.css`, `skins/*.js` (one plain script per skin, see **Skins** below) and `game.js` (all logic). All are plain non-module scripts at the end of `<body>`: the `skins/` files first, `game.js` last.

`game.js` key points:

- **State** is module-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `dropAccum`, `animId`, ...). `init()` resets all of them and is also the restart button handler.
- **Board** is a `ROWS × COLS` matrix; each cell is `0` or a piece type index 1–7. Piece shapes in `PIECES` store their own type index as the cell value, so the same number indexes into `COLORS` for rendering — `merge()` copies those values straight into the board.
- **Pieces** are `{ type, shape, x, y }`; `shape` is a copied matrix rotated in place via `rotateCW` (transpose + reverse). `tryRotate` applies simple horizontal kicks `[0, -1, 1, -2, 2]` (not SRS).
- **`collide(shape, ox, oy)`** is the single collision check used for movement, rotation, gravity, ghost projection (`ghostY`) and game-over detection. Cells with `y < 0` are allowed.
- **Lock flow**: `lockPiece()` → `merge()` → `clearLines()` (updates lines/score/level/`dropInterval`) → `spawn()` (promotes `next`, generates a new one, calls `endGame()` if the new piece collides, redraws the preview).
- **Loop**: `requestAnimationFrame`-driven `loop(ts)` accumulates `dt` into `dropAccum` and applies gravity when it exceeds `dropInterval`; it redraws the whole board every frame. Pause/game over stop the loop via `cancelAnimationFrame(animId)`; resuming restarts it.
- **Power-ups**: cell value `8` (`WILD`) is a wildcard and `9–13` are power-up cells (`POWERUP_BASE + index` into `POWERUPS`); all have entries in every skin palette, and `drawBlock` overlays their icon. `spawn()` gets the next piece from `makeNext()`, which returns a 1×1 power-up piece (`{ type: 0, powerup, shape: [[9+i]] }`) once per `POWERUP_EVERY` lines (tracked by `powerUpsGiven`). `lockPiece()` calls `applyPowerUp()` instead of `merge()` for those (the block is consumed). `clearLines()` wipes every `WILD` if a cleared row contained one. Freeze sets `freezeRemaining`, which `loop()` decrements by `dt` while suppressing gravity.
- **Pause menu**: `P`/`Escape` call `togglePause()` → `pause()`/`resume()`. `#overlay` serves as start screen, pause menu and game-over screen; the `game-over` class on it hides Reanudar / Ver controles via CSS, the `start` class hides Reanudar, and the `.records` section is hidden unless one of those two classes is set.
- **Start screen / records**: on load the script calls `showStart()` instead of `init()`; it sets `gameOver = true` (so the keyboard is inert) and relabels `#restart-btn` to "Jugar" (`init()` relabels it "Reiniciar"). Records live in `records` (`{ scores: [{name, score, lines, level}] (top `MAX_RECORDS`, desc), bestCombo, maxLines, lastName }`), saved under `tetris-records` and validated by `loadRecords()`. `endGame()` → `registerGame()` inserts a qualifying score right away with `lastName` (ties keep the older entry first), sets `currentRecordIndex` (highlighted row) and shows `#record-form`; Guardar → `saveRecordName()` renames that entry. `combo` counts consecutive locks where `clearLines()` (which returns the cleared count) cleared something; `lockPiece()` tracks the per-game `maxCombo`. The global `keydown` listener ignores events from `#record-name`. The Nivel inicial `<select>` sets `startLevel` (saved under `tetris-start-level`), which only `init()` reads.
- **Skins** are a separate axis from the light/dark theme: the skin owns the board canvases (palette, background, grid, block drawing), the theme owns the page chrome. Each `skins/<key>.js` registers `window.TETRIS_SKINS.<key> = { name, order, palettes: { dark, light? }, board: { dark: { bg, grid, ghostAlpha? }, light? }, drawBlock(context, px, py, size, color, colorIndex) }`. Palettes have 14 entries indexed like cell values (0 null, 1–7 pieces, 8 `WILD`, 9–13 power-ups); a missing `light` falls back to `dark`. `bg: null` → transparent canvas (CSS background shows through), `grid: null` → CSS `--grid`, missing `ghostAlpha` → CSS `--ghost-alpha`. A skin's `drawBlock` paints only the cell body at pixel coords; `game.js`'s `drawBlock(context, x, y, colorIndex, size, alpha)` sets `globalAlpha` before calling it and draws the power-up/wildcard icon afterwards, so skin draw functions must `save()`/`restore()` and be deterministic (no per-frame randomness). `applySkin(key, persist)` falls back to `retro` (or the built-in `FALLBACK_SKINS` if no skin file loaded), sets `skin`/`skinKey` and `data-skin` on `<html>`, saves under `tetris-skin`, and redraws even when paused/game over. `refreshSkinColors()` derives `COLORS`/`boardBg`/`gridColor`/`ghostAlpha` from skin + theme; both `applySkin` and `applyTheme` call it. `#skin-select` options are generated from the registry sorted by `order`. Adding a skin = new file + `<script>` tag before `game.js`.
- **Input**: a single `keydown` listener; all actions except `P`/`Escape` are ignored while `paused` or `gameOver`. Keys pressed while the menu is open go into `suppressedKeys` and stay ignored until `keyup` (or window `blur`), so a key held through the menu doesn't move the piece after resuming.

## Gotchas

- Canvas sizes in `index.html` are hard-coded: `#board` must equal `COLS*BLOCK × ROWS*BLOCK` (300×600) and `#next-canvas` (120×120) assumes a 4×4 grid of 30px blocks in `drawNext()`. Change both together.
- Speed formula: `dropInterval = speedFor(level) = max(100, 1000 - (level - 1) * 90)`, level = `startLevel + floor(lines / 10)`. Scoring: `LINE_SCORES[cleared] * level`, +1 per soft-drop row, +2 per hard-drop cell.
