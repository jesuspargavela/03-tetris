'use strict';

// Skin "Pixel art": paleta de consola retro y bloques dibujados como una
// rejilla de 6×6 "píxeles" con bisel y un patrón de textura fijo.
(function () {
  const GRID = 6;

  // Máscara de textura fija (determinista). Valores:
  // 0 base, 1 claro, 2 oscuro, 3 brillo, 4 sombra
  const MASK = [
    [3, 1, 1, 1, 1, 0],
    [1, 3, 0, 0, 0, 2],
    [1, 0, 0, 1, 0, 2],
    [1, 0, 4, 0, 0, 2],
    [1, 0, 0, 0, 4, 2],
    [0, 2, 2, 2, 2, 4],
  ];

  function parseHex(hex) {
    if (typeof hex !== 'string') return null;
    let h = hex.trim().replace(/^#/, '');
    if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // amt > 0 aclara hacia blanco, amt < 0 oscurece hacia negro (rango -1..1)
  function shade(hex, amt) {
    const rgb = parseHex(hex);
    if (!rgb) return hex;
    const target = amt < 0 ? 0 : 255;
    const t = Math.min(1, Math.abs(amt));
    return '#' + rgb
      .map((v) => Math.round(v + (target - v) * t).toString(16).padStart(2, '0'))
      .join('');
  }

  const shadeCache = new Map();
  function tonesFor(color) {
    let tones = shadeCache.get(color);
    if (!tones) {
      tones = [
        color,              // 0 base
        shade(color, 0.3),  // 1 claro
        shade(color, -0.3), // 2 oscuro
        shade(color, 0.6),  // 3 brillo
        shade(color, -0.5), // 4 sombra
        shade(color, -0.7), // contorno
      ];
      shadeCache.set(color, tones);
    }
    return tones;
  }

  window.TETRIS_SKINS = window.TETRIS_SKINS || {};
  window.TETRIS_SKINS.pixel = {
    name: 'Pixel art',
    order: 4,
    palettes: {
      dark: [
        null,
        '#3cbcfc', // I
        '#f8b800', // O
        '#b878f8', // T
        '#58d854', // S
        '#f85858', // Z
        '#6888fc', // J
        '#fca044', // L
        '#fcfcfc', // 8  comodín
        '#f87858', // 9  bomba
        '#f8d878', // 10 rayo
        '#f878f8', // 11 tinte
        '#9878f8', // 12 gravedad
        '#a4e4fc', // 13 congelar
      ],
      light: [
        null,
        '#0088d8', // I
        '#d89000', // O
        '#8838d8', // T
        '#00a844', // S
        '#d82800', // Z
        '#0058f8', // J
        '#e45c10', // L
        '#bcbcbc', // 8  comodín
        '#f85838', // 9  bomba
        '#f8b800', // 10 rayo
        '#e840c8', // 11 tinte
        '#6878f8', // 12 gravedad
        '#3cbcfc', // 13 congelar
      ],
    },
    board: {
      dark: { bg: '#0f0f1b', grid: '#1e1e30', ghostAlpha: 0.25 },
      light: { bg: '#e8e8d0', grid: '#cfcfb4', ghostAlpha: 0.25 },
    },
    drawBlock(context, px, py, size, color, colorIndex) {
      if (!color || !(size > 0)) return;
      const tones = tonesFor(color);
      context.save();

      // Límites enteros de cada "píxel" (≈ size/6; 30 → 5px, 24 → 4px)
      const edges = new Array(GRID + 1);
      for (let i = 0; i <= GRID; i++) edges[i] = Math.round((i * size) / GRID);

      // Base
      context.fillStyle = tones[0];
      context.fillRect(px, py, size, size);

      // Bisel + textura
      for (let r = 0; r < GRID; r++) {
        const y0 = py + edges[r];
        const h = edges[r + 1] - edges[r];
        if (h <= 0) continue;
        for (let c = 0; c < GRID; c++) {
          const tone = MASK[r][c];
          if (!tone) continue;
          const w = edges[c + 1] - edges[c];
          if (w <= 0) continue;
          context.fillStyle = tones[tone];
          context.fillRect(px + edges[c], y0, w, h);
        }
      }

      // Contorno oscuro de 1px
      context.fillStyle = tones[5];
      context.fillRect(px, py, size, 1);
      context.fillRect(px, py + size - 1, size, 1);
      context.fillRect(px, py, 1, size);
      context.fillRect(px + size - 1, py, 1, size);

      context.restore();
    },
  };
})();
