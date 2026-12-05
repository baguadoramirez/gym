// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Navegación por la dirección (#/seccion/…): funciona con atrás del navegador y del móvil.

import { createStore } from './dom.js';

const parse = () => {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { section: parts[0] || 'inicio', args: parts.slice(1) };
};

export const route = createStore(parse());
window.addEventListener('hashchange', () => route.set(parse()));

export function navigate(section, ...args) {
  const hash = '#/' + [section, ...args].map(encodeURIComponent).join('/');
  if (location.hash !== hash) location.hash = hash;
}

export const back = () => history.back();
