// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Piezas de Tests: formato, cifras, gráfico de una serie, sensores en directo y exportar a CSV.

import { h, useEffect, useRef, useState } from '../../ui/dom.js';
import { Icon } from '../../ui/icons.js';
import { XYChart, niceAxis } from '../../ui/charts.js';
import { ChipRow } from '../../ui/components.js';
import { listenMotion } from '../../ui/motion.js';
import { formatFixed } from '../../data/text.js';

export const ACCENT = '#F97316';
export const BLUE = '#2563EB';

export const fmt = (value, digits = 1) => (value == null || !Number.isFinite(value) ? '—' : formatFixed(value, digits));
export const num = (o, key) => (typeof o?.[key] === 'number' ? o[key] : null);

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const two = (n) => String(n).padStart(2, '0');
const local = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? null : d; };
/** "04/12, 19:30" */
export const formatTestDate = (iso) => { const d = local(iso); return d ? `${two(d.getDate())}/${two(d.getMonth() + 1)}, ${two(d.getHours())}:${two(d.getMinutes())}` : String(iso); };
/** "4 dic, 19:30" */
export const formatPocketDate = (iso) => { const d = local(iso); return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}` : String(iso); };

/** Cifras en dos columnas: [[etiqueta, valor]]. */
export const Stats = ({ items }) => h('div', { class: 'stat-grid' }, items.map(([label, value]) => h('div', { key: label, class: 'tile stat' },
  h('div', { class: 'small muted' }, label), h('div', { class: 'stat-value' }, value))));

/** Gráfico de una serie (resultado de un test o del contador): lines [{ label, values, color }], markers [[t, valor]]. */
export function SeriesChart({ t, lines, markers = [], beginAtZero = false }) {
  if (t.length < 2) return null;
  const all = lines.flatMap((l) => l.values).filter(Number.isFinite);
  const y = niceAxis(Math.min(...all), Math.max(...all), 5, (v, step) => (step < 1 ? fmt(v, 1) : String(Math.round(v))), { fromZero: beginAtZero });
  const xMax = t.at(-1);
  const x = niceAxis(0, xMax, 6, (v, step) => `${step < 1 ? fmt(v, 1) : Math.round(v)} s`);
  x.max = xMax;
  x.ticks = x.ticks.filter(([v]) => v <= xMax + 1e-9);
  const legend = [...lines.map((l) => [l.label, l.color]), ...(markers.length ? [['Repetición', BLUE]] : [])];
  return h('div', null,
    h(XYChart, {
      height: 200, left: 40, label: lines.map((l) => l.label).join(' y '), x, y,
      lines: lines.map((l) => ({ points: l.values.map((v, i) => [t[i], v]), color: l.color })),
      markers: markers.map(([mx, my]) => ({ x: mx, y: my, color: BLUE, r: 5 })),
    }),
    h('div', { class: 'wrap legends', style: { justifyContent: 'center' } }, legend.map(([label, color]) => h('span', { key: label, class: 'legend' }, h('i', { style: { '--c': color } }), label))));
}

/** Los datos completos de la última grabación en un CSV (se descarga). */
export function exportCsv(test, samples) {
  const t0 = samples[0]?.t ?? 0;
  const rows = ['t_s,ax,ay,az,gx_deg_s,gy_deg_s,gz_deg_s', ...samples.map((s) => [s.t - t0, s.ax, s.ay, s.az, s.gx, s.gy, s.gz].map((v) => v.toFixed(4)).join(','))];
  const name = `test-${test.type}-${String(test.date).slice(0, 19).replace(/[:T]/g, '-')}.csv`;
  const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return `Descargado: ${name}`;
}

// ---------- Sensores en directo: últimos 10 s ----------

const AXIS_COLORS = ['#EF4444', '#22C55E', '#3B82F6'];
const WINDOW_MS = 10_000;

export function LiveSensors() {
  const [gyro, setGyro] = useState(false);
  const [paused, setPaused] = useState(false);
  const [, setFrame] = useState(0);
  const buffer = useRef([]);
  const range = useRef(12);
  const got = useRef(false);
  useEffect(() => {
    if (paused) return undefined;
    const stop = listenMotion((s) => {
      const now = performance.now();
      got.current = true;
      buffer.current.push([now, s]);
      while (buffer.current.length && buffer.current[0][0] < now - WINDOW_MS - 500) buffer.current.shift();
    });
    const id = setInterval(() => setFrame((f) => f + 1), 66);
    return () => { stop(); clearInterval(id); };
  }, [paused]);
  const values = (s) => (gyro ? [s.gx, s.gy, s.gz] : [s.ax, s.ay, s.az]);
  const minRange = gyro ? 60 : 12;
  const now = paused ? (buffer.current.at(-1)?.[0] ?? performance.now()) : performance.now();
  const visible = buffer.current.filter(([at]) => at >= now - WINDOW_MS);
  // Escala simétrica que se adapta poco a poco a la señal
  const peak = visible.reduce((m, [, s]) => Math.max(m, ...values(s).map(Math.abs)), 0);
  const target = Math.max(minRange, peak * 1.15);
  range.current = target > range.current ? target : range.current + (target - range.current) * 0.03;
  const shown = range.current;
  const W = 320; const H = 160; const pad = 4;
  const y = (v) => pad + (H - 2 * pad) / 2 - (v / shown) * ((H - 2 * pad) / 2);
  const x = (at) => ((at - (now - WINDOW_MS)) / WINDOW_MS) * W;
  const last = visible.at(-1)?.[1];
  return h('div', null,
    h('div', { class: 'row', style: { marginTop: '20px' } },
      h('h2', { class: 'section-header grow', style: { margin: 0 } }, 'Sensores en directo'),
      h('button', { class: 'chip', onClick: () => { if (paused) buffer.current = []; setPaused(!paused); } }, h(Icon, { name: paused ? 'play' : 'pause', size: 18 }), paused ? 'Seguir' : 'Pausa')),
    h('div', { style: { margin: '6px 0' } }, h(ChipRow, { options: [[false, 'Acelerómetro'], [true, 'Giroscopio']], selected: gyro, onSelect: (g) => { setGyro(g); range.current = g ? 60 : 12; } })),
    h('div', { class: 'card live-chart' },
      h('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Gráfico de los últimos 10 segundos del sensor' },
        [0, shown / 2, -shown / 2].map((v) => h('line', { key: v, x1: 0, x2: W, y1: y(v), y2: y(v), class: 'chart-grid', 'vector-effect': 'non-scaling-stroke' })),
        [2, 4, 6, 8].map((s) => h('line', { key: `t${s}`, x1: (s / 10) * W, x2: (s / 10) * W, y1: pad, y2: H - pad, class: 'chart-grid', 'stroke-dasharray': '3 4', 'vector-effect': 'non-scaling-stroke' })),
        [0, 1, 2].map((axis) => h('path', {
          key: axis, d: visible.map(([at, s], i) => `${i ? 'L' : 'M'}${x(at).toFixed(1)},${y(values(s)[axis]).toFixed(1)}`).join(''),
          class: 'chart-line', stroke: AXIS_COLORS[axis], 'vector-effect': 'non-scaling-stroke',
        }))),
      h('span', { class: 'live-label top' }, `+${Math.round(shown / 2)}`),
      h('span', { class: 'live-label bottom' }, `−${Math.round(shown / 2)}`),
      h('span', { class: 'live-label left' }, '−10 s'),
      h('span', { class: 'live-label right' }, 'ahora')),
    last ? [
      h('div', { key: 'v', style: { marginTop: '6px' } },
        ['X', 'Y', 'Z'].map((a, i) => h('span', { key: a }, h('strong', { style: { color: AXIS_COLORS[i] } }, `${a} `), `${fmt(values(last)[i], 2)}   `)),
        h('strong', null, '|·| '), `${fmt(Math.hypot(...values(last)), 2)} ${gyro ? '°/s' : 'm/s²'}`),
      h('div', { key: 'l', class: 'small muted' }, gyro ? 'Velocidad de giro' : 'Aceleración (incluye la gravedad)'),
    ] : !got.current ? h('div', { class: 'small muted', style: { marginTop: '6px' } }, 'Esperando datos del sensor… (en el ordenador no hay sensores de movimiento)') : null);
}
