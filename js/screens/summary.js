// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Resumen de la semana o del mes: cifras frente al periodo anterior, series por grupo muscular,
// récords batidos y las sesiones del periodo.

import { h, useMemo, useState } from '../ui/dom.js';
import { Icon } from '../ui/icons.js';
import { ChipRow, PeriodBar, SectionNote } from '../ui/components.js';
import { GroupIcon, groupColor } from '../ui/groups.js';
import { navigate } from '../ui/router.js';
import { improvements } from '../data/records.js';
import { routineLabel, volumeKg, workSets } from '../data/models.js';
import { inPeriod, nextPeriod, periodLabel, periodOf, periodStats, previousName, previousPeriod } from '../data/summary.js';
import { dayOfWeek, formatNumber, today } from '../data/text.js';

const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const day = (iso) => `${DAYS[dayOfWeek(iso) - 1]} ${Number(iso.slice(8, 10))}`;

/** Cifra con su diferencia frente al periodo anterior; better = null: sin color. */
function Tile({ label, value, diff, unit, better = true, prevName }) {
  let cls = 'muted';
  if (diff != null && diff !== 0 && better !== null) cls = (diff > 0) === better ? 'up' : 'down';
  return h('div', { class: 'card pad tile-card' },
    h('div', { class: 'small muted' }, label),
    h('div', { class: 'tile-value' }, value),
    diff != null ? h('div', { class: `small ${cls}` }, diff === 0 ? `igual que ${prevName}` : `${diff > 0 ? '+' : '−'}${formatNumber(Math.abs(diff), 1)}${unit} vs ${prevName}`) : null);
}

export function SummaryScreen({ user }) {
  const sessions = user?.sessions ?? [];
  const [kind, setKind] = useState('week');
  const [anchor, setAnchor] = useState(today());
  const period = periodOf(kind, anchor);
  const now = useMemo(() => periodStats(sessions, period), [sessions, period.start, kind]);
  const before = useMemo(() => periodStats(sessions, previousPeriod(period)), [sessions, period.start, kind]);
  const records = useMemo(() => improvements(sessions, period.start, period.end), [sessions, period.start, kind]);
  const current = inPeriod(period, today());
  const monthly = kind === 'month';
  const prev = previousName(period);
  const prevGroups = new Map(before.groups);
  const maxSets = Math.max(1, ...now.groups.map((g) => g[1]));

  return h('div', { class: 'screen' },
    h(ChipRow, { options: [['week', 'Semana'], ['month', 'Mes']], selected: kind, onSelect: setKind }),
    h('div', { class: 'spaced' }, h(PeriodBar, {
      title: periodLabel(period), subtitle: current ? (monthly ? 'Este mes' : 'Esta semana') : null, accent: true,
      onPrev: () => setAnchor(previousPeriod(period).start), onNext: current ? null : () => setAnchor(nextPeriod(period).start),
      prevLabel: monthly ? 'Mes anterior' : 'Semana anterior', nextLabel: monthly ? 'Mes siguiente' : 'Semana siguiente',
    })),
    h('div', { class: 'tiles' },
      h(Tile, { label: 'Sesiones', value: String(now.sessions.length), diff: now.sessions.length - before.sessions.length, unit: '', prevName: prev }),
      h(Tile, { label: 'Series', value: String(now.sets), diff: now.sets - before.sets, unit: '', prevName: prev }),
      h(Tile, { label: 'Volumen', value: `${formatNumber(now.volume / 1000, 1)} t`, diff: (now.volume - before.volume) / 1000, unit: ' t', prevName: prev }),
      h(Tile, { label: 'Ejercicios', value: String(now.exercises), diff: now.exercises - before.exercises, unit: '', prevName: prev })),
    h('h3', { class: 'label' }, 'Series por grupo muscular'),
    h('div', { class: 'card pad' }, now.groups.length ? now.groups.map(([group, sets]) => {
      const diff = sets - (prevGroups.get(group) ?? 0);
      return h('div', { key: group, class: 'bar-row' },
        h(GroupIcon, { group, size: 18 }), h('span', { class: 'bar-name' }, group),
        h('div', { class: 'bar' }, h('i', { style: { width: `${(sets / maxSets) * 100}%`, background: groupColor(group) } })),
        h('strong', { class: 'bar-value' }, `${sets}${diff ? ` (${diff > 0 ? '+' : '−'}${Math.abs(diff)})` : ''}`));
    }) : h('p', { class: 'muted' }, 'Sin series en este periodo.')),
    now.groups.length ? h(SectionNote, null, `Entre paréntesis, la diferencia con ${prev}.`) : null,
    h('h3', { class: 'label spaced-top' }, `Récords batidos${records.length ? ` (${records.length})` : ''}`),
    h('div', { class: 'card pad' }, records.length ? records.map((r, i) => {
      const session = now.sessions.find((s) => s.date === r.date);
      return h('button', { key: i, class: 'list-row', disabled: !session, onClick: () => session && navigate('sesion', session.key) },
        h('span', { class: 'medal' }, h(Icon, { name: 'medal', size: 22 })),
        h('span', { class: 'grow' }, h('strong', null, r.name), h('div', { class: 'small muted' }, `${r.kind}: ${formatNumber(r.value)}${r.unit} (antes ${formatNumber(r.previous)}${r.unit})`)),
        h('span', { class: 'small muted' }, day(r.date)));
    }) : h('p', { class: 'muted' }, 'Ninguno en este periodo.')),
    h('h3', { class: 'label spaced-top' }, 'Sesiones'),
    h('div', { class: 'card pad' }, now.sessions.length ? now.sessions.map((s) => h('button', { key: s.key, class: 'list-row', onClick: () => navigate('sesion', s.key) },
      h('strong', { class: 'day-col' }, day(s.date)),
      h('span', { class: 'grow' }, routineLabel(s) || 'Sesión', h('div', { class: 'small muted' }, [`${workSets(s)} series`, `${formatNumber(volumeKg(s) / 1000, 1)} t`].join(' · '))),
      h('span', { class: 'chev muted' }, '›'))) : h('p', { class: 'muted' }, 'No entrenaste en este periodo.')));
}
