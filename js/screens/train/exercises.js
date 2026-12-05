// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// 2. Ejercicios: un ejercicio cada vez con sus series; abajo ‹ n / total ›. Mantener pulsado ›
// (o "Valoración →") marca el ejercicio como terminado y pasa al siguiente.

import { h, useEffect, useMemo, useRef, useState, useStore } from '../../ui/dom.js';
import { toast } from '../../ui/components.js';
import { ConfirmDialog } from '../../ui/dialog.js';
import { alert as ring, unlockAudio, vibrate } from '../../ui/feedback.js';
import { GroupIcon } from '../../ui/groups.js';
import { panels, setInExercises } from '../../ui/panels.js';
import { CUSTOM_ROUTINE_DAY, customExercise, newExercise } from '../../data/draft.js';
import { formatSet, loadModeLabel } from '../../data/format.js';
import { ExerciseType } from '../../data/models.js';
import { bestsBefore } from '../../data/records.js';
import { customRoutines, saveCustomRoutine } from '../../data/store.js';
import { daysBetween } from '../../data/text.js';
import { hasData, nextId, withDropSet, withNewSet } from '../../data/train.js';
import { ExercisePickerDialog, OrderDialog, SaveRoutineDialog } from './dialogs.js';
import { FinishBadge } from './parts.js';
import { QuickPanel, QuickPanelEdge } from './quickpanel.js';
import { CompactKeypad, SetsTable } from './sets.js';

const HOLD_MS = 1000;
const GRACE_MS = 150; // antes, es un toque
const nowSeconds = () => Math.floor(Date.now() / 1000);
const clock = (epoch) => { const d = new Date(epoch * 1000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** Aviso fijo mientras el ejercicio que has dejado atrás siga sin marcar como terminado. */
const PendingBanner = ({ exercise, onFinish }) => h('div', { class: 'pending-banner', role: 'status' },
  h('div', { class: 'grow' }, h('strong', null, `Has dejado «${exercise.name}» sin terminar`), h('div', { class: 'small muted' }, 'Márcalo antes de apuntar series aquí.')),
  h('button', { class: 'btn red', onClick: onFinish }, 'Terminado'));

function ExerciseCard({ catalog, history, date, exercise, hold, onHold, target, onTarget, finishProgress, change }) {
  const template = catalog.template(exercise.name);
  const meta = [template ? [template.muscle, template.section].filter(Boolean).join(' – ') : exercise.muscle, loadModeLabel(exercise.loadMode)].filter(Boolean);
  const last = useMemo(() => {
    for (let i = history.length - 1; i >= 0; i--) {
      const s = history[i];
      if (s.date >= date) continue;
      const e = s.exercises.find((x) => x.name === exercise.name && !x.warmup && x.sets.length);
      if (e) return { session: s, exercise: e };
    }
    return null;
  }, [history, exercise.name, date]);
  const bests = useMemo(() => bestsBefore(history, exercise.name, date), [history, exercise.name, date]);
  const bodyWeight = useMemo(() => history.filter((s) => s.date <= date).at(-1)?.effectiveBodyWeight ?? null, [history, date]);
  const lastSet = exercise.sets.at(-1);
  const canDrop = exercise.type === ExerciseType.STRENGTH && lastSet && (lastSet.weight.trim() || lastSet.reps.trim());
  const days = last ? daysBetween(last.session.date, date) : 0;
  return h('div', { class: 'card pad exercise-card' },
    h('div', { class: 'row' },
      h(GroupIcon, { group: exercise.group, size: 24 }),
      h('h2', { class: 'exercise-name' }, exercise.name),
      h(FinishBadge, { progress: finishProgress, done: exercise.finishedAt != null, onClick: exercise.finishedAt != null ? () => change((e) => ({ ...e, finishedAt: null })) : null }),
      exercise.finishedAt != null ? h('span', { class: 'finish-time' }, clock(exercise.finishedAt)) : null),
    meta.length ? h('div', { class: 'muted small' }, meta.join(' · ')) : null,
    last ? h('div', { class: 'last-time' },
      `Última vez (${days === 1 ? 'ayer' : `hace ${days} días`}): `,
      last.exercise.sets.map((s) => formatSet(s, last.exercise).split(' · RIR')[0].split(' · fallo')[0]).join(' · ')) : null,
    h(SetsTable, { exercise, hold, onHold, change, bests, bodyWeight, target, onTarget }),
    h('div', { class: 'row set-buttons' },
      h('button', { class: 'btn green grow', onClick: () => change(withNewSet) }, '+ Serie'),
      canDrop ? h('button', { class: 'btn drop', onClick: () => change(withDropSet) }, '↳ Drop') : null),
    h('label', { class: 'field-label' }, 'Notas',
      h('textarea', { class: 'field block', rows: 2, value: exercise.notes, onInput: (e) => { const notes = e.target.value; change((x) => ({ ...x, notes })); } })));
}

export function ExercisesStep({ user, catalog, history, draft, update, onDiscard, onNext, editing = false, onChangeRoutine = null, askBeforeChange = true, startIndex = 0 }) {
  const [index, setIndexRaw] = useState(startIndex);
  const [dialog, setDialog] = useState(null); // 'add' | 'swap' | 'order' | 'delete' | 'discard' | 'routine' | 'change'
  const [hold, setHold] = useState(null); // { exerciseId, setIndex, startedAt, seconds }
  const [keyTarget, setKeyTarget] = useState(null);
  const [finishProgress, setFinishProgress] = useState(0);
  const { quick } = useStore(panels);
  const total = draft.exercises.length;
  const at = Math.min(Math.max(0, index), Math.max(0, total - 1));
  const current = draft.exercises[at] ?? null;
  const latest = useRef(null);
  latest.current = { draft, hold, update, total };
  const setIndex = (i) => setIndexRaw(i);

  // ⏱ arriba y el panel rápido solo aquí
  useEffect(() => { setInExercises(true); return () => setInExercises(false); }, []);
  // Se recuerda el ejercicio que tienes delante
  useEffect(() => { if (!editing && user) localStorage.setItem(`trainFocus_${user.key}`, String(at)); }, [at]);
  // El teclado se cierra al cambiar de ejercicio
  useEffect(() => { if (keyTarget && keyTarget.exerciseId !== current?.id) setKeyTarget(null); }, [current?.id]);

  const updateExercise = (id, fn) => update((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === id ? fn(e) : e)) }));
  const markFinished = (id) => updateExercise(id, (e) => ({ ...e, finishedAt: nowSeconds() }));

  // ---- Isométricas: ▶ cuenta atrás con los segundos puestos; ■ la para y se queda lo aguantado
  const stopHold = () => {
    const { hold: h0, update: up } = latest.current;
    if (!h0) return;
    setHold(null);
    const held = String(Math.min(h0.seconds, Math.max(0, Math.floor((Date.now() - h0.startedAt) / 1000))));
    up((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === h0.exerciseId ? { ...e, sets: e.sets.map((s, j) => (j === h0.setIndex ? { ...s, seconds: held } : s)) } : e)) }));
    vibrate([0, 80, 60, 80]);
  };
  const toggleHold = (exerciseId, setIndex) => {
    const running = latest.current.hold;
    if (running) {
      stopHold();
      if (running.exerciseId === exerciseId && running.setIndex === setIndex) return;
    }
    const seconds = parseInt(draft.exercises.find((e) => e.id === exerciseId)?.sets[setIndex]?.seconds ?? '', 10) || 0;
    if (seconds <= 0) return;
    unlockAudio();
    setHold({ exerciseId, setIndex, startedAt: Date.now(), seconds });
    vibrate(120);
  };
  useEffect(() => {
    if (!hold) return undefined;
    const id = setTimeout(() => { setHold(null); ring(); }, Math.max(0, hold.startedAt + hold.seconds * 1000 - Date.now()));
    return () => clearTimeout(id);
  }, [hold]);
  useEffect(() => () => stopHold(), []);

  // ---- Mantener pulsado › : terminado y al siguiente
  const press = useRef(null);
  const onTapNext = () => {
    if (at >= total - 1) { if (total > 0) onNext(); } else setIndex(at + 1);
  };
  const pressStart = (e) => {
    if (e.button > 0) return;
    const exercise = current;
    const p = { start: performance.now(), done: false, raf: 0 };
    press.current = p;
    if (!exercise || exercise.finishedAt != null) return;
    const tick = () => {
      if (press.current !== p) return;
      const progress = Math.min(1, Math.max(0, (performance.now() - p.start - GRACE_MS) / (HOLD_MS - GRACE_MS)));
      setFinishProgress(progress);
      if (progress >= 1) {
        p.done = true;
        setFinishProgress(0);
        markFinished(exercise.id);
        vibrate([0, 40, 70, 40]);
        setTimeout(() => setIndexRaw((i) => (i < latest.current.total - 1 ? i + 1 : i)), 350);
        return;
      }
      p.raf = requestAnimationFrame(tick);
    };
    p.raf = requestAnimationFrame(tick);
  };
  const pressEnd = (tap) => () => {
    const p = press.current;
    if (!p) return;
    press.current = null;
    cancelAnimationFrame(p.raf);
    setFinishProgress(0);
    if (tap && !p.done && performance.now() - p.start < GRACE_MS + 250) onTapNext();
  };

  const behind = draft.exercises.slice(0, at).findLast((e) => e.finishedAt == null && hasData(e));
  const last = at >= total - 1;
  const keypadExercise = keyTarget ? draft.exercises.find((e) => e.id === keyTarget.exerciseId) : null;
  const addExercise = (make) => {
    update((d) => ({ ...d, exercises: [...d.exercises, make(nextId(d))] }));
    setIndex(total); // el nuevo queda el último
  };
  const swapExercise = (make) => update((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === current.id ? make(nextId(d)) : e)) }));
  const closeDialog = () => setDialog(null);

  return h('div', { class: `train-exercises${behind ? ' behind' : ''}${keypadExercise ? ' with-keypad' : ''}` },
    behind ? h(PendingBanner, { exercise: behind, onFinish: () => markFinished(behind.id) }) : null,
    h('div', { class: 'screen' },
      current ? h(ExerciseCard, {
        key: current.id, catalog, history, date: draft.date, exercise: current,
        hold: hold?.exerciseId === current.id ? hold : null, onHold: (i) => toggleHold(current.id, i),
        target: keyTarget, onTarget: setKeyTarget, finishProgress,
        change: (fn) => updateExercise(current.id, fn),
      }) : h('div', { class: 'card pad' }, h('strong', null, 'Todavía no hay ejercicios'),
        h('p', { class: 'muted' }, 'Añade el primero desde el panel de entreno rápido (la pestaña del borde derecho).'),
        h('button', { class: 'btn block', onClick: () => setDialog('add') }, '+ Añadir ejercicio'))),
    keypadExercise
      ? h(CompactKeypad, { key: `${keyTarget.exerciseId}/${keyTarget.set}/${keyTarget.field}`, exercise: keypadExercise, target: keyTarget, onTarget: setKeyTarget, change: (fn) => updateExercise(keypadExercise.id, fn) })
      : h('nav', { class: 'pager', 'aria-label': 'Ejercicios' },
        h('button', { class: 'chip pager-btn', disabled: at === 0, onClick: () => setIndex(at - 1), 'aria-label': 'Ejercicio anterior' }, '‹'),
        h('div', { class: 'pager-center' },
          h('strong', null, total ? `${at + 1} / ${total} ejercicios` : '0 ejercicios'),
          h('div', { class: 'dots' }, draft.exercises.map((e, i) => {
            const finished = e.finishedAt != null;
            const pending = i < at && !finished;
            return h('button', {
              key: e.id, class: `dot${i === at ? ' current' : ''}${finished ? ' finished' : ''}${pending ? ' pending' : ''}`,
              'aria-label': `${e.name}: ${finished ? 'terminado' : pending ? 'sin marcar como terminado' : 'pendiente'}`, onClick: () => setIndex(i),
            });
          }))),
        h('button', {
          class: last ? 'btn pager-next' : 'chip pager-btn', disabled: last && !total,
          'aria-label': last ? 'Valoración' : 'Siguiente ejercicio (mantener pulsado: terminado)',
          onPointerDown: pressStart, onPointerUp: pressEnd(true), onPointerLeave: pressEnd(false), onPointerCancel: pressEnd(false),
          onContextMenu: (e) => e.preventDefault(),
          onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTapNext(); } },
        }, last ? 'Valoración →' : '›')),
    !quick && !keypadExercise ? h(QuickPanelEdge, null) : null,
    quick ? h(QuickPanel, {
      exercise: current, template: current ? catalog.template(current.name) : null, exerciseCount: total,
      onAdd: () => setDialog('add'), onSwap: () => setDialog('swap'), onOrder: () => setDialog('order'), onDelete: () => setDialog('delete'),
      onChangeRoutine: onChangeRoutine ? () => (askBeforeChange ? setDialog('change') : onChangeRoutine()) : null,
      onSaveRoutine: !editing && user && total ? () => setDialog('routine') : null,
      discardLabel: editing ? 'Cancelar la edición' : 'Descartar la sesión', onDiscard: () => setDialog('discard'),
    }) : null,
    dialog === 'add' || (dialog === 'swap' && current) ? h(ExercisePickerDialog, {
      user, catalog, history, title: dialog === 'swap' ? `Cambiar ${current.name}` : 'Añadir ejercicio', onClose: closeDialog,
      onPick: (name) => { closeDialog(); (dialog === 'swap' ? swapExercise : addExercise)((id) => newExercise(id, name, catalog, history)); },
      onCustom: (r) => { closeDialog(); (dialog === 'swap' ? swapExercise : addExercise)((id) => customExercise(id, r.name, r, catalog, history)); },
    }) : null,
    dialog === 'order' ? h(OrderDialog, { exercises: draft.exercises, onClose: closeDialog, onConfirm: (list) => { closeDialog(); update((d) => ({ ...d, exercises: list })); } }) : null,
    dialog === 'delete' && current ? h(ConfirmDialog, {
      title: 'Eliminar ejercicio', text: `¿Quitar «${current.name}» de la sesión?`, confirm: 'Eliminar', danger: true, onClose: closeDialog,
      onConfirm: () => { update((d) => ({ ...d, exercises: d.exercises.filter((e) => e.id !== current.id) })); setIndex(Math.max(0, at - 1)); },
    }) : null,
    dialog === 'change' && onChangeRoutine ? h(ConfirmDialog, {
      title: 'Cambiar rutina', text: 'Volverás a la lista de rutinas y se descartará lo apuntado en esta sesión (no afecta al historial).',
      confirm: 'Cambiar', cancel: 'Seguir aquí', onClose: closeDialog, onConfirm: onChangeRoutine,
    }) : null,
    dialog === 'routine' && user ? h(SaveRoutineDialog, {
      initial: draft.week && draft.day === CUSTOM_ROUTINE_DAY ? draft.week : '', existing: Object.keys(customRoutines(user.key)), onClose: closeDialog,
      onSave: async (name) => {
        closeDialog();
        const error = await saveCustomRoutine(user.key, name, draft.exercises.map((e) => e.name));
        toast(error ?? `Rutina «${name}» guardada: la tienes en Entrenar › Rutina.`);
      },
    }) : null,
    dialog === 'discard' ? h(ConfirmDialog, {
      title: editing ? 'Cancelar la edición' : 'Descartar la sesión',
      text: editing ? 'Se perderán los cambios; la sesión guardada se queda como estaba.' : 'Se perderá lo registrado en esta sesión (no afecta al historial).',
      confirm: editing ? 'Salir sin guardar' : 'Descartar', danger: true, onClose: closeDialog, onConfirm: onDiscard,
    }) : null);
}
