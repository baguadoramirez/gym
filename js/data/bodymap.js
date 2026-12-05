// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Mapa muscular propio: dos figuras (frente y espalda) hechas con formas sencillas. Cada pieza se
// define con un polígono de control del lado izquierdo y se refleja para el derecho; blob() lo
// convierte en una curva suave que pasa por los puntos medios de cada lado.

/** Cada figura ocupa 100 de ancho (centro en x = 50) y 0–225 de alto; la espalda va desplazada. */
export const MAP_FIGURE_W = 100;
export const MAP_GAP = 12;
export const MAP_W = MAP_FIGURE_W * 2 + MAP_GAP;
export const MAP_H = 236;
export const BACK_X = MAP_FIGURE_W + MAP_GAP;

const n = (v) => String(Math.round(v * 10) / 10);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Curva cerrada suave por los puntos medios del polígono [pts] (los vértices hacen de control). */
export function blob(pts) {
  const m = pts.map((p, i) => mid(p, pts[(i + 1) % pts.length]));
  let d = `M${n(m.at(-1)[0])} ${n(m.at(-1)[1])}`;
  pts.forEach((p, i) => { d += `Q${n(p[0])} ${n(p[1])} ${n(m[i][0])} ${n(m[i][1])}`; });
  return `${d}Z`;
}

/** Rectángulo de esquinas redondeadas (bloques del abdomen). */
function rounded(x, y, w, hgt, r) {
  return `M${n(x + r)} ${n(y)}H${n(x + w - r)}Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + r)}V${n(y + hgt - r)}`
    + `Q${n(x + w)} ${n(y + hgt)} ${n(x + w - r)} ${n(y + hgt)}H${n(x + r)}Q${n(x)} ${n(y + hgt)} ${n(x)} ${n(y + hgt - r)}`
    + `V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}Z`;
}

const mirror = (pts) => pts.map(([x, y]) => [100 - x, y]);
const shift = (pts, dx) => pts.map(([x, y]) => [x + dx, y]);

// Contorno del lado izquierdo, del cuello al pie y de vuelta por la entrepierna
const OUTLINE_LEFT = [
  [45, 25], [44, 33], [33, 37], [24, 41], [20, 50], [19, 64], [17, 80], [15, 96], [13, 111],
  [10, 120], [11, 129], [16, 130], [19, 121], [19, 111], [23, 96], [26, 82], [28, 68], [30, 60],
  [31, 74], [33, 92], [31, 104], [30, 118], [31, 140], [33, 156], [33, 166], [31, 182], [34, 200],
  [36, 212], [32, 220], [36, 225], [45, 224], [46, 212], [45, 196], [47, 176], [46, 161], [48, 142], [50, 124],
];
const OUTLINE = [...OUTLINE_LEFT, ...mirror(OUTLINE_LEFT).reverse().slice(1)];
const HEAD = [[50, 1], [60, 4], [61, 16], [57, 26], [50, 29], [43, 26], [39, 16], [40, 4]];

// Piezas de un lado [zona, polígono]; se reflejan para el otro
const FRONT_SIDE = [
  ['UPPER_BACK', [[46, 29], [44, 34], [36, 37.5], [47, 37]]],
  ['DELT_LAT', [[30, 38], [24, 41], [21, 48], [22, 55], [25, 49], [27, 42]]],
  ['DELT_ANT', [[32, 39], [28.5, 43], [26.5, 50], [25.5, 57], [30, 53], [33, 46], [34, 41]]],
  ['CHEST', [[35, 40], [49, 41], [49, 55], [42, 59], [35, 57], [31.5, 51], [33, 44]]],
  ['BICEPS', [[24.5, 58], [28.5, 56], [28.5, 67], [26.5, 79], [22, 79], [21, 67]]],
  ['FOREARMS', [[21.5, 84], [25.5, 84], [24.5, 96], [20.5, 110], [16.5, 110], [17, 98]]],
  ['OBLIQUES', [[34, 60], [41, 62], [41.5, 95], [35.5, 93], [33, 78]]],
  ['QUADS', [[31.5, 108], [39, 110], [43.5, 123], [44.5, 150], [38, 155], [33, 148], [31, 128]]],
  ['ADDUCTORS', [[42, 113], [49.5, 124], [48.5, 140], [46, 142], [44.5, 124]]],
  ['CALVES', [[33.5, 167], [37.5, 166], [38.5, 181], [36.5, 199], [33.5, 197], [32.5, 181]]],
  ['CALVES', [[41, 166], [45.5, 167], [45.5, 184], [43, 197], [41, 186]]],
];
const BACK_SIDE = [
  ['DELT_LAT', [[29, 37.5], [23.5, 40], [20.5, 47], [21.5, 54], [23.5, 48], [26.5, 41.5]]],
  ['DELT_POST', [[31.5, 39], [27.5, 42.5], [24.5, 49], [24.5, 56], [29.5, 51.5], [33.5, 43]]],
  ['TRICEPS', [[24.5, 58], [28.5, 57], [28.5, 70], [26.5, 80], [22, 80], [21, 68]]],
  ['FOREARMS', [[21.5, 84], [25.5, 84], [24.5, 96], [20.5, 110], [16.5, 110], [17, 98]]],
  ['LATS', [[34, 45], [41, 47], [47, 64], [46, 79], [40.5, 89], [35, 78], [31.5, 60]]],
  ['GLUTES', [[32, 106], [42, 103], [49.5, 108], [49.5, 124], [40, 128], [32, 122]]],
  ['HAMSTRINGS', [[32, 131], [40, 130], [48, 134], [45.5, 154], [38.5, 157], [33, 149]]],
  ['CALVES', [[32.5, 166], [39, 162], [46.5, 166], [45.5, 184], [40.5, 197], [34.5, 194], [32, 180]]],
];
// Piezas centrales (simétricas por sí mismas)
const BACK_CENTER = [
  ['UPPER_BACK', [[50, 27], [56, 33], [68, 37.5], [59, 42], [53, 58], [50, 63], [47, 58], [41, 42], [32, 37.5], [44, 33]]],
  ['LOWER_BACK', [[50, 68], [53, 74], [58, 89], [57, 101], [50, 103], [43, 101], [42, 89], [47, 74]]],
];

const ABS = [61, 71, 81].flatMap((y, row) => [43.2, 50.8].map((x) => rounded(x, y, 6, row === 2 ? 11 : 9, 2)));
ABS.push(rounded(44.5, 94, 11, 11, 4));

function figure(side, center, dx) {
  const parts = [[null, blob(shift(OUTLINE, dx))], [null, blob(shift(HEAD, dx))]];
  for (const [key, pts] of center) parts.push([key, blob(shift(pts, dx))]);
  for (const [key, pts] of side) {
    parts.push([key, blob(shift(pts, dx))]);
    parts.push([key, blob(shift(mirror(pts), dx))]);
  }
  return parts;
}

/**
 * Piezas del mapa en orden de dibujo: [clave de la zona (load.js) o null si es silueta, trazado
 * SVG]. Frente en x 0–100 y espalda en x BACK_X–MAP_W; alto 0–225 (debajo, los rótulos).
 */
export const BODY_PARTS = [
  ...figure(FRONT_SIDE, [], 0),
  ...ABS.map((d) => ['ABS', d]),
  ...figure(BACK_SIDE, BACK_CENTER, BACK_X),
];
