// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// 1. Preparar: fecha, y empezar en blanco, repitiendo una sesión anterior o con una rutina.

import { h, useState } from '../../ui/dom.js';
import { Icon } from '../../ui/icons.js';
import { PeriodBar } from '../../ui/components.js';
import { ConfirmDialog } from '../../ui/dialog.js';
import { CUSTOM_ROUTINE_DAY, newDraft, newExercise } from '../../data/draft.js';
import { customRoutines, deleteCustomRoutine, saveCustomRoutine } from '../../data/store.js';
import { addDays, formatDayLong, today } from '../../data/text.js';
import { routineLabel } from '../../data/models.js';
import { FoldHeader, Hint, OptionRow, Segment } from './parts.js';
import { RoutineEditorDialog } from './dialogs.js';

const fmt = (v) => (v == null ? '' : Number.isInteger(v) ? String(v) : String(v).replace('.', ','));

export function StartStep({ user, catalog, onStart }) {
  const [date, setDate] = useState(today());
  const [mode, setMode] = useState('rutina');
  const [customOpen, setCustomOpen] = useState(false);
  const [open, setOpen] = useState([]);
  const [editing, setEditing] = useState(null); // { oldName, exercises }
  const [deleting, setDeleting] = useState(null);
  const existing = user.sessions.some((s) => s.date === date);
  const custom = customRoutines(user.key);
  const customNames = Object.keys(custom);

  const build = (week, day, names, copySet = () => null) => newDraft(date, {
    week, day,
    exercises: names.map((name, i) => {
      const e = newExercise(i + 1, name, catalog, user.sessions);
      const set = copySet(name);
      return set ? { ...e, sets: [set] } : e;
    }),
  });

  let body;
  if (mode === 'blanco') {
    body = h('div', null,
      h('button', { class: 'btn block big', onClick: () => onStart(newDraft(date)) }, 'Empezar sin ejercicios'),
      h(Hint, null, 'Añadirás los ejercicios sobre la marcha.'));
  } else if (mode === 'anterior') {
    body = h('div', null,
      h(Hint, null, 'Toca una sesión para repetirla (se copia la primera serie de cada ejercicio).'),
      [...user.sessions].reverse().slice(0, 15).map((s) => h(OptionRow, {
        key: s.key, title: formatDayLong(s.date), subtitle: routineLabel(s) || `${s.exercises.length} ejercicios`,
        onClick: () => {
          const work = s.exercises.filter((e) => !e.warmup);
          const first = new Map();
          for (const e of work) {
            if (first.has(e.name) || !e.sets.length) continue;
            const x = e.sets[0];
            first.set(e.name, { weight: fmt(x.weight), reps: fmt(x.reps), seconds: fmt(x.seconds), minutes: fmt(x.minutes), intensity: fmt(x.intensity), rir: '', failure: false, drop: false });
          }
          onStart(build(s.week, s.day, [...new Set(work.map((e) => e.name))], (n) => first.get(n) ?? null));
        },
      })));
  } else {
    const routines = catalog.routines ?? {};
    body = h('div', null,
      h(Hint, null, 'Toca una rutina para empezar.'),
      h(FoldHeader, { title: 'Personalizadas', count: `${customNames.length} ${customNames.length === 1 ? 'rutina' : 'rutinas'}`, open: customOpen, onToggle: () => setCustomOpen(!customOpen) }),
      customOpen ? h('div', { class: 'fold-body' },
        customNames.flatMap((name) => Object.entries(custom[name] ?? {}).map(([day, names]) => h('div', { key: `${name}/${day}`, class: 'row' },
          h('div', { class: 'grow' }, h(OptionRow, { title: day === CUSTOM_ROUTINE_DAY ? name : `${name} · ${day}`, subtitle: `${names.length} ejercicios`, onClick: () => onStart(build(name, day, names)) })),
          h('button', { class: 'icon-btn small', 'aria-label': `Editar la rutina ${name}`, onClick: () => setEditing({ oldName: name, exercises: names }) }, h(Icon, { name: 'pencil', size: 20 })),
          h('button', { class: 'icon-btn small', 'aria-label': `Borrar la rutina ${name}`, onClick: () => setDeleting(name) }, h(Icon, { name: 'trash', size: 20 }))))),
        h('button', { class: 'btn outlined block', onClick: () => setEditing({ oldName: '', exercises: [] }) }, '+ Crear rutina'),
        customNames.length ? null : h(Hint, null, 'También puedes guardar como rutina una sesión desde la pantalla de ejercicios.')) : null,
      h('hr', { class: 'divider' }),
      Object.entries(routines).map(([week, days]) => {
        const expanded = open.includes(week);
        const dayNames = Object.keys(days);
        return h('div', { key: week },
          h(FoldHeader, { title: week, count: `${dayNames.length} ${dayNames.length === 1 ? 'día' : 'días'}`, open: expanded, onToggle: () => setOpen(expanded ? open.filter((w) => w !== week) : [...open, week]) }),
          expanded ? h('div', { class: 'fold-body' }, dayNames.map((day) => h(OptionRow, { key: day, title: day, subtitle: `${days[day].length} ejercicios`, onClick: () => onStart(build(week, day, days[day])) }))) : null,
          h('hr', { class: 'divider' }));
      }));
  }

  return h('div', { class: 'screen' },
    h('h3', { class: 'label' }, 'Fecha del entrenamiento'),
    h(PeriodBar, {
      title: formatDayLong(date), subtitle: date === today() ? 'Hoy' : null, accent: true,
      onPrev: () => setDate(addDays(date, -1)), onNext: () => setDate(addDays(date, 1)), prevLabel: 'Día anterior', nextLabel: 'Día siguiente',
    }),
    date !== today() ? h('div', { class: 'center-row' }, h('button', { class: 'text-btn', onClick: () => setDate(today()) }, 'Hoy')) : null,
    existing ? h('p', { class: 'warn small' }, 'Ya hay una sesión guardada en esta fecha. Solo se guarda una por día: al guardar, se sustituirá (la anterior queda como revisión).') : null,
    h('div', { class: 'segments' }, [['blanco', 'En blanco'], ['anterior', 'Anterior'], ['rutina', 'Rutina']].map(([k, label]) => h(Segment, { key: k, label, active: mode === k, onClick: () => setMode(k) }))),
    body,
    editing ? h(RoutineEditorDialog, {
      user, catalog, initialName: editing.oldName, initialExercises: editing.exercises,
      existingNames: customNames.filter((n) => n !== editing.oldName),
      onClose: () => setEditing(null),
      onSave: async (name, list) => {
        const old = editing.oldName;
        setEditing(null);
        if (old && old !== name) await deleteCustomRoutine(user.key, old);
        await saveCustomRoutine(user.key, name, list);
      },
    }) : null,
    deleting ? h(ConfirmDialog, {
      title: 'Borrar rutina', text: `¿Borrar la rutina «${deleting}»? Las sesiones que hiciste con ella no se tocan.`, confirm: 'Borrar', danger: true,
      onClose: () => setDeleting(null), onConfirm: () => deleteCustomRoutine(user.key, deleting),
    }) : null);
}
