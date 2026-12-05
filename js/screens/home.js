// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Inicio: saludo, Empezar entrenamiento, última sesión, objetivo de 7 días y récords recientes.

import { h, useMemo } from '../ui/dom.js';
import { Icon } from '../ui/icons.js';
import { Card } from '../ui/components.js';
import { dashboard } from '../data/dashboard.js';
import { daysBetween, formatNumber, formatShortDate, today } from '../data/text.js';
import { navigate } from '../ui/router.js';

function relativeDays(date) {
  const days = Math.max(0, daysBetween(date, today()));
  return days === 0 ? 'Hoy' : days === 1 ? 'Ayer' : `Hace ${days} días`;
}

export function HomeScreen({ user }) {
  if (!user) {
    return h('div', { class: 'screen stack' },
      h('h1', null, 'Bienvenido'),
      h('p', { class: 'muted' }, 'GymTracker guarda tus entrenamientos solo en este navegador. Para empezar, crea tu usuario o importa una copia de seguridad en Ajustes.'),
      h('button', { class: 'btn block', onClick: () => navigate('ajustes') }, 'Ir a Ajustes'));
  }
  const s = useMemo(() => dashboard(user.sessions), [user.sessions]);
  return h('div', { class: 'screen' },
    h('div', { class: 'eyebrow' }, 'Tu actividad'),
    h('h1', { style: { margin: '2px 0' } }, `Hola, ${user.name}`),
    h('p', { class: 'muted', style: { marginTop: 0 } }, s.total > 0 ? `${s.total} ${s.total === 1 ? 'sesión guardada' : 'sesiones guardadas'} en total` : 'Consulta tu progreso antes de empezar.'),
    h('button', { class: 'btn block big', onClick: () => navigate('entrenar') }, 'Empezar entrenamiento'),
    h('div', { class: 'summary-cards', style: { marginTop: '20px' } },
      h(Card, { pad: false, class: 'summary-card', onClick: () => navigate('historial') },
        h('div', { class: 'card-icon' }, h(Icon, { name: 'clock', size: 26 })), h('div', { class: 'muted', style: { marginTop: '8px' } }, 'Última sesión'),
        h('div', { class: 'big' }, s.last ? formatShortDate(s.last.date) : '—'),
        h('div', { class: 'muted' }, s.last ? `${relativeDays(s.last.date)} · ${s.lastExercises} ${s.lastExercises === 1 ? 'ejercicio' : 'ejercicios'}` : 'Sin sesiones guardadas')),
      h(Card, { pad: false, class: 'summary-card highlight' },
        h('div', { class: 'card-icon' }, h(Icon, { name: 'flame', size: 26 })), h('div', { class: 'muted', style: { marginTop: '8px' } }, 'Últimos 7 días'),
        h('div', { class: 'big' }, `${s.week} de 3 sesiones`),
        h('div', { class: 'muted' }, 'Objetivo móvil de 7 días'),
        h('div', { class: 'progress', role: 'img', 'aria-label': `Progreso del objetivo semanal: ${Math.min(3, s.week)} de 3` }, h('i', { style: { width: `${Math.min(100, (s.week / 3) * 100)}%` } })))),
    s.total === 0
      ? h('p', { class: 'muted' }, 'Guarda tu primer entrenamiento para empezar a ver tendencias y récords.')
      : h(Card, { style: { marginTop: '16px' } },
        h('div', { class: 'row' },
          h('div', { class: 'grow' }, h('div', { class: 'muted' }, 'Mejores cargas registradas'),
            h('div', { class: 'row' }, h('span', { style: { fontWeight: 800, fontSize: '1.25rem' } }, 'Récords recientes'), h('span', { class: 'count' }, String(s.records.length)))),
          h('span', { class: 'medal' }, h(Icon, { name: 'medal', size: 28 }))),
        s.records.length === 0 ? h('p', { class: 'muted' }, 'Los récords aparecerán cuando superes una marca anterior.') : null,
        [...s.records].reverse().slice(0, 4).map((r, i) => [
          i > 0 ? h('hr', { class: 'divider', key: `d${i}` }) : null,
          h('div', { class: 'record-row', key: `r${i}` },
            h('div', { class: 'grow' }, h('div', { class: 'name' }, r.name),
              h('div', { class: 'muted' }, `${formatShortDate(r.date)} · ${r.subtract ? `${formatNumber(Math.abs(r.weight - r.previous))} kg menos de asistencia` : `+${formatNumber(Math.abs(r.weight - r.previous))} kg`}`)),
            h('div', { class: 'value' }, `${formatNumber(r.weight)} kg`)),
        ])));
}
