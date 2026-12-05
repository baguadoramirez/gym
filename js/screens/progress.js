// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Progreso: gráfico por ejercicio (1RM estimado, peso máximo o volumen) con tendencia y récords, y
// series por grupo muscular con los ejercicios más hechos de cada grupo.

import { h, useMemo, useState } from '../ui/dom.js';
import { ChipRow, SectionHeader, SectionNote } from '../ui/components.js';
import { DonutChart, LineChart, TREND_BLUE } from '../ui/charts.js';
import { GroupIcon, groupColor } from '../ui/groups.js';
import { navigate } from '../ui/router.js';
import { BODY_WEIGHT, METRIC_LABELS, Metric, exerciseOptions, groupTotals, series as seriesOf, seriesSummary } from '../data/progress.js';
import { formatDayLong, formatNumber, formatShortDate, today } from '../data/text.js';

const FILTERS = [['usual', 'Habituales'], ['last', 'Última sesión'], ['all', 'Todos']];
const fmt = (v) => formatNumber(v);

const Legend = ({ label, color, dashed }) => h('span', { class: 'legend' }, h('i', { class: dashed ? 'dashed' : '', style: { '--c': color } }), label);

function GroupSection({ sessions, onPickExercise }) {
  const totals = useMemo(() => groupTotals(sessions), [sessions]);
  const [selected, setSelected] = useState(null);
  const total = totals.reduce((n, g) => n + g.sets, 0);
  const chosen = totals.find((g) => g.group === selected);
  const toggle = (g) => setSelected(selected === g ? null : g);
  return h('div', null,
    h(SectionHeader, null, 'Series por grupo muscular'),
    totals.length ? h('div', { class: 'card pad' },
      h(DonutChart, { slices: totals.map((g) => [g.group, g.sets]), colorOf: groupColor, selected, onSelect: toggle, center: `${total} series` }),
      h('div', { class: 'group-list' }, [...totals].sort((a, b) => b.sets - a.sets).map((g) => h('button', {
        key: g.group, class: `group-row${g.group === selected ? ' tile' : ''}`, 'aria-pressed': g.group === selected ? 'true' : 'false', onClick: () => toggle(g.group),
      },
      h('i', { class: 'swatch', style: { background: groupColor(g.group) } }), h(GroupIcon, { group: g.group, size: 20 }),
      h('strong', { class: 'grow' }, g.group), h('span', { class: 'muted' }, `${g.sets} · ${formatNumber((g.sets * 100) / total, 0)} %`)))),
      chosen ? h('div', { class: 'top-exercises' },
        h('div', { class: 'row' }, h(GroupIcon, { group: chosen.group, size: 22 }), h('strong', null, `Más realizados en ${chosen.group}`)),
        chosen.exercises.map((e, i) => h('button', { key: e.name, class: 'top-row', onClick: () => onPickExercise(e.name) },
          h('span', { class: 'muted n' }, `${i + 1}.`),
          h('span', { class: 'grow' }, h('strong', null, e.name), h('div', { class: 'small muted' }, `${e.sessions} ${e.sessions === 1 ? 'sesión' : 'sesiones'} · ${e.sets} series`)),
          h('span', { class: 'chev' }, '›')))) : null) : null,
    totals.length ? h(SectionNote, null, 'Toca un grupo para ver sus ejercicios más realizados.') : null);
}

export function ProgressScreen({ user }) {
  const sessions = user?.sessions ?? [];
  const [filter, setFilter] = useState('usual');
  const [chosen, setChosen] = useState(null);
  const [metric, setMetric] = useState(Metric.PERFORMANCE);
  const [selected, setSelected] = useState(null);
  const options = useMemo(() => {
    const t = today();
    if (filter === 'last') {
      const last = sessions.reduce((b, s) => (!b || s.date >= b.date ? s : b), null);
      const all = new Map(exerciseOptions(sessions, true, t, fmt).map((o) => [o.name, o]));
      return [...new Set((last?.exercises ?? []).filter((e) => !e.warmup).map((e) => e.name))].map((n) => all.get(n)).filter(Boolean);
    }
    return exerciseOptions(sessions, filter === 'all', t, fmt);
  }, [sessions, filter]);
  const exercise = options.some((o) => o.name === chosen) ? chosen : (options.find((o) => o.name !== BODY_WEIGHT) ?? options[0])?.name ?? null;
  const series = useMemo(() => (exercise ? seriesOf(sessions, exercise, metric) : null), [sessions, exercise, metric]);
  if (!sessions.length) return h('div', { class: 'screen muted' }, 'No hay sesiones. Importa una copia en Ajustes.');
  const point = series && selected != null ? series.points[selected] : null;
  const multiYear = series && series.points[0].date.slice(0, 4) !== series.points.at(-1).date.slice(0, 4);
  const xLabel = (d) => (multiYear ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}` : `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`);
  const pick = (name) => { setChosen(name); setSelected(null); };

  return h('div', { class: 'screen' },
    h('h2', { class: 'screen-title' }, 'Por ejercicio'),
    h(ChipRow, { options: FILTERS, selected: filter, onSelect: (f) => { setFilter(f); setSelected(null); } }),
    h('select', { class: 'field block picker', value: exercise ?? '', 'aria-label': 'Ejercicio', onChange: (e) => pick(e.target.value) },
      options.map((o) => h('option', { key: o.name, value: o.name }, o.label))),
    series && exercise !== BODY_WEIGHT && !series.isometric
      ? h(ChipRow, { options: METRIC_LABELS, selected: series.metric, onSelect: (m) => { setMetric(m); setSelected(null); } }) : null,
    h('div', { class: 'card pad chart-card' },
      series ? [
        h('p', { key: 's', class: 'muted small chart-summary' }, seriesSummary(series, fmt, (d) => formatShortDate(d))),
        h(LineChart, {
          key: `c${exercise}${series.metric}`, values: series.values, trend: series.trend, records: series.records,
          xLabels: series.points.map((p) => xLabel(p.date)), selected, onSelect: setSelected, formatY: fmt, label: exercise === BODY_WEIGHT ? 'Peso corporal' : exercise,
        }),
        h('div', { key: 'l', class: 'row legends' }, h(Legend, { label: series.label, color: 'var(--primary)' }), h(Legend, { label: 'Tendencia', color: TREND_BLUE, dashed: true })),
      ] : h('p', { class: 'muted' }, 'Sin datos para este ejercicio.')),
    point ? h('div', { class: 'point-info' },
      h('strong', null, `${formatDayLong(point.date)} · ${formatNumber(point.value)}${series.unit}`),
      h('button', { class: 'btn block', onClick: () => navigate('sesion', point.sessionKey) }, 'Abrir sesión'))
      : h('p', { class: 'section-note' }, 'Toca o desliza sobre el gráfico para elegir una sesión.'),
    h(GroupSection, {
      sessions,
      onPickExercise: (name) => {
        if (!options.some((o) => o.name === name)) setFilter('all');
        pick(name);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    }));
}
