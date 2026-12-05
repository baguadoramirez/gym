// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Iconos propios (24×24, trazo de 2 y extremos redondeados, como los de los grupos musculares):
// sustituyen a los emojis, que cambian de aspecto en cada sistema. Toman el color del texto
// (currentColor); algunas piezas llevan un relleno suave del mismo color.

import { h } from './dom.js';

const n = (v) => String(Math.round(v * 100) / 100);

/** Rectángulo redondeado como trazado. */
const rr = (x, y, w, hh, r) => `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(hh - 2 * r)}a${r} ${r} 0 0 1 -${r} ${r}h-${n(w - 2 * r)}a${r} ${r} 0 0 1 -${r} -${r}v-${n(hh - 2 * r)}a${r} ${r} 0 0 1 ${r} -${r}z`;
/** Círculo como trazado. */
const circle = (cx, cy, r) => `M${n(cx - r)} ${n(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0z`;
/** Polígono regular alterno (estrellas y la rueda dentada). */
function star(cx, cy, outer, inner, points, rotate = -90) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = ((rotate + (i * 180) / points) * Math.PI) / 180;
    pts.push(`${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`);
  }
  return `M${pts.join('L')}z`;
}
function gear(cx, cy) {
  const pts = [];
  for (let k = 0; k < 8; k++) {
    const a = k * 45;
    for (const [da, r] of [[-22.5, 7.2], [-11, 7.6], [-8, 10], [8, 10], [11, 7.6]]) {
      const t = ((a + da) * Math.PI) / 180;
      pts.push(`${n(cx + r * Math.cos(t))} ${n(cy + r * Math.sin(t))}`);
    }
  }
  return `M${pts.join('L')}z`;
}

// Piezas: [trazado, opacidad del relleno (0 = sin relleno), con trazo (por defecto sí)]
const CALENDAR = [[rr(3.5, 5, 17, 15.5, 2.5), 0.32], ['M3.5 10h17M8 3v4M16 3v4', 0]];
const FLAME = [
  ['M12 21c-4 0-7-2.8-7-6.6 0-3 1.8-5 3.3-6.7.4 1.6 1.3 2.8 2.5 3.2C10.6 7.6 12 5 14.5 3c.4 3 2 4.6 3.2 6.4.9 1.3 1.3 2.7 1.3 4.6C19 18 16 21 12 21z', 0.32],
  ['M12 18.3c-1.5 0-2.6-1-2.6-2.4 0-1.3.9-2.3 1.9-3.2.4.9 1 1.5 1.8 1.8.4-.8.7-1.5.7-2.4 1.1 1 1.7 2.2 1.7 3.5 0 1.6-1.4 2.7-3.5 2.7z', 0],
];
const TROPHY = [
  ['M7 3.5h10V9a5 5 0 0 1-10 0z', 0.32],
  ['M7 5.5H4V7a3.5 3.5 0 0 0 3.6 3.5M17 5.5h3V7a3.5 3.5 0 0 1-3.6 3.5M12 14v6.5M8.5 20.5h7', 0],
];
const HOURGLASS = [
  ['M6.5 3h11M6.5 21h11M7.5 3c0 4.5 4.5 6 4.5 9s-4.5 4.5-4.5 9M16.5 3c0 4.5-4.5 6-4.5 9s4.5 4.5 4.5 9', 0],
  ['M9 19.5c.8-2 3-2.8 3-4 0 1.2 2.2 2 3 4z', 0.55],
];

const ICONS = {
  // Navegación y acciones
  menu: [['M4 7h16M4 12h16M4 17h16', 0]],
  back: [['M19 12H5M11 5.5 4.5 12l6.5 6.5', 0]],
  more: [[circle(12, 5, 1.6), 1, false], [circle(12, 12, 1.6), 1, false], [circle(12, 19, 1.6), 1, false]],
  plus: [['M12 5v14M5 12h14', 0]],
  close: [['M6 6l12 12M18 6 6 18', 0]],
  swap: [['M4 8h13M14 4.5 17.5 8 14 11.5M20 16H7M10 12.5 6.5 16l3.5 3.5', 0]],
  sort: [['M8 4v16M4.5 7.5 8 4l3.5 3.5M16 20V4M12.5 16.5 16 20l3.5-3.5', 0]],
  pencil: [['M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z', 0.32], ['M13.5 7l3.5 3.5', 0]],
  trash: [['M6 6.5l1 14h10l1-14', 0.32], ['M4 6.5h16M9.5 6.5V4h5v2.5M10 10.5v6M14 10.5v6', 0]],
  play: [['M8 5.5v13l10.5-6.5z', 1]],
  pause: [[rr(6.5, 5.5, 3.5, 13, 1), 1], [rr(14, 5.5, 3.5, 13, 1), 1]],
  stop: [[rr(6.5, 6.5, 11, 11, 2), 1]],
  // Secciones
  home: [['M5.5 9.8v10.7h13V9.8L12 4.3z', 0.32], ['M3 11.5 12 3.8l9 7.7M10 20.5v-5h4v5', 0]],
  dumbbell: [[rr(4.5, 6, 3.5, 12, 1.2), 0.32], [rr(16, 6, 3.5, 12, 1.2), 0.32], ['M8 12h8M2.5 9.5v5M21.5 9.5v5', 0]],
  calendar: CALENDAR,
  progress: [['M4 4v16h16', 0], ['M7.5 15l4-4.5 3 3L20 7.5M15.5 7.5H20V12', 0]],
  summary: [[rr(4.5, 12, 3.5, 8, 1), 0.32], [rr(10.25, 7, 3.5, 13, 1), 0.32], [rr(16, 4, 3.5, 16, 1), 0.32]],
  ruler: [['M3 15.5 15.5 3 21 8.5 8.5 21z', 0.32], ['M6 12.5l1.8 1.8M9 9.5l2.5 2.5M12 6.5l1.8 1.8', 0]],
  battery: [[rr(2.5, 7, 17, 10, 2.5), 0], ['M21.5 10.5v3', 0], [rr(5, 9.5, 8, 5, 1), 1, false]],
  trophy: TROPHY,
  sensor: [[rr(8, 3, 8, 18, 2), 0.32], ['M11 18h2M5 8.5a6 6 0 0 0 0 7M19 8.5a6 6 0 0 1 0 7', 0]],
  gear: [[gear(12, 12), 0.32], [circle(12, 12, 3), 0]],
  // Cifras y estados
  clock: [[circle(12, 12, 9), 0.32], ['M12 7v5l3.5 2', 0]],
  flame: FLAME,
  medal: [['M8 3l2.6 6.5M16 3l-2.6 6.5', 0], [circle(12, 15, 5.5), 0.32], [star(12, 15, 2.8, 1.2, 5), 1, false]],
  timer: [[circle(12, 13.5, 7.5), 0.32], ['M12 13.5V10M10 3h4M12 3v3M18.5 6.5 20 5', 0]],
  hourglass: HOURGLASS,
  alarm: [[circle(12, 13, 7.5), 0.32], ['M12 9.5V13l2.5 1.5M3.5 6.5 6.5 4M20.5 6.5 17.5 4M7 19.5 5.5 21M17 19.5l1.5 1.5', 0]],
  smile: [[circle(12, 12, 9), 0.32], [circle(9, 10, 1.1), 1, false], [circle(15, 10, 1.1), 1, false], ['M8.5 14.5c1.8 2.2 5.2 2.2 7 0', 0]],
  // Categorías de los logros
  constancia: [...CALENDAR, ['M8.5 14.8l2.5 2.5 4.5-4.5', 0]],
  rachas: FLAME,
  meses: [...CALENDAR, ...[[8, 13.5], [12, 13.5], [16, 13.5], [8, 17], [12, 17]].map(([x, y]) => [circle(x, y, 1), 1, false])],
  habitos: [['M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 21l-3-3 3-3', 0]],
  series: [['M12 3 21 8 12 13 3 8z', 0.32], ['M3 12.5 12 17.5l9-5M3 16.5 12 21.5l9-5', 0]],
  reps: [['M9.5 3.5 8 20.5M16 3.5 14.5 20.5M4.5 9h16M3.5 15h16', 0]],
  volumen: [['M7.5 9.5h9l1.6 5A6 6 0 0 1 12.5 21h-1a6 6 0 0 1-5.6-6.5z', 0.32], ['M8.5 9.5 8 6.8A2.3 2.3 0 0 1 10.3 4h3.4A2.3 2.3 0 0 1 16 6.8l-.5 2.7', 0]],
  records: TROPHY,
  fuerza: [['M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z', 0.32]],
  variedad: [[circle(7.5, 7.5, 4), 0.32], [rr(13, 3.5, 8, 8, 1.5), 0.32], ['M7.5 13 12 20.5H3z', 0.32], ['M17 13.5v7M13.5 17h7', 0]],
  programas: [[rr(5, 4, 14, 17.5, 2.5), 0.32], [rr(9, 2.5, 6, 3.5, 1), 0], ['M8.5 11h7M8.5 14.5h7M8.5 18h4', 0]],
  isometricos: HOURGLASS,
  cardio: [['M12 20.3C7 16.8 3 13.7 3 9.1 3 6.3 5.1 4 7.7 4c1.8 0 3.3 1 4.3 2.5C13 5 14.5 4 16.3 4 18.9 4 21 6.3 21 9.1c0 4.6-4 7.7-9 11.2z', 0.32], ['M5.5 11.6h3l1.5-2.6 2.5 5 1.5-2.4h4.5', 0]],
  valoracion: [[star(12, 12.5, 9.5, 4.2, 5), 0.32]],
  tecnologia: [[rr(7, 6, 10, 12, 3), 0.32], ['M9 6l.5-3h5l.5 3M9 18l.5 3h5l.5-3M12 9.5V12l1.5 1', 0]],
};


/**
 * Icono [name] del tamaño [size] (px o em). Decorativo salvo que lleve [label] (entonces se
 * anuncia como imagen con ese texto).
 */
export function Icon({ name, size = 24, label = null, class: cls = '' }) {
  const parts = ICONS[name] ?? ICONS.medal;
  return h('svg', {
    viewBox: '0 0 24 24', width: size, height: size, class: `icon ${cls}`.trim(),
    role: label ? 'img' : null, 'aria-label': label, 'aria-hidden': label ? null : 'true', focusable: 'false',
  }, parts.map(([d, fill, stroke = true], i) => h('path', {
    key: i, d, fill: fill > 0 ? 'currentColor' : 'none', 'fill-opacity': fill > 0 && fill < 1 ? fill : null,
    stroke: stroke ? 'currentColor' : 'none', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  })));
}
