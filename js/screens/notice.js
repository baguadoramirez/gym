// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Aviso de salud: se acepta una vez al empezar (sin datos en el navegador) y sigue en Ajustes ›
// Acerca de. La aceptación se guarda en este navegador.

import { h, useState } from '../ui/dom.js';

const KEY = 'noticeAccepted';
const VERSION = '1';

export const NOTICE = [
  'GymTracker es una herramienta para apuntar tus entrenamientos. No es un producto sanitario ni sustituye el consejo de un médico, fisioterapeuta o entrenador.',
  'La recuperación, la carga, el 1RM estimado, las tendencias y los resultados de los tests son estimaciones orientativas calculadas a partir de lo que registras; pueden no ser exactas.',
  'Entrena dentro de tus posibilidades. Si tienes dolor, una lesión o una condición médica, o tienes dudas, consulta a un profesional antes de seguir.',
];

export function noticeAccepted() {
  try { return localStorage.getItem(KEY) === VERSION; } catch { return false; }
}

function accept() {
  try { localStorage.setItem(KEY, VERSION); } catch { /* sin almacenamiento: se volverá a pedir */ }
}

export const NoticeText = () => h('div', null, NOTICE.map((p, i) => h('p', { key: i, class: 'small muted' }, p)));

/** Pantalla de bienvenida: hay que marcar que se ha leído el aviso para continuar. */
export function NoticeGate({ onAccept }) {
  const [read, setRead] = useState(false);
  return h('div', { class: 'screen notice-gate' },
    h('h1', { style: { margin: '8px 0 4px' } }, 'Antes de empezar'),
    h('p', { class: 'muted', style: { marginTop: 0 } }, 'Tus datos se guardan solo en este dispositivo. Nada se envía a ningún servidor.'),
    h('div', { class: 'card pad' },
      h('h2', { class: 'section-header', style: { margin: '0 0 4px' } }, 'Aviso de salud'),
      NOTICE.map((p, i) => h('p', { key: i }, p))),
    h('label', { class: 'check-row' },
      h('input', { type: 'checkbox', checked: read, onChange: (e) => setRead(e.target.checked) }),
      h('span', null, 'He leído y entiendo el aviso')),
    h('button', { class: 'btn block big', disabled: !read, onClick: () => { accept(); onAccept(); } }, 'Continuar'));
}
