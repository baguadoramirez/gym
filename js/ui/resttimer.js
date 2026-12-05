// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Cuenta atrás del descanso: 5 s para prepararte, cuenta y, al llegar a 0, pita y vibra hasta que
// la paras (como mucho 30 s). Mientras la página esté abierta (el navegador no suena con ella cerrada).

import { createStore, h, useEffect, useState, useStore } from './dom.js';
import { Icon } from './icons.js';
import { alert, beep, unlockAudio } from './feedback.js';
import { openQuick } from './panels.js';
import { formatClock, parseDuration } from '../data/train.js';

const PREP_MS = 5000;
const timer = createStore({ beginAt: 0, endAt: 0, ringing: false });
let timeouts = [];
let ringTimer = 0;

const lastSeconds = () => Number(localStorage.getItem('restSeconds')) || 90;

function clearTimers() {
  timeouts.forEach(clearTimeout);
  timeouts = [];
  clearInterval(ringTimer);
}

function schedule() {
  clearTimers();
  const { beginAt, endAt } = timer.get();
  const now = Date.now();
  if (beginAt > now) timeouts.push(setTimeout(() => beep(1, 660), beginAt - now));
  timeouts.push(setTimeout(ring, Math.max(0, endAt - now)));
}

function ring() {
  timer.set({ ...timer.get(), ringing: true });
  let n = 0;
  alert();
  ringTimer = setInterval(() => { if (++n >= 15) cancelRest(); else alert(); }, 2000);
}

export function startRest(seconds) {
  unlockAudio();
  localStorage.setItem('restSeconds', String(seconds));
  const beginAt = Date.now() + PREP_MS;
  timer.set({ beginAt, endAt: beginAt + seconds * 1000, ringing: false });
  schedule();
}

export function addRest(seconds = 5) {
  const t = timer.get();
  if (!t.endAt || t.ringing) return;
  timer.set({ ...t, endAt: t.endAt + seconds * 1000 });
  schedule();
}

export function cancelRest() {
  clearTimers();
  timer.set({ beginAt: 0, endAt: 0, ringing: false });
}

/** Repinta cada [ms] mientras [active]. */
export function useTicker(active, ms = 250) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [active]);
}

/** { phase: 'idle' | 'prep' | 'running' | 'ringing', seconds } */
export function useRestState() {
  const t = useStore(timer);
  const active = t.endAt > 0;
  useTicker(active && !t.ringing);
  const now = Date.now();
  if (t.ringing) return { phase: 'ringing', seconds: 0 };
  if (!active) return { phase: 'idle', seconds: 0 };
  if (t.beginAt > now) return { phase: 'prep', seconds: Math.ceil((t.beginAt - now) / 1000) };
  return { phase: 'running', seconds: Math.max(0, Math.ceil((t.endAt - now) / 1000)) };
}

/** Botón de la barra superior: cronómetro, la preparación, el tiempo que queda o Parar. */
export function RestTimerButton({ onOpen = openQuick }) {
  const s = useRestState();
  const label = s.phase === 'idle' ? h(Icon, { name: 'timer', size: 22 })
    : s.phase === 'prep' ? [h(Icon, { key: 'i', name: 'hourglass', size: 18 }), String(s.seconds)]
      : s.phase === 'running' ? formatClock(s.seconds) : [h(Icon, { key: 'i', name: 'alarm', size: 18 }), 'Parar'];
  const aria = s.phase === 'idle' ? 'Cuenta atrás' : s.phase === 'prep' ? `Cuenta atrás: empieza en ${s.seconds} segundos`
    : s.phase === 'running' ? `Cuenta atrás: quedan ${formatClock(s.seconds)}` : 'Tiempo terminado: tocar para silenciar';
  return h('button', {
    class: `chip timer-btn ${s.phase}`, 'aria-label': aria,
    onClick: () => (s.phase === 'ringing' ? cancelRest() : onOpen()),
  }, label);
}

/** Cuenta atrás del panel rápido: −5 · duración · +5 · ▶ y rápidos; en marcha, tiempo · +5 s · ■. */
export function RestTimerPanel() {
  const s = useRestState();
  const [duration, setDuration] = useState(() => formatClock(lastSeconds()));
  const seconds = parseDuration(duration);
  const shift = (d) => setDuration(formatClock(Math.min(5999, Math.max(5, (seconds ?? lastSeconds()) + d))));
  if (s.phase === 'ringing') {
    return h('div', { class: 'row' }, h('strong', { class: 'grow rest-ringing' }, '¡Tiempo!'), h('button', { class: 'btn red', onClick: cancelRest }, h(Icon, { name: 'stop', size: 18 }), 'Parar'));
  }
  if (s.phase !== 'idle') {
    return h('div', { class: 'row' },
      h('strong', { class: `grow rest-clock${s.phase === 'prep' ? ' prep' : ''}` }, s.phase === 'prep' ? `Prepárate · ${s.seconds}` : formatClock(s.seconds)),
      h('button', { class: 'text-btn', onClick: () => addRest(5) }, '+5 s'),
      h('button', { class: 'btn red square', onClick: cancelRest, 'aria-label': 'Parar la cuenta atrás' }, h(Icon, { name: 'stop', size: 20 })));
  }
  return h('div', { class: 'stack' },
    h('div', { class: 'row' },
      h('button', { class: 'btn outlined square', onClick: () => shift(-5) }, '−5'),
      h('input', {
        class: `field rest-input${seconds === null ? ' invalid' : ''}`, value: duration, inputmode: 'numeric',
        'aria-label': 'Duración de la cuenta atrás en minutos y segundos',
        onInput: (e) => setDuration(e.target.value.replace(/[^\d:.,]/g, '').slice(0, 5)),
      }),
      h('button', { class: 'btn outlined square', onClick: () => shift(5) }, '+5'),
      h('button', { class: 'btn square', disabled: seconds === null, onClick: () => startRest(seconds), 'aria-label': 'Empezar la cuenta atrás' }, h(Icon, { name: 'play', size: 20 }))),
    h('div', { class: 'row quick-times' }, [60, 90, 120, 180].map((v) => h('button', { key: v, class: 'text-btn grow', onClick: () => setDuration(formatClock(v)) }, formatClock(v)))));
}
