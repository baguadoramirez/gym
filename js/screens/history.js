// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Historial: calendario del mes (con lo entrenado) y las sesiones del día elegido.

import { h, useMemo, useState } from '../ui/dom.js';
import { Icon } from '../ui/icons.js';
import { Card, PeriodBar } from '../ui/components.js';
import { GroupIcon } from '../ui/groups.js';
import { navigate } from '../ui/router.js';
import { routineLabel, sessionGroups, volumeKg, workSets } from '../data/models.js';
import { dayOfWeek, formatDayLong, formatMonth, formatVolume, today } from '../data/text.js';

const ym = (iso) => iso.slice(0, 7);
function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
const daysIn = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };

export function HistoryScreen({ user }) {
  const sessions = user?.sessions ?? [];
  if (!sessions.length) return h('div', { class: 'screen' }, h('p', { class: 'muted' }, 'No hay sesiones. Importa una copia en Ajustes.'));
  const byDate = useMemo(() => {
    const m = new Map();
    for (const s of sessions) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return m;
  }, [sessions]);
  const t = today();
  const first = ym(sessions[0].date);
  const lastMonth = ym(sessions.at(-1).date) > ym(t) ? ym(sessions.at(-1).date) : ym(t);
  const [month, setMonth] = useState(ym(sessions.at(-1).date));
  const [selected, setSelected] = useState(sessions.at(-1).date);
  const goTo = (target) => { if (target >= first && target <= lastMonth) setMonth(target); };
  const monthSessions = sessions.filter((s) => ym(s.date) === month);
  const daySessions = ym(selected) === month ? byDate.get(selected) ?? [] : [];

  // Gesto: deslizar el calendario cambia de mes
  let startX = null;
  const onTouchStart = (e) => { startX = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (dx < -60) goTo(addMonths(month, 1)); else if (dx > 60) goTo(addMonths(month, -1));
    startX = null;
  };

  const offset = dayOfWeek(`${month}-01`) - 1; // lunes = 0
  const cells = [];
  ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach((d) => cells.push(h('div', { class: 'dow', key: `w${d}` }, d)));
  for (let i = 0; i < offset; i++) cells.push(h('div', { key: `e${i}` }));
  for (let d = 1; d <= daysIn(month); d++) {
    const date = `${month}-${String(d).padStart(2, '0')}`;
    const n = (byDate.get(date) ?? []).length;
    cells.push(h('button', {
      key: date,
      class: `day${n ? ' has' : ''}${date === t ? ' today' : ''}${date === selected ? ' selected' : ''}${date > t ? ' future' : ''}`,
      onClick: () => setSelected(date),
      'aria-label': `${formatDayLong(date)}: ${n ? `${n} ${n === 1 ? 'sesión' : 'sesiones'}` : 'sin entreno'}`,
    }, h('span', null, String(d)), h('span', { class: 'dots' }, Array.from({ length: Math.min(n, 3) }, (_, i) => h('i', { key: `p${i}` })))));
  }

  return h('div', { class: 'screen' },
    h(Card, null,
      h(PeriodBar, {
        title: formatMonth(month),
        subtitle: monthSessions.length ? `${monthSessions.length} ${monthSessions.length === 1 ? 'sesión' : 'sesiones'} · ${monthSessions.reduce((n, s) => n + workSets(s), 0)} series` : 'Sin entrenos este mes',
        onPrev: addMonths(month, -1) >= first ? () => goTo(addMonths(month, -1)) : null,
        onNext: addMonths(month, 1) <= lastMonth ? () => goTo(addMonths(month, 1)) : null,
        prevLabel: 'Mes anterior', nextLabel: 'Mes siguiente',
      }),
      h('div', { class: 'month', style: { marginTop: '8px' }, onTouchStart, onTouchEnd }, cells),
      month !== ym(t) ? h('div', { style: { textAlign: 'center', marginTop: '8px' } }, h('button', { class: 'btn outlined', onClick: () => goTo(ym(t)) }, 'Ir a hoy')) : null),
    h('div', { style: { marginTop: '12px' }, class: 'stack' },
      daySessions.length === 0
        ? h('p', { class: 'empty' }, ym(selected) === month ? 'No hay entreno ese día.' : 'Toca un día con punto para ver su entreno.')
        : [...daySessions.map((s) => h(SessionCard, { key: s.key, session: s, onClick: () => navigate('sesion', s.key) })),
          h('p', { class: 'section-note', style: { textAlign: 'center' }, key: 'nota' }, 'Toca la sesión para verla entera.')]));
}

/** Tarjeta resumida de una sesión: fecha, rutina, cifras y primeros ejercicios. */
export function SessionCard({ session, onClick }) {
  const volume = volumeKg(session);
  const s = session.sensations;
  const rest = session.exercises.length - 4;
  return h(Card, { onClick },
    h('div', { class: 'session-title' }, formatDayLong(session.date)),
    routineLabel(session) ? h('div', { class: 'routine' }, routineLabel(session)) : null,
    h('div', { class: 'wrap', style: { margin: '8px 0' } },
      sessionGroups(session).map((g) => h(GroupIcon, { group: g, key: g })),
      h('span', { class: 'tag' }, `${workSets(session)} series`),
      volume > 0 ? h('span', { class: 'tag' }, formatVolume(volume)) : null,
      s.general != null ? h('span', { class: 'tag', 'aria-label': `Sensación ${s.general} de 10` }, h(Icon, { name: 'smile', size: '1.05em', class: 'inline' }), `${s.general}/10`) : null,
      s.pain ? h('span', { class: 'tag error' }, s.painZone ? `Dolor: ${s.painZone}` : 'Dolor') : null),
    session.exercises.slice(0, 4).map((e, i) => h('div', { class: 'ex-line', key: `x${i}` },
      h(GroupIcon, { group: e.group, size: 18 }),
      h('span', { class: 'grow ellipsis muted', style: { opacity: e.warmup ? 0.6 : 1 } }, e.name),
      h('span', { class: 'muted' }, e.warmup ? 'Calentamiento' : `${e.sets.length} ${e.sets.length === 1 ? 'serie' : 'series'}`))),
    rest > 0 ? h('div', { class: 'small muted' }, `+ ${rest} ${rest === 1 ? 'ejercicio' : 'ejercicios'} más`) : null);
}

