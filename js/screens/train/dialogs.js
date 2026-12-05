// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Diálogos de Entrenar: buscador de ejercicios, ejercicio personalizado, ordenar, guardar rutina
// y editor de rutinas.

import { h, useMemo, useState } from '../../ui/dom.js';
import { ChipRow } from '../../ui/components.js';
import { Dialog } from '../../ui/dialog.js';
import { GroupIcon } from '../../ui/groups.js';
import { templateToJson } from '../../data/catalog.js';
import { LoadMode } from '../../data/models.js';
import { favorites, saveCustomExercise, toggleFavorite } from '../../data/store.js';
import { PICKER_GROUPS, filterEntries, muscles, pickerEntries } from '../../data/train.js';
import { Hint, Segment } from './parts.js';

const move = (list, i, j) => { const copy = [...list]; copy.splice(j, 0, copy.splice(i, 1)[0]); return copy; };

/** Buscador: catálogo y personalizados del historial, filtrable por grupo y favoritos (★). */
export function ExercisePickerDialog({ user, catalog, history, title = 'Añadir ejercicio', onClose, onPick, onCustom }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [custom, setCustom] = useState(null);
  const all = useMemo(() => pickerEntries(catalog, history), [catalog, history]);
  const favs = user ? favorites(user.key) : [];
  const shown = filterEntries(all, { query, group, favorites: favs, onlyFavorites });
  const q = query.trim();

  if (custom !== null) {
    return h(CustomExerciseDialog, {
      initial: custom, catalog, onClose: () => setCustom(null),
      onConfirm: async (result) => {
        // Clasificado: se guarda como un ejercicio más del catálogo (para este usuario) antes de añadirlo
        if (result.template && user) await saveCustomExercise(user.key, result.template, templateToJson);
        onCustom(result);
      },
    });
  }
  return h(Dialog, {
    title, onClose, full: true,
    headerExtra: [
      h('button', { key: 'p', class: 'text-btn', onClick: () => setCustom(q) }, '+ Personalizado'),
      h('button', { key: 'c', class: 'text-btn', onClick: onClose }, 'Cerrar'),
    ],
  },
  h('input', { class: 'field block', type: 'search', placeholder: 'Buscar…', value: query, autofocus: true, 'aria-label': 'Buscar ejercicio', onInput: (e) => setQuery(e.target.value) }),
  h('div', { class: 'wrap filters' },
    user ? h(Segment, { label: '★ Favoritos', active: onlyFavorites, onClick: () => setOnlyFavorites(!onlyFavorites) }) : null,
    h(Segment, { label: 'Todos', active: group === null, onClick: () => setGroup(null) }),
    PICKER_GROUPS.map((g) => h(Segment, { key: g, label: g, active: group === g, onClick: () => setGroup(group === g ? null : g) }))),
  !shown.length && q ? h('button', { class: 'btn outlined block', onClick: () => setCustom(q) }, `Crear «${q}» como ejercicio personalizado`) : null,
  h('ul', { class: 'pick-list' }, shown.map(([name, g]) => {
    const fav = favs.includes(name);
    return h('li', { key: name },
      h('button', { class: 'pick-row', onClick: () => onPick(name) }, h(GroupIcon, { group: g, size: 22 }), h('span', { class: 'grow' }, name), h('span', { class: 'muted small' }, g)),
      user ? h('button', {
        class: `star${fav ? ' on' : ''}`, 'aria-label': fav ? `Quitar ${name} de favoritos` : `Añadir ${name} a favoritos`, 'aria-pressed': fav ? 'true' : 'false',
        onClick: () => toggleFavorite(user.key, name),
      }, fav ? '★' : '☆') : null);
  })));
}

// Lo escrito a mano se guarda como texto (la técnica del catálogo es HTML con <b>)
const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Ejercicio personalizado: nombre, cardio o isométrico y calentamiento, y su clasificación (a
 * mano): músculo del catálogo (de él sale el grupo), tipo de carga y notas de técnica.
 */
export function CustomExerciseDialog({ initial, catalog, onClose, onConfirm }) {
  const list = useMemo(() => muscles(catalog), [catalog]);
  const [name, setName] = useState(initial);
  const [cardio, setCardio] = useState(false);
  const [isometric, setIsometric] = useState(false);
  const [warmup, setWarmup] = useState(false);
  const [muscle, setMuscle] = useState('');
  const [loadMode, setLoadMode] = useState(LoadMode.NONE);
  const [howTo, setHowTo] = useState('');
  const [avoid, setAvoid] = useState('');
  const [tips, setTips] = useState('');
  const check = (label, value, set) => h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: value, onChange: (e) => set(e.target.checked) }), label);
  const confirm = () => {
    const n = name.trim();
    const template = cardio || !muscle ? null : {
      name: n, group: list.get(muscle) ?? '', muscle, section: 'Personalizado', isometric, loadMode, noEquipment: false,
      howTo: escapeHtml(howTo.trim()), avoid: escapeHtml(avoid.trim()), tips: escapeHtml(tips.trim()),
    };
    onConfirm({ name: n, cardio, isometric, warmup, template });
  };
  return h(Dialog, {
    title: 'Ejercicio personalizado', onClose,
    actions: [
      h('button', { key: 'c', class: 'text-btn', onClick: onClose }, 'Cancelar'),
      h('button', { key: 'a', class: 'text-btn', disabled: !name.trim(), onClick: confirm }, 'Añadir'),
    ],
  },
  h('label', { class: 'field-label' }, 'Nombre del ejercicio',
    h('input', { class: 'field block', value: name, maxlength: 60, placeholder: 'Ej: Remo Gironda en polea baja', onInput: (e) => setName(e.target.value) })),
  check('Es cardio', cardio, (v) => { setCardio(v); if (v) setIsometric(false); }),
  check('Es isométrico (se mide en segundos)', isometric, (v) => { setIsometric(v); if (v) setCardio(false); }),
  check('Calentamiento', warmup, setWarmup),
  cardio ? null : h('div', null,
    h('label', { class: 'field-label' }, 'Músculo',
      h('select', { class: 'field block', value: muscle, onChange: (e) => setMuscle(e.target.value) },
        h('option', { value: '' }, 'Elige el músculo (opcional)'),
        [...list].map(([m, g]) => h('option', { key: m, value: m }, `${m} · ${g}`)))),
    muscle ? h('div', null,
      h('div', { class: 'field-label' }, 'Carga'),
      h(ChipRow, { options: [[LoadMode.NONE, 'Con peso'], [LoadMode.ADD, 'Corporal'], [LoadMode.SUBTRACT, 'Asistida']], selected: loadMode, onSelect: setLoadMode }),
      h('div', { class: 'field-label' }, 'Técnica (opcional)'),
      [['Cómo hacerlo', howTo, setHowTo], ['Evita', avoid, setAvoid], ['Trucos', tips, setTips]].map(([label, value, set]) => h('label', { key: label, class: 'field-label small' }, label,
        h('textarea', { class: 'field block', rows: 2, maxlength: 400, value, onInput: (e) => set(e.target.value) }))))
      : h(Hint, null, 'Con el músculo, el ejercicio cuenta en su grupo (Resumen, Recuperación…) y puedes apuntar su técnica.')));
}

export function OrderDialog({ exercises, onClose, onConfirm }) {
  const [list, setList] = useState(exercises);
  return h(Dialog, {
    title: 'Ordenar ejercicios', onClose,
    actions: [h('button', { key: 'c', class: 'text-btn', onClick: onClose }, 'Cancelar'), h('button', { key: 'a', class: 'text-btn', onClick: () => onConfirm(list) }, 'Aplicar')],
  }, list.map((e, i) => h('div', { key: e.id, class: 'order-row' },
    h(GroupIcon, { group: e.group, size: 20 }), h('span', { class: 'grow ellipsis' }, e.name),
    h('button', { class: 'text-btn', disabled: i === 0, 'aria-label': `Subir ${e.name}`, onClick: () => setList(move(list, i, i - 1)) }, '▲'),
    h('button', { class: 'text-btn', disabled: i === list.length - 1, 'aria-label': `Bajar ${e.name}`, onClick: () => setList(move(list, i, i + 1)) }, '▼'))));
}

/** Nombre de la rutina propia; si ya existe, avisa de que se sustituye. */
export function SaveRoutineDialog({ initial, existing, onClose, onSave }) {
  const [name, setName] = useState(initial);
  const exists = existing.includes(name.trim());
  return h(Dialog, {
    title: 'Guardar como rutina', onClose,
    actions: [
      h('button', { key: 'c', class: 'text-btn', onClick: onClose }, 'Cancelar'),
      h('button', { key: 's', class: 'text-btn', disabled: !name.trim(), onClick: () => onSave(name.trim()) }, exists ? 'Sustituir' : 'Guardar'),
    ],
  },
  h('p', { class: 'dialog-text' }, 'Se guardan los ejercicios de esta sesión, en este orden, para empezar otra vez con ellos.'),
  h('label', { class: 'field-label' }, 'Nombre de la rutina', h('input', { class: 'field block', value: name, maxlength: 40, autofocus: true, onInput: (e) => setName(e.target.value) })),
  exists ? h('p', { class: 'warn small' }, `Ya tienes una rutina «${name.trim()}»: se sustituirá.`) : null);
}

/** Crear o editar una rutina personalizada: nombre y ejercicios (añadir, ordenar y quitar). */
export function RoutineEditorDialog({ user, catalog, initialName, initialExercises, existingNames, onClose, onSave }) {
  const [name, setName] = useState(initialName);
  const [exercises, setExercises] = useState(initialExercises);
  const [picking, setPicking] = useState(false);
  const clash = existingNames.includes(name.trim());
  if (picking) {
    return h(ExercisePickerDialog, {
      user, catalog, history: user.sessions, onClose: () => setPicking(false),
      onPick: (n) => { setPicking(false); setExercises([...exercises, n]); },
      onCustom: (r) => { setPicking(false); setExercises([...exercises, r.name]); },
    });
  }
  return h(Dialog, {
    title: initialName ? 'Editar rutina' : 'Nueva rutina', onClose, full: true,
    headerExtra: h('button', { class: 'text-btn', onClick: onClose }, 'Cancelar'),
  },
  h('label', { class: 'field-label' }, 'Nombre de la rutina', h('input', { class: 'field block', value: name, maxlength: 40, onInput: (e) => setName(e.target.value) })),
  clash ? h('p', { class: 'warn small' }, `Ya tienes otra rutina «${name.trim()}»: se sustituirá.`) : null,
  h('h3', { class: 'label' }, `Ejercicios (${exercises.length})`),
  exercises.length ? null : h(Hint, null, 'Añade los ejercicios en el orden en que los haces.'),
  exercises.map((e, i) => h('div', { key: `${i}:${e}`, class: 'order-row' },
    h(GroupIcon, { group: catalog.groupOf(e, ''), size: 20 }), h('span', { class: 'grow' }, e),
    h('button', { class: 'text-btn', disabled: i === 0, 'aria-label': `Subir ${e}`, onClick: () => setExercises(move(exercises, i, i - 1)) }, '▲'),
    h('button', { class: 'text-btn', disabled: i === exercises.length - 1, 'aria-label': `Bajar ${e}`, onClick: () => setExercises(move(exercises, i, i + 1)) }, '▼'),
    h('button', { class: 'text-btn danger', 'aria-label': `Quitar ${e}`, onClick: () => setExercises(exercises.filter((_, j) => j !== i)) }, '✕'))),
  h('button', { class: 'btn outlined block', onClick: () => setPicking(true) }, '+ Añadir ejercicio'),
  h('button', { class: 'btn block big', disabled: !name.trim() || !exercises.length, onClick: () => onSave(name.trim(), exercises) }, 'Guardar rutina'));
}
