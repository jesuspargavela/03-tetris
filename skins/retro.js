'use strict';

// Skin Retro: bloques cuadrados, colores planos y una franja de brillo arriba.
window.TETRIS_SKINS = window.TETRIS_SKINS || {};
window.TETRIS_SKINS.retro = {
  name: 'Retro',
  order: 1,
  palettes: {
    dark: [
      null,
      '#4dd0e1', // I - cyan
      '#ffd54f', // O - yellow
      '#ba68c8', // T - purple
      '#81c784', // S - green
      '#e57373', // Z - red
      '#90caf9', // J - pale blue
      '#ffb74d', // L - orange
      '#f5f5f5', // 8  comodín
      '#ff7043', // 9  bomba
      '#fff176', // 10 rayo
      '#f06292', // 11 tinte
      '#7986cb', // 12 gravedad
      '#80deea', // 13 congelar
    ],
    light: [
      null,
      '#00acc1', // I - cyan
      '#f9a825', // O - yellow
      '#8e24aa', // T - purple
      '#43a047', // S - green
      '#e53935', // Z - red
      '#1e88e5', // J - blue
      '#fb8c00', // L - orange
      '#9e9e9e', // 8  comodín
      '#f4511e', // 9  bomba
      '#fdd835', // 10 rayo
      '#d81b60', // 11 tinte
      '#3949ab', // 12 gravedad
      '#00acc1', // 13 congelar
    ],
  },
  // null → se usan las variables CSS del tema (--grid, --ghost-alpha, fondo del canvas)
  board: {
    dark:  { bg: null, grid: null },
    light: { bg: null, grid: null },
  },
  drawBlock(context, px, py, size, color) {
    context.save();
    context.fillStyle = color;
    context.fillRect(px + 1, py + 1, size - 2, size - 2);
    // franja de brillo (highlightColor viene de --block-highlight, definido en game.js)
    context.fillStyle = typeof highlightColor !== 'undefined' ? highlightColor : 'rgba(255,255,255,0.12)';
    context.fillRect(px + 1, py + 1, size - 2, 4);
    context.restore();
  },
};
