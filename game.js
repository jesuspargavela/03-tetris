'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Skin de emergencia por si no se ha cargado ningún archivo de skins/:
// el juego nunca debe quedarse sin colores ni función de dibujo.
const FALLBACK_SKINS = {
  retro: {
    name: 'Retro',
    order: 1,
    palettes: {
      dark: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d',
        '#f5f5f5', '#ff7043', '#fff176', '#f06292', '#7986cb', '#80deea'],
    },
    board: { dark: { bg: null, grid: null } },
    drawBlock(context, px, py, size, color) {
      context.save();
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      context.restore();
    },
  },
};

// Celdas especiales (indexan también en COLORS)
const WILD = 8;
const POWERUP_BASE = 9;
const POWERUP_EVERY = 5;   // líneas necesarias por cada power-up
const FREEZE_MS = 5000;
const POWERUPS = [ // índice = valor de celda - POWERUP_BASE
  { key: 'bomb',    name: 'Bomba',    icon: '💣' },
  { key: 'ray',     name: 'Rayo',     icon: '⚡' },
  { key: 'tint',    name: 'Tinte',    icon: '🎨' },
  { key: 'gravity', name: 'Gravedad', icon: '⬇' },
  { key: 'freeze',  name: 'Congelar', icon: '❄' },
];

const THEME_KEY = 'tetris-theme';
const START_LEVEL_KEY = 'tetris-start-level';
const MAX_START_LEVEL = 15;
const SKIN_KEY = 'tetris-skin';
const DEFAULT_SKIN = 'retro';

// Skin activa (se fija en applySkin) y colores dependientes de skin + tema
// (se recalculan en refreshSkinColors, llamado desde applySkin y applyTheme)
let skinKey = DEFAULT_SKIN;
let skin = FALLBACK_SKINS.retro;
let COLORS = skin.palettes.dark;
let gridColor = '#22222e';
let highlightColor = 'rgba(255,255,255,0.12)';
let ghostAlpha = 0.2;
let boardBg = null; // null = transparente (se ve el fondo CSS del canvas)

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const resumeBtn = document.getElementById('resume-btn');
const controlsBtn = document.getElementById('controls-btn');
const menuControls = document.getElementById('menu-controls');
const startLevelSelect = document.getElementById('start-level');
const themeBtn = document.getElementById('theme-toggle');
const skinSelect = document.getElementById('skin-select');
const powerupStatusEl = document.getElementById('powerup-status');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let powerUpsGiven, freezeRemaining;
let startLevel = 1;
// Teclas pulsadas con el menú abierto: se ignoran hasta soltarlas para que
// una tecla mantenida no mueva la pieza al volver al juego.
const suppressedKeys = new Set();

function speedFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function randomPowerUp() {
  const powerup = Math.floor(Math.random() * POWERUPS.length);
  return { type: 0, powerup, shape: [[POWERUP_BASE + powerup]], x: Math.floor(COLS / 2), y: 0 };
}

// Entrega un power-up por cada POWERUP_EVERY líneas acumuladas
function makeNext() {
  if (Math.floor(lines / POWERUP_EVERY) > powerUpsGiven) {
    powerUpsGiven++;
    return randomPowerUp();
  }
  return randomPiece();
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function applyPowerUp(p) {
  const { x, y } = p;
  const info = POWERUPS[p.powerup];
  switch (info.key) {
    case 'bomb':
      for (let r = y - 1; r <= y + 1; r++)
        for (let c = x - 1; c <= x + 1; c++)
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) board[r][c] = 0;
      break;
    case 'ray':
      if (y >= 0 && y < ROWS) board[y].fill(0);
      for (let r = 0; r < ROWS; r++) board[r][x] = 0;
      break;
    case 'tint': {
      const counts = new Array(8).fill(0);
      for (const row of board)
        for (const v of row)
          if (v >= 1 && v <= 7) counts[v]++;
      let best = 0;
      for (let t = 1; t <= 7; t++) if (counts[t] > counts[best]) best = t;
      if (best)
        for (const row of board)
          for (let c = 0; c < COLS; c++)
            if (row[c] === best) row[c] = WILD;
      break;
    }
    case 'gravity':
      for (let c = 0; c < COLS; c++) {
        const cells = [];
        for (let r = ROWS - 1; r >= 0; r--) if (board[r][c]) cells.push(board[r][c]);
        for (let r = ROWS - 1, i = 0; r >= 0; r--, i++) board[r][c] = cells[i] || 0;
      }
      break;
    case 'freeze':
      freezeRemaining = FREEZE_MS;
      break;
  }
  setPowerupStatus(`${info.icon} ${info.name}`);
}

function setPowerupStatus(text) {
  powerupStatusEl.textContent = text;
}

function clearLines() {
  let cleared = 0;
  let hitWild = false;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      if (board[r].includes(WILD)) hitWild = true;
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  // Completar una línea con comodín hace desaparecer todos los comodines
  if (hitWild)
    for (const row of board)
      for (let c = 0; c < COLS; c++)
        if (row[c] === WILD) row[c] = 0;
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = startLevel + Math.floor(lines / 10);
    dropInterval = speedFor(level);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  if (current.powerup !== undefined) applyPowerUp(current);
  else merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = makeNext();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.globalAlpha = alpha ?? 1;
  // el cuerpo del bloque lo dibuja la skin activa
  skin.drawBlock(context, x * size, y * size, size, COLORS[colorIndex], colorIndex);
  // icono para comodines y power-ups
  const icon = colorIndex === WILD ? '★' : POWERUPS[colorIndex - POWERUP_BASE]?.icon;
  if (icon) {
    context.fillStyle = '#222';
    context.font = `${Math.floor(size * 0.6)}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(icon, x * size + size / 2, y * size + size / 2 + 1);
  }
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function clearCanvas(context, target) {
  if (boardBg) {
    context.fillStyle = boardBg;
    context.fillRect(0, 0, target.width, target.height);
  } else {
    context.clearRect(0, 0, target.width, target.height);
  }
}

function draw() {
  clearCanvas(ctx, canvas);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, ghostAlpha);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  clearCanvas(nextCtx, nextCanvas);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.add('game-over');
  overlay.classList.remove('hidden');
  restartBtn.focus();
}

function showControls(show) {
  menuControls.classList.toggle('hidden', !show);
  controlsBtn.setAttribute('aria-expanded', String(show));
  controlsBtn.textContent = show ? 'Ocultar controles' : 'Ver controles';
}

function pause() {
  if (gameOver || paused) return;
  paused = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'PAUSA';
  overlayScore.textContent = '';
  showControls(false);
  overlay.classList.remove('game-over');
  overlay.classList.remove('hidden');
  resumeBtn.focus();
}

function resume() {
  if (gameOver || !paused) return;
  paused = false;
  overlay.classList.add('hidden');
  // Quitar el foco del menú: si no, Space/Enter activarían un botón oculto
  if (overlay.contains(document.activeElement)) document.activeElement.blur();
  cancelAnimationFrame(animId);
  lastTime = performance.now();
  animId = requestAnimationFrame(loop);
}

function togglePause() {
  if (paused) resume();
  else pause();
}

function setStartLevel(value, persist) {
  const n = parseInt(value, 10);
  startLevel = n >= 1 && n <= MAX_START_LEVEL ? n : 1;
  startLevelSelect.value = String(startLevel);
  if (persist) {
    try { localStorage.setItem(START_LEVEL_KEY, String(startLevel)); } catch (e) { /* almacenamiento no disponible */ }
  }
}

function loop(ts) {
  if (gameOver || paused) return;
  const dt = ts - lastTime;
  lastTime = ts;
  if (freezeRemaining > 0) {
    // Congelar: sin gravedad mientras dure (la pausa no consume tiempo)
    freezeRemaining = Math.max(0, freezeRemaining - dt);
    dropAccum = 0;
    setPowerupStatus(freezeRemaining > 0
      ? `❄ Congelado ${(freezeRemaining / 1000).toFixed(1)}s`
      : '—');
  } else {
    dropAccum += dt;
  }
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  // lockPiece() puede haber provocado el Game Over dentro de este mismo frame:
  // no reprogramar el loop, o la gravedad seguiría apilando piezas.
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = startLevel;
  paused = false;
  gameOver = false;
  dropInterval = speedFor(level);
  dropAccum = 0;
  powerUpsGiven = 0;
  freezeRemaining = 0;
  setPowerupStatus('—');
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  overlay.classList.remove('game-over');
  if (overlay.contains(document.activeElement)) document.activeElement.blur();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    return;
  }
  // Menú abierto o partida terminada: las teclas son para el menú, no para el juego
  if (paused || gameOver) {
    suppressedKeys.add(e.code);
    return;
  }
  if (suppressedKeys.has(e.code)) return;
  // Con el selector de skin enfocado las teclas son para el <select>
  if (e.target === skinSelect) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

document.addEventListener('keyup', e => suppressedKeys.delete(e.code));
// Si la ventana pierde el foco no llegan los keyup: no dejar teclas bloqueadas
window.addEventListener('blur', () => suppressedKeys.clear());

restartBtn.addEventListener('click', init);
resumeBtn.addEventListener('click', resume);
controlsBtn.addEventListener('click', () => {
  showControls(menuControls.classList.contains('hidden'));
});
startLevelSelect.addEventListener('change', () => setStartLevel(startLevelSelect.value, true));

for (let n = 1; n <= MAX_START_LEVEL; n++) {
  const opt = document.createElement('option');
  opt.value = String(n);
  opt.textContent = String(n);
  startLevelSelect.appendChild(opt);
}
let savedStartLevel = 1;
try { savedStartLevel = localStorage.getItem(START_LEVEL_KEY) || 1; } catch (e) { /* ignorar */ }
setStartLevel(savedStartLevel, false);

function applyTheme(theme, persist) {
  if (theme !== 'light') theme = 'dark';
  document.documentElement.dataset.theme = theme;
  const isLight = theme === 'light';
  themeBtn.textContent = isLight ? 'Modo oscuro' : 'Modo claro';
  themeBtn.setAttribute('aria-pressed', String(isLight));

  const css = getComputedStyle(document.documentElement);
  highlightColor = css.getPropertyValue('--block-highlight').trim() || highlightColor;
  // Los colores del tablero los decide la skin activa para el tema nuevo
  refreshSkinColors();

  if (persist) {
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* almacenamiento no disponible */ }
  }

  redrawStatic();
}

// Repinta aunque el loop esté detenido (pausa / game over)
function redrawStatic() {
  if (current && next) {
    draw();
    drawNext();
  }
}

// ---- Skins ----
function skinRegistry() {
  const reg = window.TETRIS_SKINS;
  return reg && Object.keys(reg).length ? reg : FALLBACK_SKINS;
}

function sortedSkinKeys() {
  const reg = skinRegistry();
  return Object.keys(reg).sort((a, b) => (reg[a].order ?? 99) - (reg[b].order ?? 99));
}

// Recalcula paleta, fondo, rejilla y opacidad del fantasma para skin + tema actuales
function refreshSkinColors() {
  const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const css = getComputedStyle(document.documentElement);
  const palettes = skin.palettes || {};
  COLORS = palettes[theme] || palettes.dark || FALLBACK_SKINS.retro.palettes.dark;
  const boards = skin.board || {};
  const cfg = boards[theme] || boards.dark || {};
  boardBg = cfg.bg || null;
  gridColor = cfg.grid || css.getPropertyValue('--grid').trim() || '#22222e';
  ghostAlpha = typeof cfg.ghostAlpha === 'number'
    ? cfg.ghostAlpha
    : parseFloat(css.getPropertyValue('--ghost-alpha')) || 0.2;
}

function applySkin(key, persist) {
  const reg = skinRegistry();
  if (!Object.prototype.hasOwnProperty.call(reg, key)) {
    key = reg[DEFAULT_SKIN] ? DEFAULT_SKIN : sortedSkinKeys()[0];
  }
  skinKey = key;
  skin = reg[key];
  document.documentElement.dataset.skin = key;
  skinSelect.value = key;
  refreshSkinColors();

  if (persist) {
    try { localStorage.setItem(SKIN_KEY, key); } catch (e) { /* almacenamiento no disponible */ }
  }

  redrawStatic();
}

for (const key of sortedSkinKeys()) {
  const opt = document.createElement('option');
  opt.value = key;
  opt.textContent = skinRegistry()[key].name || key;
  skinSelect.appendChild(opt);
}

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value, true);
  skinSelect.blur(); // devuelve las flechas / Space al juego
});

themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light', true);
  themeBtn.blur(); // evita que Space (caída) active el botón
});

let savedSkin = DEFAULT_SKIN;
try { savedSkin = localStorage.getItem(SKIN_KEY) || DEFAULT_SKIN; } catch (e) { /* ignorar */ }
applySkin(savedSkin, false);

let savedTheme = 'dark';
try { savedTheme = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) { /* ignorar */ }
applyTheme(savedTheme, false); // recalcula también los colores de la skin para el tema

init();
