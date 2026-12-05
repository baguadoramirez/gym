// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Gráficos en SVG (sin librerías): línea con tendencia y récords, anillo de
// reparto y comparación con eje de fechas. Tocar o deslizar en horizontal elige un punto.

import { h, useEffect, useRef, useState } from './dom.js';
import { daysBetween, addDays } from '../data/text.js';

export const TREND_BLUE = '#2563EB';
const LEFT = 44;
const RIGHT = 10;
const TOP = 10;
const BOTTOM = 24;

/** Paso "bonito" para las marcas del eje (1, 2, 2,5, 5 × 10ⁿ). */
export function niceStep(range, ticks) {
  const raw = range / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const n = raw / magnitude;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * magnitude;
}

/** Escala vertical con un 10 % de margen: { yMin, yMax, step }. */
export function yScale(values) {
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = rawMax > rawMin ? (rawMax - rawMin) * 0.1 : Math.max(1, Math.abs(rawMax) * 0.05);
  const step = niceStep(Math.max(1e-6, rawMax - rawMin + 2 * pad), 4);
  return { yMin: Math.floor((rawMin - pad) / step) * step, yMax: Math.ceil((rawMax + pad) / step) * step, step };
}

/** Ancho real del contenedor (se repinta al cambiar). */
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(Math.round(el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** Tocar y arrastrar en horizontal: llama a [pick] con la x dentro del gráfico. */
// [drag]: useRef del componente (el estado del dedo sobrevive a los repintados)
function pointerProps(pick, drag) {
  const at = (e) => pick(e.clientX - e.currentTarget.getBoundingClientRect().left);
  const up = () => { drag.current = false; };
  return {
    onPointerDown: (e) => { drag.current = true; at(e); },
    onPointerMove: (e) => { if (drag.current) at(e); },
    onPointerUp: up, onPointerLeave: up, onPointerCancel: up,
  };
}

function YGrid({ yMin, yMax, step, y, right, formatY }) {
  const ticks = [];
  for (let t = yMin; t <= yMax + step / 2; t += step) ticks.push(t);
  return h('g', null, ticks.map((t) => h('g', { key: String(t) },
    h('line', { x1: LEFT, x2: right, y1: y(t), y2: y(t), class: 'chart-grid' }),
    h('text', { x: LEFT - 6, y: y(t), class: 'chart-label', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, formatY(t)))));
}

const XLabel = ({ x, width, text, bottom }) => h('text', {
  x: Math.min(Math.max(x, 18), width - 18), y: bottom + 16, class: 'chart-label', 'text-anchor': 'middle',
}, text);

/**
 * Línea con eje de categorías (una sesión = un hueco): valores, tendencia discontinua, récords
 * como puntos grandes y el punto elegido.
 */
export function LineChart({ values, trend, records, xLabels, selected, onSelect, formatY, height = 240, color = 'var(--primary)', label = 'Gráfico' }) {
  const [ref, width] = useWidth();
  const drag = useRef(false);
  const n = values.length;
  const right = width - RIGHT;
  const bottom = height - BOTTOM;
  const { yMin, yMax, step } = yScale([...values, ...trend]);
  const x = (i) => (n === 1 ? (LEFT + right) / 2 : LEFT + ((right - LEFT) * i) / (n - 1));
  const y = (v) => bottom - ((v - yMin) / (yMax - yMin)) * (bottom - TOP);
  const pick = (px) => { if (n) onSelect(n === 1 ? 0 : Math.min(n - 1, Math.max(0, Math.round(((px - LEFT) / (right - LEFT)) * (n - 1))))); };
  const path = (list) => list.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const spacing = n > 1 ? (right - LEFT) / (n - 1) : Infinity;
  const normal = spacing >= 12 ? 3.5 : spacing >= 6 ? 2 : 0;
  const recordR = normal < 3.5 ? 4 : 5;
  const count = Math.min(5, n);
  const shown = [...new Set([...Array(count).keys()].map((k) => (count === 1 ? 0 : Math.round((k * (n - 1)) / (count - 1)))))];
  return h('div', { ref, class: 'chart', style: { height: `${height}px` } },
    width > 0 ? h('svg', { width, height, role: 'img', 'aria-label': `${label}: ${n} sesiones`, ...pointerProps(pick, drag) },
      h(YGrid, { yMin, yMax, step, y, right, formatY }),
      shown.map((i) => h(XLabel, { key: `x${i}`, x: x(i), width, text: xLabels[i], bottom })),
      n > 1 ? h('path', { d: path(trend), class: 'chart-trend', stroke: TREND_BLUE }) : null,
      n > 1 ? h('path', { d: path(values), class: 'chart-line', stroke: color }) : null,
      values.map((v, i) => (records[i]
        ? h('circle', { key: i, cx: x(i), cy: y(v), r: recordR, fill: color })
        : normal > 0 || n === 1 ? h('circle', { key: i, cx: x(i), cy: y(v), r: n === 1 ? 3.5 : normal, class: 'chart-dot', stroke: color }) : null)),
      selected != null && selected < n ? h('g', null,
        h('line', { x1: x(selected), x2: x(selected), y1: TOP, y2: bottom, class: 'chart-cursor' }),
        h('circle', { cx: x(selected), cy: y(values[selected]), r: 6, class: 'chart-selected' })) : null) : null);
}

/** Anillo de reparto. Tocar un sector lo elige (y los demás se atenúan). */
export function DonutChart({ slices, colorOf, selected, onSelect, center, size = 200 }) {
  const total = Math.max(1e-6, slices.reduce((a, [, v]) => a + v, 0));
  const stroke = size * 0.18;
  const r = (size - stroke) / 2;
  const c = size / 2;
  let start = -90;
  const arc = (from, sweep) => {
    const a0 = (from * Math.PI) / 180;
    const a1 = ((from + sweep) * Math.PI) / 180;
    return `M${c + r * Math.cos(a0)},${c + r * Math.sin(a0)} A${r},${r} 0 ${sweep > 180 ? 1 : 0} 1 ${c + r * Math.cos(a1)},${c + r * Math.sin(a1)}`;
  };
  return h('div', { class: 'donut' },
    h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': 'Reparto de series por grupo muscular' },
      slices.map(([name, value]) => {
        const sweep = (value / total) * 360;
        const from = start;
        start += sweep;
        const isSel = name === selected;
        return h('path', {
          key: name, d: arc(from + 0.6, Math.min(359.4, Math.max(0.5, sweep - 1.2))), fill: 'none', stroke: colorOf(name),
          'stroke-width': isSel ? stroke * 1.12 : stroke, opacity: selected == null || isSel ? 1 : 0.35, class: 'donut-slice',
          onClick: () => onSelect(name), 'aria-label': name,
        });
      }),
      h('text', { x: c, y: c, class: 'donut-center', 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, center)));
}

/** Series con eje de fechas real: [{ label, points: [[fecha, valor]], color }]; elegir da una fecha. */
export function CompareChart({ series, selected, onSelect, formatY, height = 240 }) {
  const [ref, width] = useWidth();
  const drag = useRef(false);
  const shown = series.filter((s) => s.points.length);
  const dates = shown.flatMap((s) => s.points.map((p) => p[0])).sort();
  if (!dates.length) return null;
  const first = dates[0];
  const last = dates.at(-1);
  const span = Math.max(1, daysBetween(first, last));
  const right = width - RIGHT;
  const bottom = height - BOTTOM;
  const { yMin, yMax, step } = yScale(shown.flatMap((s) => s.points.map((p) => p[1])));
  const x = (d) => LEFT + ((right - LEFT) * daysBetween(first, d)) / span;
  const y = (v) => bottom - ((v - yMin) / (yMax - yMin)) * (bottom - TOP);
  const multiYear = first.slice(0, 4) !== last.slice(0, 4);
  const fmt = (d) => (multiYear ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}` : `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`);
  const ticks = [...new Set([0, 1, 2, 3, 4].map((k) => addDays(first, Math.round((k * span) / 4))))];
  const pick = (px) => onSelect(addDays(first, Math.round(Math.min(1, Math.max(0, (px - LEFT) / (right - LEFT))) * span)));
  return h('div', { ref, class: 'chart', style: { height: `${height}px` } },
    width > 0 ? h('svg', { width, height, role: 'img', 'aria-label': `Evolución: ${shown.map((s) => s.label).join(' y ')}`, ...pointerProps(pick, drag) },
      h(YGrid, { yMin, yMax, step, y, right, formatY }),
      ticks.map((d) => h(XLabel, { key: d, x: x(d), width, text: fmt(d), bottom })),
      shown.map((s) => h('g', { key: s.label },
        h('path', { d: s.points.map(([d, v], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(''), class: 'chart-line', stroke: s.color }),
        s.points.map(([d, v]) => h('circle', { key: d, cx: x(d), cy: y(v), r: 3, class: 'chart-dot', stroke: s.color })))),
      selected && selected >= first && selected <= last ? h('g', null,
        h('line', { x1: x(selected), x2: x(selected), y1: TOP, y2: bottom, class: 'chart-cursor' }),
        shown.map((s) => {
          const p = s.points.reduce((b, q) => (Math.abs(daysBetween(q[0], selected)) < Math.abs(daysBetween(b[0], selected)) ? q : b));
          return h('circle', { key: s.label, cx: x(p[0]), cy: y(p[1]), r: 5, fill: s.color });
        })) : null) : null);
}

/**
 * Gráfico x/y genérico (carga, tests): ejes con marcas, líneas (con relleno, discontinuas
 * o cortadas en tramos), líneas horizontales y verticales de referencia y puntos.
 *   lines:  [{ points: [[x, y]], color, dashed, fill, width, breakAt }] (breakAt: hueco en x que corta la línea)
 *   x / y:  { min, max, ticks: [[valor, texto]] }
 *   hlines: [{ y, color, dash }] · vlines: [{ x, color, label }] · markers: [{ x, y, color, r, ring }]
 *   cursor: x elegida (línea vertical) · onPick(x): tocar o deslizar elige una x
 */
export function XYChart({ lines = [], x, y, hlines = [], vlines = [], markers = [], cursor = null, onPick = null, height = 220, label = 'Gráfico', left = LEFT }) {
  const [ref, width] = useWidth();
  const drag = useRef(false);
  const right = width - RIGHT;
  const bottom = height - BOTTOM;
  const spanX = x.max - x.min || 1;
  const spanY = y.max - y.min || 1;
  const px = (v) => left + ((v - x.min) / spanX) * (right - left);
  const py = (v) => bottom - ((v - y.min) / spanY) * (bottom - TOP);
  const pick = (p) => onPick?.(x.min + Math.min(1, Math.max(0, (p - left) / (right - left))) * spanX);
  const pieces = (line) => {
    const out = [];
    line.points.forEach((p, i) => {
      if (i === 0 || (line.breakAt != null && p[0] - line.points[i - 1][0] > line.breakAt)) out.push([p]); else out.at(-1).push(p);
    });
    return out;
  };
  const d = (pts) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)},${py(b).toFixed(1)}`).join('');
  return h('div', { ref, class: 'chart', style: { height: `${height}px` } },
    width > 0 ? h('svg', { width, height, role: 'img', 'aria-label': label, ...(onPick ? pointerProps(pick, drag) : {}) },
      y.ticks.map(([v, text]) => h('g', { key: `y${v}` },
        h('line', { x1: left, x2: right, y1: py(v), y2: py(v), class: 'chart-grid' }),
        h('text', { x: left - 6, y: py(v), class: 'chart-label', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, text))),
      x.ticks.map(([v, text]) => h(XLabel, { key: `x${v}`, x: px(v), width, text, bottom })),
      lines.map((line, k) => h('g', { key: `l${k}` }, pieces(line).map((pts, j) => h('g', { key: j },
        line.fill && pts.length > 1 ? h('path', { d: `${d(pts)}L${px(pts.at(-1)[0]).toFixed(1)},${bottom}L${px(pts[0][0]).toFixed(1)},${bottom}Z`, fill: line.color, 'fill-opacity': 0.12, stroke: 'none' }) : null,
        h('path', { d: d(pts), class: 'chart-line', stroke: line.color, 'stroke-width': line.width ?? 2, 'stroke-dasharray': line.dashed ? '7 5' : null }))))),
      hlines.map((l, k) => h('line', { key: `h${k}`, x1: left, x2: right, y1: py(l.y), y2: py(l.y), stroke: l.color, 'stroke-width': 1.5, 'stroke-dasharray': l.dash ?? '7 5' })),
      vlines.map((l, k) => h('g', { key: `v${k}` },
        h('line', { x1: px(l.x), x2: px(l.x), y1: TOP, y2: bottom, stroke: l.color, 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }),
        l.label ? h('text', { x: Math.max(left, px(l.x) - 3), y: TOP + 11, fill: l.color, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'end' }, l.label) : null)),
      cursor != null ? h('line', { x1: px(cursor), x2: px(cursor), y1: TOP, y2: bottom, class: 'chart-cursor' }) : null,
      markers.map((m, k) => h('circle', { key: `m${k}`, cx: px(m.x), cy: py(m.y), r: m.r ?? 4, fill: m.ring ? 'none' : m.color, stroke: m.ring ? m.color : null, 'stroke-width': m.ring ? 2 : null }))) : null);
}

/** Marcas "bonitas" de min a max (incluidos): [[valor, texto]] y la escala redondeada. */
export function niceAxis(lo, hi, count, format = (v) => String(Math.round(v)), { fromZero = false } = {}) {
  let min = fromZero ? Math.min(0, lo) : lo;
  let max = fromZero ? Math.max(0, hi) : hi;
  if (max - min < 1e-9) max = min + 1;
  const step = niceStep(max - min, count);
  min = Math.floor(min / step + 1e-9) * step;
  max = Math.ceil(max / step - 1e-9) * step;
  const ticks = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push([Number(v.toFixed(6)), format(v, step)]);
  return { min, max, ticks, step };
}
