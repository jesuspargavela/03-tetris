'use strict';

// Skin "Pastel": colores suaves y bordes redondeados simulados con arcTo.
(function () {
  // Aclara (amt > 0) u oscurece (amt < 0) un color #rrggbb. amt en [-1, 1].
  // Si el color no es #rrggbb lo devuelve sin cambios.
  function shade(hex, amt) {
    if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
    const n = parseInt(hex.slice(1), 16);
    const mix = (c) => {
      const v = amt < 0 ? c * (1 + amt) : c + (255 - c) * amt;
      return Math.max(0, Math.min(255, Math.round(v)));
    };
    const r = mix((n >> 16) & 255);
    const g = mix((n >> 8) & 255);
    const b = mix(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  // Rectángulo con esquinas redondeadas trazado a mano (sin ctx.roundRect).
  function roundedPath(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  window.TETRIS_SKINS = window.TETRIS_SKINS || {};
  window.TETRIS_SKINS.pastel = {
    name: 'Pastel',
    order: 3,
    palettes: {
      dark: [
        null,
        '#a8e6ef', // I - celeste
        '#fff1a8', // O - amarillo vainilla
        '#d7b8f3', // T - lavanda
        '#b8e8c2', // S - menta
        '#f7b5bd', // Z - rosa
        '#b5cdf7', // J - azul cielo
        '#ffd1a8', // L - melocotón
        '#fbf7f0', // 8  comodín
        '#ffb8a3', // 9  bomba
        '#fff4b8', // 10 rayo
        '#f9c4dc', // 11 tinte
        '#c3c8f2', // 12 gravedad
        '#c4f0f2', // 13 congelar
      ],
      light: [
        null,
        '#7fd3e0', // I - celeste
        '#f7dc72', // O - amarillo vainilla
        '#c59be8', // T - lavanda
        '#93d6a4', // S - menta
        '#f0959f', // Z - rosa
        '#93b5ee', // J - azul cielo
        '#f8b985', // L - melocotón
        '#e6e0d6', // 8  comodín
        '#f9a58c', // 9  bomba
        '#f5e27a', // 10 rayo
        '#eea6c6', // 11 tinte
        '#a7afe6', // 12 gravedad
        '#a4e0e4', // 13 congelar
      ],
    },
    board: {
      dark: { bg: '#2e2838', grid: '#3a3346', ghostAlpha: 0.3 },
      light: { bg: '#fbf6ec', grid: '#ece4d6', ghostAlpha: 0.3 },
    },
    drawBlock(context, px, py, size, color, colorIndex) {
      if (!color) return;
      const inset = 1.5;
      const x = px + inset;
      const y = py + inset;
      const s = size - inset * 2;
      if (s <= 0) return;
      const r = size / 4;

      context.save();
      // Relleno suave
      roundedPath(context, x, y, s, s, r);
      context.fillStyle = color;
      context.fill();
      // Brillo suave arriba a la izquierda
      roundedPath(context, x + s * 0.18, y + s * 0.14, s * 0.38, s * 0.2, s * 0.1);
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.fill();
      // Borde 1px algo más oscuro
      roundedPath(context, x + 0.5, y + 0.5, s - 1, s - 1, r - 0.5);
      context.lineWidth = 1;
      context.strokeStyle = shade(color, -0.18);
      context.stroke();
      context.restore();
    },
  };
})();
