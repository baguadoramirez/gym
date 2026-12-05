// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Preferencias de pantalla (en este navegador): tema, tamaño de letra y estilo cristal.

import { createStore } from './dom.js';

const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento: solo esta vez */ } };

export const FONT_MIN = 0.8;
export const FONT_MAX = 1.2;
const snap = (v) => Math.round(Math.min(FONT_MAX, Math.max(FONT_MIN, v)) * 20) / 20;

/** Bordes de las tarjetas de cristal. */
export const CARD_EDGES = [
  ['shadow', 'Sombra (sin borde)'], ['none', 'Sin borde'], ['ambient', 'Brillo ambiental'],
  ['soft', 'Brillo tenue'], ['default', 'Brillo blanco'], ['outline', 'Contorno del tema'],
];
const edgeOf = (v) => (CARD_EDGES.some(([k]) => k === v) ? v : 'shadow');

export const display = createStore({
  theme: read('theme', 'dark'), fontScale: snap(Number(read('fontScale', '1')) || 1),
  glass: read('glass', '0') === '1', cardEdge: edgeOf(read('cardEdge', 'shadow')),
});

export function apply({ theme, fontScale, glass = false, cardEdge = 'shadow' }) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  // Cristal: solo con el estilo activado (con "reducir transparencia" del sistema, lo quita el CSS)
  if (glass) { root.dataset.glass = ''; root.dataset.edge = cardEdge; } else { delete root.dataset.glass; delete root.dataset.edge; }
  document.documentElement.style.setProperty('--font-scale', String(fontScale));
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || '#0B0B0C');
}

export function setTheme(theme) {
  write('theme', theme);
  display.set({ ...display.get(), theme });
  apply(display.get());
}

export function setFontScale(v) {
  const fontScale = snap(v);
  write('fontScale', String(fontScale));
  display.set({ ...display.get(), fontScale });
  apply(display.get());
}

export function setGlass(on) {
  write('glass', on ? '1' : '0');
  display.set({ ...display.get(), glass: !!on });
  apply(display.get());
}

export function setCardEdge(edge) {
  const cardEdge = edgeOf(edge);
  write('cardEdge', cardEdge);
  display.set({ ...display.get(), cardEdge });
  apply(display.get());
}
