// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Récords personales de cada ejercicio: más peso, más repeticiones, mejor 1RM estimado (Epley) y,
// en isométricos, más segundos. En asistidos, "más peso" es menos asistencia.

import { ExerciseType, LoadMode, effectiveLoad, setIsEmpty } from './models.js';

/** 1RM estimado (Epley) de una serie con su carga real. */
export const epley = (load, reps) => load * (1 + reps / 30);

const better = (mode, candidate, best) => best == null || (mode === LoadMode.SUBTRACT ? candidate < best : candidate > best);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const mark = (value, weight, reps, s) => ({ value, weight, reps, date: s.date, sessionKey: s.key });

/** Récords de todos los ejercicios (sin calentamientos ni cardio), del más reciente al más antiguo. */
export function allRecords(sessions) {
  const acc = new Map();
  for (const s of [...sessions].sort(byDate)) {
    for (const e of s.exercises) {
      if (e.warmup || e.type === ExerciseType.CARDIO || !e.sets.some((set) => !setIsEmpty(set))) continue;
      let a = acc.get(e.name);
      if (!a) acc.set(e.name, (a = { name: e.name, weight: null, reps: null, oneRm: null, seconds: null, sessions: 0, last: s.date }));
      a.group = e.group; a.type = e.type; a.loadMode = e.loadMode;
      a.sessions++;
      a.last = s.date;
      for (const set of e.sets) {
        const w = set.weight;
        const r = set.reps;
        if (e.type === ExerciseType.ISOMETRIC) {
          if (set.seconds != null && set.seconds > 0 && (a.seconds === null || set.seconds > a.seconds.value)) a.seconds = mark(set.seconds, w, null, s);
          continue;
        }
        if (w != null && (r ?? 0) > 0 && better(e.loadMode, w, a.weight?.value)) a.weight = mark(w, w, r, s);
        // A igual peso, más reps también mejora la marca de peso
        else if (w != null && r != null && a.weight?.value === w && r > (a.weight?.reps ?? 0)) a.weight = mark(w, w, r, s);
        // Más repeticiones; a igualdad, la de más peso
        const rm = a.reps;
        if (r != null && r > 0 && (rm === null || r > rm.value || (r === rm.value && (w ?? 0) > (rm.weight ?? 0)))) a.reps = mark(r, w, r, s);
        const load = effectiveLoad(e, set, s.effectiveBodyWeight);
        if (load != null && load > 0 && r != null && r > 0) {
          const v = epley(load, r);
          if (a.oneRm === null || v > a.oneRm.value) a.oneRm = mark(v, w, r, s);
        }
      }
    }
  }
  return [...acc.values()]
    .map((a) => ({ name: a.name, group: a.group, type: a.type, loadMode: a.loadMode, maxWeight: a.weight, maxReps: a.reps, oneRm: a.oneRm, maxSeconds: a.seconds, sessions: a.sessions, last: a.last }))
    .sort((x, y) => (x.last < y.last ? 1 : x.last > y.last ? -1 : 0));
}

/** Lo mejor de un ejercicio en las sesiones anteriores a [date] (null si nunca se hizo). */
export function bestsBefore(sessions, name, date) {
  const before = sessions.filter((s) => s.date < date);
  if (!before.some((s) => s.exercises.some((e) => e.name === name && !e.warmup))) return null;
  const r = allRecords(before).find((x) => x.name === name);
  if (!r) return null;
  return { loadMode: r.loadMode, weight: r.maxWeight?.value ?? null, oneRm: r.oneRm?.value ?? null, reps: r.maxReps?.value ?? null, seconds: r.maxSeconds?.value ?? null };
}

/**
 * ¿Esta serie bate alguna marca anterior? Fuerza: más peso (menos asistencia), mejor 1RM
 * estimado o, sin peso, más repeticiones; isométricos: más segundos.
 */
export function isRecord(bests, type, weight, reps, seconds, bodyWeight) {
  if (!bests) return false;
  if (type === ExerciseType.CARDIO) return false;
  if (type === ExerciseType.ISOMETRIC) return seconds != null && seconds > 0 && bests.seconds != null && seconds > bests.seconds;
  if (reps == null || reps <= 0) return false;
  const byWeight = weight != null && bests.weight != null && (bests.loadMode === LoadMode.SUBTRACT ? weight < bests.weight : weight > bests.weight);
  const load = bests.loadMode === LoadMode.ADD ? (bodyWeight == null ? null : bodyWeight + (weight ?? 0))
    : bests.loadMode === LoadMode.SUBTRACT ? (bodyWeight == null || weight == null ? null : Math.max(0, bodyWeight - weight))
      : weight;
  const byRm = load != null && load > 0 && bests.oneRm != null && epley(load, reps) > bests.oneRm + 1e-9;
  // Peso corporal sin lastre ni dato de peso: cuentan las repeticiones
  const byReps = (weight == null || weight === 0) && load == null && bests.reps != null && reps > bests.reps;
  return byWeight || byRm || byReps;
}

/** Marcas batidas entre [from] y [to] (ambos incluidos): peso y 1RM estimado. */
export function improvements(sessions, from, to) {
  const bestWeight = new Map();
  const bestRm = new Map();
  const result = [];
  for (const s of [...sessions].sort(byDate)) {
    for (const e of s.exercises) {
      if (e.warmup || e.type !== ExerciseType.STRENGTH) continue;
      const weights = e.sets.filter((set) => (set.reps ?? 0) > 0).map((set) => set.weight).filter((w) => w != null);
      const rms = e.sets.map((set) => {
        const load = effectiveLoad(e, set, s.effectiveBodyWeight);
        return load != null && load > 0 && set.reps != null && set.reps > 0 ? epley(load, set.reps) : null;
      }).filter((v) => v != null);
      const inRange = s.date >= from && s.date <= to;
      if (weights.length) {
        const top = e.loadMode === LoadMode.SUBTRACT ? Math.min(...weights) : Math.max(...weights);
        const prev = bestWeight.get(e.name);
        if (prev != null && better(e.loadMode, top, prev) && inRange) result.push({ name: e.name, date: s.date, kind: 'Peso', value: top, previous: prev, unit: ' kg' });
        if (prev == null || better(e.loadMode, top, prev)) bestWeight.set(e.name, top);
      }
      if (rms.length) {
        const top = Math.max(...rms);
        const prev = bestRm.get(e.name);
        // Si ya cuenta como récord de peso, no se repite como 1RM
        if (prev != null && top > prev + 1e-9 && inRange && !result.some((x) => x.name === e.name && x.date === s.date)) {
          result.push({ name: e.name, date: s.date, kind: '1RM est.', value: top, previous: prev, unit: ' kg' });
        }
        if (prev == null || top > prev) bestRm.set(e.name, top);
      }
    }
  }
  return result;
}
