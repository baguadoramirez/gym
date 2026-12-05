// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Diálogos: centrado (avisos, formularios cortos) o a pantalla completa (buscador, editor).
// Se cierran con Escape o tocando fuera (los centrados).

import { h, useEffect } from './dom.js';

export function Dialog({ title, onClose, full = false, actions = null, headerExtra = null, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => { removeEventListener('keydown', onKey); document.body.classList.remove('modal-open'); };
  }, []);
  return h('div', { class: `dialog-layer${full ? ' full' : ''}` },
    full ? null : h('div', { class: 'scrim', onClick: onClose }),
    h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'dialog-head' }, h('h2', null, title), headerExtra),
      h('div', { class: 'dialog-body' }, children),
      actions ? h('div', { class: 'dialog-actions' }, actions) : null));
}

/** Pregunta de sí o no: [confirm] es el texto del botón que hace la acción. */
export function ConfirmDialog({ title, text, confirm, cancel = 'Cancelar', danger = false, onConfirm, onClose }) {
  return h(Dialog, {
    title, onClose,
    actions: [
      h('button', { key: 'c', class: 'text-btn', onClick: onClose }, cancel),
      h('button', { key: 'o', class: `text-btn${danger ? ' danger' : ''}`, onClick: () => { onClose(); onConfirm(); } }, confirm),
    ],
  }, h('p', { class: 'dialog-text' }, text));
}
