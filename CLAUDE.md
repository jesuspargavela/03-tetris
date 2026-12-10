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

Three files: `index.html` (DOM: `#board` canvas, side panel with `#score`/`#lines`/`#level`/`#next-canvas`, and `#overlay` used for both pause and game over), `style.css`, and `game.js` (all logic, loaded as a plain non-module script at the end of `<body>`).

`game.js` key points:

- **State** is module-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `dropAccum`, `animId`, ...). `init()` resets all of them and is also the restart button handler.
- **Board** is a `ROWS × COLS` matrix; each cell is `0` or a piece type index 1–7. Piece shapes in `PIECES` store their own type index as the cell value, so the same number indexes into `COLORS` for rendering — `merge()` copies those values straight into the board.
- **Pieces** are `{ type, shape, x, y }`; `shape` is a copied matrix rotated in place via `rotateCW` (transpose + reverse). `tryRotate` applies simple horizontal kicks `[0, -1, 1, -2, 2]` (not SRS).
- **`collide(shape, ox, oy)`** is the single collision check used for movement, rotation, gravity, ghost projection (`ghostY`) and game-over detection. Cells with `y < 0` are allowed.
- **Lock flow**: `lockPiece()` → `merge()` → `clearLines()` (updates lines/score/level/`dropInterval`) → `spawn()` (promotes `next`, generates a new one, calls `endGame()` if the new piece collides, redraws the preview).
- **Loop**: `requestAnimationFrame`-driven `loop(ts)` accumulates `dt` into `dropAccum` and applies gravity when it exceeds `dropInterval`; it redraws the whole board every frame. Pause/game over stop the loop via `cancelAnimationFrame(animId)`; resuming restarts it.
- **Power-ups**: cell value `8` (`WILD`) is a wildcard and `9–13` are power-up cells (`POWERUP_BASE + index` into `POWERUPS`); all have entries in both `PALETTES`, and `drawBlock` overlays their icon. `spawn()` gets the next piece from `makeNext()`, which returns a 1×1 power-up piece (`{ type: 0, powerup, shape: [[9+i]] }`) once per `POWERUP_EVERY` lines (tracked by `powerUpsGiven`). `lockPiece()` calls `applyPowerUp()` instead of `merge()` for those (the block is consumed). `clearLines()` wipes every `WILD` if a cleared row contained one. Freeze sets `freezeRemaining`, which `loop()` decrements by `dt` while suppressing gravity.
- **Pause menu**: `P`/`Escape` call `togglePause()` → `pause()`/`resume()`. `#overlay` doubles as pause menu and game-over screen; the `game-over` class on it hides Reanudar / Ver controles via CSS. The Nivel inicial `<select>` sets `startLevel` (saved under `tetris-start-level`), which only `init()` reads.
- **Input**: a single `keydown` listener; all actions except `P`/`Escape` are ignored while `paused` or `gameOver`. Keys pressed while the menu is open go into `suppressedKeys` and stay ignored until `keyup` (or window `blur`), so a key held through the menu doesn't move the piece after resuming.

## Gotchas

- Canvas sizes in `index.html` are hard-coded: `#board` must equal `COLS*BLOCK × ROWS*BLOCK` (300×600) and `#next-canvas` (120×120) assumes a 4×4 grid of 30px blocks in `drawNext()`. Change both together.
- Speed formula: `dropInterval = speedFor(level) = max(100, 1000 - (level - 1) * 90)`, level = `startLevel + floor(lines / 10)`. Scoring: `LINE_SCORES[cleared] * level`, +1 per soft-drop row, +2 per hard-drop cell.
