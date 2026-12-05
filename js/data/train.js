// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Reglas de Entrenar sin pantalla: columnas de la tabla de
// series, teclado compacto, dropsets, cuenta atrás, buscador de ejercicios y comprobaciones al guardar.

import { emptySet } from './draft.js';
import { ExerciseType, LoadMode } from './models.js';
import { plainText } from './text.js';

/** Columnas editables de la tabla de series: { label, key, decimal }. */
export function setFields(exercise) {
  const weightLabel = exercise.loadMode === LoadMode.ADD ? 'Lastre kg'
    : exercise.loadMode === LoadMode.SUBTRACT ? 'Asist. kg'
      : exercise.type === ExerciseType.ISOMETRIC ? 'Lastre kg' : 'Peso kg';
  if (exercise.type === ExerciseType.CARDIO) {
    return [{ label: 'Intensidad', key: 'intensity', decimal: true }, { label: 'Minutos', key: 'minutes', decimal: true }];
  }
  return [
    { label: weightLabel, key: 'weight', decimal: true },
    exercise.type === ExerciseType.ISOMETRIC ? { label: 'Segundos', key: 'seconds', decimal: false } : { label: 'Reps', key: 'reps', decimal: false },
    { label: 'RIR', key: 'rir', decimal: false },
  ];
}

/**
 * Tecla del teclado compacto sobre el valor [current]. [fresh]: recién llegado a la casilla (la
 * primera tecla sustituye lo que había). Devuelve el valor nuevo o null si la tecla no hace nada.
 */
export function pressKey(current, key, fresh, decimal) {
  const base = fresh ? '' : current;
  if (key === '⌫') return current.slice(0, -1);
  if (key === 'C') return '';
  if (key === ',') return decimal && !base.includes(',') ? (base || '0') + ',' : null;
  return base.length < 6 ? base + key : null;
}

/** Casilla siguiente del teclado ("Sig."): campo siguiente, luego la serie siguiente; null al final. */
export function nextTarget(target, fieldCount, setCount) {
  if (target.field + 1 < fieldCount) return { ...target, field: target.field + 1 };
  if (target.set + 1 < setCount) return { ...target, set: target.set + 1, field: 0 };
  return null;
}

/**
 * Peso de la siguiente bajada de un dropset: un 20 % menos, redondeado a 2,5 kg (a 1 kg por debajo
 * de 20 kg). Con asistencia se deja igual (bajar sería más difícil, no más fácil).
 */
export function dropWeight(weight, mode) {
  const w = Number(weight.replace(',', '.'));
  if (weight.trim() === '' || !Number.isFinite(w)) return weight;
  if (mode === LoadMode.SUBTRACT || w <= 0) return weight;
  const step = w * 0.8 >= 20 ? 2.5 : 1;
  const next = Math.round((w * 0.8) / step) * step;
  return Number.isInteger(next) ? String(next) : String(next).replace('.', ',');
}

/** "+ Serie": copia de la última serie normal (sin RIR, fallo ni bajada). */
export function withNewSet(exercise) {
  const last = exercise.sets.findLast((s) => !s.drop) ?? exercise.sets.at(-1);
  return { ...exercise, sets: [...exercise.sets, last ? { ...last, rir: '', failure: false, drop: false } : emptySet()] };
}

/** "↳ Drop": otra serie seguida con un 20 % menos de peso, marcada como bajada. */
export function withDropSet(exercise) {
  const last = exercise.sets.at(-1);
  return { ...exercise, sets: [...exercise.sets, emptySet({ weight: dropWeight(last?.weight ?? '', exercise.loadMode), drop: true })] };
}

/** ¿Tiene alguna serie apuntada? (para el aviso de "lo has dejado sin terminar"). */
export const hasData = (e) => e.sets.some((s) => s.weight.trim() || s.reps.trim() || s.seconds.trim() || s.minutes.trim());

// ---------- Cuenta atrás ----------

export const formatClock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** "90", "1:30" o "1.30" → segundos (null si no vale; de 1 s a 99:59). */
export function parseDuration(text) {
  const t = text.trim().replace(/[.,]/g, ':');
  if (!t) return null;
  const parts = t.split(':');
  let s = null;
  if (parts.length === 1 && /^\d+$/.test(parts[0])) s = Number(parts[0]);
  if (parts.length === 2 && /^\d*$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
    const m = Number(parts[0] || '0');
    const sec = Number(parts[1]);
    s = sec >= 60 ? null : m * 60 + sec;
  }
  return s !== null && s >= 1 && s <= 5999 ? s : null;
}

// ---------- Buscador y personalizados ----------

const byPlain = (a, b) => { const x = plainText(a); const y = plainText(b); return x < y ? -1 : x > y ? 1 : 0; };

/** Ejercicios para elegir: catálogo y los usados en el historial, primero los más hechos. [[nombre, grupo]]. */
export function pickerEntries(catalog, history) {
  const counts = new Map();
  const groups = new Map();
  for (const t of catalog.templates.values()) groups.set(t.name, catalog.groupOf(t.name, t.muscle));
  for (const s of history) {
    for (const e of s.exercises) {
      counts.set(e.name, (counts.get(e.name) ?? 0) + 1);
      if (!groups.has(e.name)) groups.set(e.name, e.group);
    }
  }
  return [...groups].sort((a, b) => (counts.get(b[0]) ?? 0) - (counts.get(a[0]) ?? 0) || byPlain(a[0], b[0]));
}

/** Filtra por texto (sin acentos), grupo y favoritos; los favoritos van primero. */
export function filterEntries(entries, { query = '', group = null, favorites = [], onlyFavorites = false }) {
  const q = plainText(query.trim());
  const fav = new Set(favorites);
  const shown = entries.filter(([name, g]) => (!group || g === group) && (!onlyFavorites || fav.has(name)) && plainText(name).includes(q));
  return [...shown.filter(([n]) => fav.has(n)), ...shown.filter(([n]) => !fav.has(n))];
}

export const PICKER_GROUPS = ['Pecho', 'Espalda', 'Hombros', 'Brazos', 'Antebrazos', 'Piernas', 'Core', 'Cardio'];

/** Músculos del catálogo con su grupo (el más frecuente), en orden alfabético: Map músculo → grupo. */
export function muscles(catalog) {
  const counts = new Map();
  for (const t of catalog.templates.values()) {
    const m = t.muscle.trim();
    if (!m || !t.group.trim() || m.includes('/')) continue;
    const byGroup = counts.get(m) ?? new Map();
    byGroup.set(t.group, (byGroup.get(t.group) ?? 0) + 1);
    counts.set(m, byGroup);
  }
  const result = [...counts].map(([m, byGroup]) => [m, [...byGroup].sort((a, b) => b[1] - a[1])[0][0]]);
  return new Map(result.sort((a, b) => byPlain(a[0], b[0])));
}

// ---------- Guardar ----------

/** Lo que falta para guardar una sesión nueva ("Falta: …"), o null. */
export function missingForSave(d) {
  const missing = [];
  if (!d.exercises.length) missing.push('algún ejercicio');
  if (d.general == null) missing.push('las sensaciones');
  if (d.tiredness == null) missing.push('el cansancio');
  if (d.pain && !d.painZone.trim()) missing.push('la zona del dolor');
  if (d.pain && !d.painExercise.trim()) missing.push('el ejercicio responsable del dolor');
  return missing.length ? `Falta: ${missing.join(', ')}.` : null;
}

/** Al guardar los cambios de una sesión del historial: basta con un ejercicio y un peso válido. */
export function editError(d) {
  if (!d.exercises.length) return 'Falta: algún ejercicio.';
  const w = d.bodyWeight.trim().replace(',', '.');
  if (w && !(Number(w) > 0)) return 'Introduce un peso corporal válido.';
  return null;
}

/** Siguiente id libre de ejercicio en el borrador. */
export const nextId = (d) => d.exercises.reduce((m, e) => Math.max(m, e.id), 0) + 1;
