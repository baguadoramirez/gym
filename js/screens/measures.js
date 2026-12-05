// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Medidas corporales: ‹ medición › recorre tus mediciones, con sus cifras y el cambio frente a la
// anterior; el gráfico enseña la evolución de la medida elegida. Nueva, Editar y Borrar debajo.

import { h, useEffect, useRef, useState } from '../ui/dom.js';
import { PeriodBar, SectionNote, toast } from '../ui/components.js';
import { CompareChart } from '../ui/charts.js';
import { ConfirmDialog } from '../ui/dialog.js';
import { KINDS, measureSeries } from '../data/measures.js';
import { deleteMeasure, measures as measuresOf, saveMeasure } from '../data/store.js';
import { addDays, daysBetween, formatDayLong, formatNumber, formatShortDate, today } from '../data/text.js';

const cm = (v) => `${formatNumber(v, 1)} cm`;
const signed = (v) => `${v >= 0 ? '+' : '−'}${formatNumber(Math.abs(v), 1)} cm`;
const closest = (list, date) => list.reduce((b, e) => (!b || Math.abs(daysBetween(e.date, date)) < Math.abs(daysBetween(b.date, date)) ? e : b), null);

function MeasureForm({ entries, editing, onClose, onSaved, userKey }) {
  const last = entries.at(-1);
  const [date, setDate] = useState(editing?.date ?? today());
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(editing?.values ?? {}).map(([k, v]) => [k, formatNumber(v, 1)])));
  const [error, setError] = useState(null);
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, []);
  const clash = entries.some((e) => e.date === date && e.id !== editing?.id);
  const save = async () => {
    const values = {};
    for (const [k, v] of Object.entries(form)) {
      const n = Number(String(v).trim().replace(',', '.'));
      if (String(v).trim() && Number.isFinite(n) && n > 0) values[k] = n;
    }
    if (!Object.keys(values).length) { setError('Escribe al menos una medida.'); return; }
    const entry = { id: editing?.id ?? String(Date.now()), date, values };
    const result = await saveMeasure(userKey, entry);
    if (result) setError(result); else { toast('Medición guardada.'); onSaved(entry.id); }
  };
  return h('div', { ref, class: 'card pad measure-form' },
    h('h3', { class: 'label' }, editing ? 'Editar medición' : 'Nueva medición'),
    h(PeriodBar, {
      title: formatDayLong(date), subtitle: 'Día de las medidas',
      onPrev: () => setDate(addDays(date, -1)), onNext: date < today() ? () => setDate(addDays(date, 1)) : null, prevLabel: 'Día anterior', nextLabel: 'Día siguiente',
    }),
    h('input', { class: 'field block', type: 'date', value: date, max: today(), 'aria-label': 'Día de las medidas', onChange: (e) => { if (e.target.value) setDate(e.target.value); } }),
    h('div', { class: 'measure-grid' }, KINDS.map(([id, label]) => h('label', { key: id, class: 'field-label small' }, label,
      h('div', { class: 'with-suffix' },
        h('input', {
          class: 'field block', inputmode: 'decimal', value: form[id] ?? '', placeholder: last?.values[id] != null ? formatNumber(last.values[id], 1) : '',
          onInput: (e) => { const v = e.target.value.replace(/[^\d,.]/g, '').slice(0, 5); e.target.value = v; setForm({ ...form, [id]: v }); },
        }), h('span', null, 'cm'))))),
    clash ? h('p', { class: 'small gold' }, 'Ya hay una medición ese día: al guardar se sustituirá.') : null,
    error ? h('p', { class: 'warn small' }, error) : null,
    h('div', { class: 'row' }, h('button', { class: 'text-btn', onClick: onClose }, 'Cancelar'), h('span', { class: 'grow' }),
      h('button', { class: 'btn', onClick: save }, editing ? 'Guardar cambios' : 'Guardar medición')));
}

export function MeasuresScreen({ user }) {
  const [shownId, setShownId] = useState(null);
  const [selected, setSelected] = useState(KINDS[0][0]);
  const [form, setForm] = useState(null); // null · 'new' · la medición que se edita
  const [deleting, setDeleting] = useState(null);
  if (!user) return h('div', { class: 'screen muted' }, 'Importa una copia o crea un usuario en Ajustes.');
  const entries = measuresOf(user.key);
  const index = Math.max(entries.findIndex((e) => e.id === shownId), -1);
  const shownIndex = index >= 0 ? index : entries.length - 1;
  const shown = entries[shownIndex] ?? null;
  const withData = KINDS.filter(([id]) => measureSeries(entries, id).length);
  const current = withData.find(([id]) => id === selected) ?? withData[0];
  const series = current ? measureSeries(entries, current[0]) : [];

  return h('div', { class: 'screen' },
    h('p', { class: 'muted', style: { marginTop: 0 } }, 'Mide siempre en las mismas condiciones (mejor por la mañana, en frío y con la cinta sin apretar).'),
    shown ? h('div', { class: 'stack' },
      h(PeriodBar, {
        title: formatDayLong(shown.date), subtitle: `Medición ${shownIndex + 1} de ${entries.length}`,
        onPrev: shownIndex > 0 ? () => setShownId(entries[shownIndex - 1].id) : null,
        onNext: shownIndex < entries.length - 1 ? () => setShownId(entries[shownIndex + 1].id) : null,
        prevLabel: 'Medición anterior', nextLabel: 'Medición siguiente',
      }),
      h('div', { class: 'card pad' },
        h('h3', { class: 'label' }, current[1]),
        series.length < 2 ? h('p', { class: 'muted' }, `Hace falta más de una medición de ${current[1].toLowerCase()} para ver su evolución.`) : [
          h('p', { key: 's', class: 'small muted' }, `${cm(series.at(-1)[1])} · ${signed(series.at(-1)[1] - series[0][1])} desde el ${formatShortDate(series[0][0])}`),
          h(CompareChart, {
            key: current[0], series: [{ label: current[1], points: series, color: 'var(--primary)' }], selected: shown.date, formatY: (v) => formatNumber(v, 1),
            onSelect: (d) => { const e = closest(entries.filter((x) => x.values[current[0]] != null), d); if (e) setShownId(e.id); },
          }),
        ]),
      h(SectionNote, null, series.length >= 2 ? 'Toca o desliza sobre el gráfico para ir a esa medición.' : 'Toca una medida para ver su gráfico.'),
      h('div', { class: 'card pad measure-values' }, KINDS.filter(([id]) => shown.values[id] != null).map(([id, label]) => {
        const value = shown.values[id];
        const before = entries.slice(0, shownIndex).findLast((e) => e.values[id] != null)?.values[id];
        const active = id === current[0];
        return h('button', { key: id, class: `tile measure-tile${active ? ' active' : ''}`, 'aria-pressed': active ? 'true' : 'false', 'aria-label': `Ver el gráfico de ${label}`, onClick: () => setSelected(id) },
          h('span', { class: 'small' }, label), h('strong', null, cm(value)),
          before != null ? h('span', { class: 'small muted' }, value === before ? 'Igual' : signed(value - before)) : null);
      })),
      h(SectionNote, null, 'Debajo de cada medida, el cambio frente a la medición anterior. Tócala para ver su gráfico.'))
      : h('p', { class: 'muted' }, 'Aún no hay medidas guardadas.'),
    h('div', { class: 'row actions-row' },
      h('button', { class: 'chip active grow', onClick: () => setForm('new') }, '+ Nueva'),
      h('button', { class: 'chip grow', disabled: !shown, onClick: () => setForm(shown) }, 'Editar'),
      h('button', { class: 'chip danger grow', disabled: !shown, onClick: () => setDeleting(shown) }, 'Borrar')),
    form ? h(MeasureForm, {
      key: form === 'new' ? 'new' : form.id, entries, editing: form === 'new' ? null : form, userKey: user.key,
      onClose: () => setForm(null), onSaved: (id) => { setForm(null); setShownId(id); },
    }) : null,
    deleting ? h(ConfirmDialog, {
      title: '¿Borrar la medición?', text: `Se borrarán las medidas del ${formatDayLong(deleting.date)}.`, confirm: 'Borrar', danger: true,
      onClose: () => setDeleting(null),
      onConfirm: async () => { const e = await deleteMeasure(user.key, deleting.id); toast(e ?? 'Medición borrada.'); setShownId(null); },
    }) : null);
}
