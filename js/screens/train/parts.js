// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Piezas pequeñas de Entrenar.

import { h } from '../../ui/dom.js';

export const Segment = ({ label, active, onClick, class: cls = '' }) =>
  h('button', { class: `chip segment${active ? ' active' : ''} ${cls}`.trim(), 'aria-pressed': active ? 'true' : 'false', onClick }, label);

export const OptionRow = ({ title, subtitle, onClick }) =>
  h('button', { class: 'card option-row', onClick }, h('strong', null, title), h('span', { class: 'muted small' }, subtitle));

export const Hint = ({ children }) => h('p', { class: 'hint' }, children);
export const Label = ({ children }) => h('h3', { class: 'label' }, children);

/** Cabecera plegable (▸/▾) de un grupo de rutinas. */
export const FoldHeader = ({ title, count, open, onToggle }) =>
  h('button', { class: 'fold-header', 'aria-expanded': open ? 'true' : 'false', onClick: onToggle },
    h('span', { class: 'fold-arrow', 'aria-hidden': 'true' }, open ? '▾' : '▸'),
    h('strong', { class: 'grow' }, title),
    h('span', { class: 'muted' }, count));

/** Medalla de "terminado": vacía, se va llenando (sector) con [progress] 0–1; hecha, azul con ✓. */
export function FinishBadge({ progress = 0, done = false, size = 22, onClick = null }) {
  const r = size / 2;
  const p = Math.min(1, Math.max(0, progress));
  const inner = r - 1.5;
  let sector = null;
  if (!done && p > 0) {
    if (p >= 1) sector = h('circle', { cx: r, cy: r, r: inner, fill: 'var(--finish)' });
    else {
      const a = 2 * Math.PI * p - Math.PI / 2;
      const x = r + inner * Math.cos(a);
      const y = r + inner * Math.sin(a);
      sector = h('path', { d: `M${r},${r} L${r},${r - inner} A${inner},${inner} 0 ${p > 0.5 ? 1 : 0} 1 ${x},${y} Z`, fill: 'var(--finish)' });
    }
  }
  const check = done || p >= 1
    ? h('path', { d: `M${r - r * 0.42},${r + r * 0.02} L${r - r * 0.12},${r + r * 0.32} L${r + r * 0.44},${r - r * 0.3}`, fill: 'none', stroke: '#fff', 'stroke-width': r * 0.22, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
    : null;
  const svg = h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' },
    done ? h('circle', { cx: r, cy: r, r, fill: 'var(--finish)' }) : h('circle', { cx: r, cy: r, r: r - 0.75, fill: 'none', stroke: 'var(--outline)', 'stroke-width': 1.5 }),
    sector, check);
  const label = done ? 'Ejercicio terminado' : 'Ejercicio sin terminar';
  return onClick
    ? h('button', { class: 'badge-btn', onClick, 'aria-label': `${label}. Tocar para quitar la marca` }, svg)
    : h('span', { class: 'badge-btn', role: 'img', 'aria-label': label }, svg);
}
