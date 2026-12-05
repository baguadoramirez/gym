// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Pantalla de Inicio: última sesión, objetivo de 3 sesiones en 7 días y récords recientes de carga.

import { LoadMode } from './models.js';
import { addDays, today as todayIso } from './text.js';

// Mejor carga de cada ejercicio (en asistidos, la menor asistencia) frente a todas las anteriores
function records(sortedDesc, cutoff) {
  const best = new Map();
  const result = [];
  for (const s of [...sortedDesc].reverse()) {
    for (const e of s.exercises) {
      if (e.warmup) continue;
      const key = e.name.trim().toLowerCase();
      if (!key) continue;
      const weights = e.sets.map((set) => set.weight).filter((w) => w != null);
      if (!weights.length) continue;
      const subtract = e.loadMode === LoadMode.SUBTRACT;
      const sessionBest = subtract ? Math.min(...weights) : Math.max(...weights);
      const previous = best.get(key);
      const improvement = previous != null && (subtract ? sessionBest < previous : sessionBest > previous);
      if (improvement && s.date >= cutoff) result.push({ name: e.name, weight: sessionBest, previous, subtract, date: s.date });
      if (previous == null || improvement) best.set(key, sessionBest);
    }
  }
  return result;
}

/** { total, last, lastExercises, week, records } (récords de los últimos 30 días, del más antiguo al más reciente). */
export function dashboard(sessions, today = todayIso()) {
  // Estable: a igual fecha, el orden guardado
  const sorted = [...sessions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const weekCutoff = addDays(today, -6);
  const last = sorted[0] ?? null;
  return {
    total: sorted.length,
    last,
    lastExercises: last ? last.exercises.filter((e) => !e.warmup).length : 0,
    week: sorted.filter((s) => s.date >= weekCutoff).length,
    records: records(sorted, addDays(today, -29)),
  };
}
