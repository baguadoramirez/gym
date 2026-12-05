// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Piezas comunes: tarjeta, sección, cinta ‹ ›, chips y avisos.

import { h, createStore, useStore } from './dom.js';
import { Icon } from './icons.js';

/** Tarjeta: contenedor principal. Con onClick se puede tocar entera. */
export function Card({ onClick, pad = true, class: cls = '', children, ...rest }) {
  return h(onClick ? 'div' : 'div', {
    class: `card${pad ? ' pad' : ''}${onClick ? ' clickable' : ''} ${cls}`.trim(),
    onClick, role: onClick ? 'button' : null, tabindex: onClick ? 0 : null,
    onKeyDown: onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(e); } } : null,
    ...rest,
  }, children);
}

export const SectionHeader = ({ children }) => h('h2', { class: 'section-header' }, children);
export const SectionNote = ({ children }) => h('p', { class: 'section-note' }, children);

/** Cinta de navegación: ‹ › en cápsula, título y subtítulo; con onCalendar, tocar el título abre el calendario. */
export function PeriodBar({ title, subtitle, accent = false, onPrev, onNext, onCalendar, prevLabel = 'Anterior', nextLabel = 'Siguiente' }) {
  const center = [h('div', { class: 'title' }, title, onCalendar ? h(Icon, { name: 'calendar', size: '1em', class: 'inline accent' }) : null), subtitle ? h('div', { class: `subtitle${accent ? ' accent' : ''}` }, subtitle) : null];
  return h('div', { class: 'period-bar' },
    h('button', { class: 'chip arrow', disabled: !onPrev, onClick: onPrev, 'aria-label': prevLabel }, '‹'),
    onCalendar ? h('button', { class: 'center', onClick: onCalendar, 'aria-label': `${title}: elegir en el calendario` }, center) : h('div', { class: 'center' }, center),
    h('button', { class: 'chip arrow', disabled: !onNext, onClick: onNext, 'aria-label': nextLabel }, '›'));
}

/** Fila de chips para elegir una opción. options: [[valor, texto]]. */
export function ChipRow({ options, selected, onSelect }) {
  return h('div', { class: 'chip-row', role: 'tablist' }, options.map(([value, label]) => h('button', {
    key: String(value), class: `chip${value === selected ? ' active' : ''}`, role: 'tab', 'aria-selected': value === selected ? 'true' : 'false',
    onClick: () => onSelect(value),
  }, label)));
}

// Aviso breve en la parte de abajo
const toastStore = createStore(null);
let toastTimer = 0;
export function toast(text) {
  clearTimeout(toastTimer);
  toastStore.set(text);
  toastTimer = setTimeout(() => toastStore.set(null), 3500);
}
export function Toast() {
  const text = useStore(toastStore);
  return text ? h('div', { class: 'toast', role: 'status' }, text) : null;
}
