// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Modelo de datos. Objetos simples:
//   Set      { weight, reps, seconds, minutes, intensity, rir, failure, drop }  (null si no aplica)
//   Exercise { name, muscle, warmup, type, sets, notes, group, loadMode, finishedAt }
//   Session  { key, date, week, day, exercises, sensations, heartRate, effectiveBodyWeight }
//   Sensations { general, tiredness, bodyWeight, pain, painZone, comment }
//   HeartRate  { avg, sd, min, max, samples: [[segundosEpoch, ppm]], end }
// Lo derivado (series de trabajo, volumen, nombre de la rutina…) son funciones de aquí.

export const ExerciseType = Object.freeze({ STRENGTH: 'STRENGTH', ISOMETRIC: 'ISOMETRIC', CARDIO: 'CARDIO' });

/** Peso corporal: NONE = no cuenta; ADD = suma el lastre (dominadas); SUBTRACT = resta la asistencia. */
export const LoadMode = Object.freeze({ NONE: 'NONE', ADD: 'ADD', SUBTRACT: 'SUBTRACT' });

export function setIsEmpty(set) {
  return [set.weight, set.reps, set.seconds, set.minutes, set.intensity].every((v) => v === null || v === undefined);
}

/** Carga real de una serie: con peso corporal suma el lastre o resta la asistencia. */
export function effectiveLoad(exercise, set, bodyWeight) {
  switch (exercise.loadMode) {
    case LoadMode.ADD: return bodyWeight == null ? null : bodyWeight + (set.weight ?? 0);
    case LoadMode.SUBTRACT: return bodyWeight == null || set.weight == null ? null : Math.max(0, bodyWeight - set.weight);
    default: return set.weight ?? null;
  }
}

// "Día 1 – Tren superior (tirón + pecho secundario)" → "Día 1 – Tren superior (tirón)"
const shortDay = (day) => day.replace(/\s*\+[^)]*\)/g, ')');

/** Nombre legible de la rutina (getSessionRoutineLabel de la web). */
export function routineLabel(session) {
  const w = session.week.trim();
  const d = session.day.trim();
  const dayIsGeneric = d === '' || /sesi[oó]n guardada/i.test(d);
  if (/^semana\s*\d+$/i.test(w)) return dayIsGeneric ? '' : shortDay(d);
  if (w !== '' && !dayIsGeneric) return `${w} ${shortDay(d)}`;
  return w !== '' ? w : (dayIsGeneric ? '' : shortDay(d));
}

/** Series de trabajo (sin calentamientos ni vacías). */
export function workSets(session) {
  return session.exercises.filter((e) => !e.warmup).reduce((n, e) => n + e.sets.filter((s) => !setIsEmpty(s)).length, 0);
}

/** Volumen de fuerza (carga × repeticiones), sin calentamientos, cardio ni isométricos. */
export function volumeKg(session) {
  let total = 0;
  for (const e of session.exercises) {
    if (e.warmup || e.type !== ExerciseType.STRENGTH) continue;
    for (const s of e.sets) {
      const load = effectiveLoad(e, s, session.effectiveBodyWeight);
      if (s.reps != null && s.reps > 0 && load != null) total += s.reps * load;
    }
  }
  return total;
}

/** Grupos trabajados (sin calentamientos), en orden de aparición. */
export function sessionGroups(session) {
  return [...new Set(session.exercises.filter((e) => !e.warmup).map((e) => e.group))];
}
