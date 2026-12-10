// Skin "Neón": tablero negro, colores fluorescentes y contorno con brillo (shadowBlur).
(function () {
  'use strict';

  const PALETTE = [
    null,
    '#00f0ff', // I - cian eléctrico
    '#fff200', // O - amarillo neón
    '#c04dff', // T - violeta
    '#39ff14', // S - verde neón
    '#ff2d55', // Z - rojo/rosa neón
    '#2f7bff', // J - azul eléctrico
    '#ff8c00', // L - naranja neón
    '#ffffff', // 8  comodín
    '#ff5e1a', // 9  bomba
    '#ffff66', // 10 rayo
    '#ff3df2', // 11 tinte
    '#8c8cff', // 12 gravedad
    '#7dfcff', // 13 congelar
  ];

  const FIRST_SPECIAL = 8; // comodín y power-ups: relleno sólido para que el icono oscuro se lea

  window.TETRIS_SKINS = window.TETRIS_SKINS || {};
  window.TETRIS_SKINS.neon = {
    name: 'Neón',
    order: 2,
    palettes: { dark: PALETTE, light: PALETTE },
    board: {
      dark: { bg: '#000', grid: '#0d1022', ghostAlpha: 0.25 },
      light: { bg: '#000', grid: '#0d1022', ghostAlpha: 0.25 },
    },
    drawBlock(context, px, py, size, color, colorIndex) {
      if (!color) return;
      const baseAlpha = context.globalAlpha;
      const inset = Math.max(2, Math.round(size / 10));
      const x = px + inset;
      const y = py + inset;
      const s = size - inset * 2;
      const special = colorIndex >= FIRST_SPECIAL;

      context.save();

      // Cuerpo: versión translúcida del color (sólida en celdas especiales)
      context.globalAlpha = baseAlpha * (special ? 0.9 : 0.28);
      context.fillStyle = color;
      context.fillRect(x, y, s, s);

      // Contorno brillante con glow
      context.globalAlpha = baseAlpha;
      context.shadowColor = color;
      context.shadowBlur = size / 3;
      context.strokeStyle = color;
      context.lineWidth = Math.max(1.5, size / 15);
      context.strokeRect(x, y, s, s);

      // Pequeño brillo interior (sin sombra)
      context.shadowBlur = 0;
      context.globalAlpha = baseAlpha * 0.6;
      context.fillStyle = '#ffffff';
      context.fillRect(x + 3, y + 3, Math.max(2, s / 5), 2);

      context.restore();
    },
  };
})();
