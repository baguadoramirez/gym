// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Imagen de la sesión (1080 px de ancho): cabecera, cuatro cifras, tarjetas de
// ejercicios con las series en etiquetas, sensaciones y pie. Se recorre dos veces: la primera mide
// la altura y la segunda dibuja. Compartir usa el menú del sistema si lo hay; si no, se descarga.

import { formatNumber } from '../data/text.js';

const W = 1080;
const P = 56;
const INNER = W - P * 2;

const BG = '#0E0E10';
const CARD = '#18181B';
const BORDER = '#2A2A2E';
const TEXT = '#F4F4F5';
const MUTED = '#A1A1AA';
const ACCENT = '#F97316';
const GOLD = '#EAB308';
const DANGER = '#F87171';
const TRACK = '#2A2A2E';
const FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const font = (ctx, size, weight, italic = false) => { ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FAMILY}`; };

function measure(ctx, text, size, weight, italic = false) {
  font(ctx, size, weight, italic);
  return ctx.measureText(text).width;
}

function wrap(ctx, text, maxWidth, size, weight, italic = false) {
  font(ctx, size, weight, italic);
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) line = candidate;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, hgt, r) {
  const rr = Math.max(0, Math.min(r, w / 2, hgt / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + hgt, rr);
  ctx.arcTo(x + w, y + hgt, x, y + hgt, rr);
  ctx.arcTo(x, y + hgt, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Recorre la imagen: con [draw] falso solo mide. Devuelve la altura. */
function layout(ctx, data, draw) {
  let y = P;
  const text = (value, x, ty, size, weight, color, align = 'left', italic = false) => {
    if (!draw) return;
    font(ctx, size, weight, italic);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, ty);
    ctx.textAlign = 'left';
  };
  const rect = (x, top, w, hgt, r, color, stroke = 0) => {
    if (!draw) return;
    roundRect(ctx, x, top, w, hgt, r);
    if (stroke > 0) { ctx.strokeStyle = color; ctx.lineWidth = stroke; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); }
  };

  if (draw) {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, ctx.canvas.height);
    ctx.fillStyle = ACCENT;
    ctx.fillRect(0, 0, W, 8);
  }

  // Cabecera
  y += 24;
  text('GYM TRACKER', P, y, 24, 800, ACCENT);
  if (data.userName) text(data.userName, W - P, y, 26, 600, MUTED, 'right');
  y += 64;
  wrap(ctx, data.dateLabel, INNER, 54, 800).forEach((line, i) => {
    if (i > 0) y += 62;
    text(line, P, y, 54, 800, TEXT);
  });
  if (data.routineLabel) {
    y += 46;
    text(data.routineLabel, P, y, 28, 600, MUTED);
  }

  // Cuatro cifras
  y += 40;
  const gap = 16;
  const tileW = (INNER - gap * 3) / 4;
  data.stats.forEach(([label, value], i) => {
    const x = P + i * (tileW + gap);
    rect(x, y, tileW, 112, 20, CARD);
    text(label, x + 22, y + 40, 22, 600, MUTED);
    text(value, x + 22, y + 88, value.length > 7 ? 34 : 42, 800, TEXT);
  });
  y += 112 + 30;

  // Ejercicios
  for (const ex of data.exercises) {
    const cardPad = 26;
    const cardTop = y;
    const cardInner = INNER - cardPad * 2;
    let cy = cardTop + cardPad;
    const badgeW = ex.record ? 150 : 0;
    const ops = [];
    wrap(ctx, ex.name, cardInner - badgeW, 34, 800).forEach((line, i) => {
      cy += i > 0 ? 42 : 32;
      const lineY = cy;
      ops.push(() => text(line, P + cardPad, lineY, 34, 800, ex.warmup ? MUTED : TEXT));
    });
    if (ex.record) {
      const by = cardTop + cardPad - 2;
      ops.push(() => {
        rect(W - P - cardPad - badgeW + 12, by, badgeW - 12, 40, 20, GOLD);
        text('★ RÉCORD', W - P - cardPad - (badgeW - 12) / 2, by + 28, 20, 800, '#1A1300', 'center');
      });
    }
    if (ex.meta) {
      cy += 36;
      const metaY = cy;
      ops.push(() => text(ex.meta, P + cardPad, metaY, 23, 600, MUTED));
    }
    // Series como etiquetas que saltan de línea
    if (ex.chips.length) {
      cy += 22;
      let cx = P + cardPad;
      let rowTop = cy;
      for (const chip of ex.chips) {
        const countLabel = chip.count > 1 ? `${chip.count}×` : '';
        const countW = countLabel ? measure(ctx, countLabel, 26, 800) + 8 : 0;
        const mainW = measure(ctx, chip.main, 26, 700);
        const extraW = chip.extra ? measure(ctx, chip.extra, 20, 600) + 10 : 0;
        const chipW = countW + mainW + extraW + 32;
        if (cx + chipW > P + cardPad + cardInner && cx > P + cardPad) {
          cx = P + cardPad;
          rowTop += 56;
        }
        const chipX = cx;
        const chipY = rowTop;
        ops.push(() => {
          rect(chipX, chipY, chipW, 48, 14, BG);
          rect(chipX + 1, chipY + 1, chipW - 2, 46, 13, chip.failure ? DANGER : BORDER, 2);
          if (countLabel) text(countLabel, chipX + 16, chipY + 33, 26, 800, ACCENT);
          text(chip.main, chipX + 16 + countW, chipY + 33, 26, 700, TEXT);
          if (chip.extra) text(chip.extra, chipX + 16 + countW + mainW + 10, chipY + 32, 20, 600, chip.failure ? DANGER : MUTED);
        });
        cx += chipW + 10;
      }
      cy = rowTop + 48;
    }
    if (ex.note) {
      for (const line of wrap(ctx, `“${ex.note}”`, cardInner, 23, 500, true)) {
        cy += 34;
        const noteY = cy;
        ops.push(() => text(line, P + cardPad, noteY, 23, 500, MUTED, 'left', true));
      }
    }
    const cardH = cy - cardTop + cardPad;
    if (draw) {
      rect(P, cardTop, INNER, cardH, 26, CARD);
      if (ex.record) rect(P, cardTop + 22, 6, cardH - 44, 3, GOLD);
      ops.forEach((op) => op());
    }
    y = cardTop + cardH + 14;
  }

  // Sensaciones
  y += 26;
  text('Sensaciones', P, y, 30, 800, TEXT);
  const bar = (label, value, invert) => {
    y += 52;
    text(label, P, y, 24, 600, MUTED);
    const barX = P + 220;
    const barW = INNER - 220 - 90;
    rect(barX, y - 18, barW, 14, 7, TRACK);
    if (value != null) rect(barX, y - 18, Math.max(14, (barW * Math.min(10, Math.max(0, value))) / 10), 14, 7, invert ? MUTED : ACCENT);
    text(value != null ? `${formatNumber(value)}/10` : '—', W - P, y, 26, 800, TEXT, 'right');
  };
  bar('General', data.general, false);
  bar('Cansancio', data.tiredness, true);
  y += 52;
  text('Dolor', P, y, 24, 600, MUTED);
  text(data.painText, W - P, y, 24, 700, data.painText === 'No' ? TEXT : DANGER, 'right');
  if (data.bodyWeight != null) {
    y += 46;
    text('Peso corporal', P, y, 24, 600, MUTED);
    text(`${formatNumber(data.bodyWeight)} kg`, W - P, y, 24, 700, TEXT, 'right');
  }
  if (data.comment) {
    y += 30;
    const lines = wrap(ctx, data.comment, INNER - 32, 26, 500, true);
    rect(P, y, 5, lines.length * 38 + 10, 0, ACCENT);
    for (const line of lines) {
      y += 38;
      text(line, P + 26, y, 26, 500, TEXT, 'left', true);
    }
    y += 10;
  }

  // Pie
  y += 44;
  rect(P, y, INNER, 2, 0, BORDER);
  y += 44;
  text('Registrado con Gym Tracker', P, y, 22, 700, MUTED);
  return y + P - 12;
}

/** Dibuja la imagen en un canvas nuevo. */
export function renderSessionImage(data) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 10;
  const height = Math.ceil(layout(canvas.getContext('2d'), data, false));
  canvas.height = height;
  layout(canvas.getContext('2d'), data, true);
  return canvas;
}

export const canvasToBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

/** Descarga el archivo en el dispositivo. */
export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Abre el menú de compartir del sistema con la imagen (sin internet: la entrega la app que elijas)
 * o, si el navegador no puede compartir archivos, la descarga. Devuelve null o el error.
 */
export async function shareImage(blob, name) {
  if (!blob) return 'No se pudo crear la imagen.';
  const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
  if (file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Sesión de Gym Tracker' });
      return null;
    } catch (e) {
      if (e?.name === 'AbortError') return null;
    }
  }
  downloadBlob(blob, name);
  return null;
}
