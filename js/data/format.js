// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Textos de series y ejercicios.

import { ExerciseType, LoadMode } from './models.js';
import { formatNumber } from './text.js';

function bodyWeightSet(set, mode) {
  const reps = set.reps != null ? formatNumber(set.reps, 0) : null;
  const weight = set.weight != null && set.weight > 0 ? set.weight : null;
  if (mode === LoadMode.SUBTRACT && weight != null) return `Asist. ${formatNumber(weight)} kg${reps ? ` × ${reps}` : ''}`;
  if (weight != null) return `+${formatNumber(weight)} kg${reps ? ` × ${reps}` : ''}`;
  if (reps) return `${reps} reps`;
  return '—';
}

/**
 * Texto de una serie: "50 kg × 10 · RIR 2", "35 s · +5 kg", "Int. 7 · 20 min".
 * Con peso corporal: "8 reps" o "+10 kg × 8" (lastre) y "Asist. 15 kg × 8" (máquina asistida).
 */
export function formatSet(set, exercise) {
  let main;
  if (exercise.type === ExerciseType.ISOMETRIC) {
    main = [set.seconds != null ? `${formatNumber(set.seconds, 0)} s` : null, set.weight != null && set.weight > 0 ? `+${formatNumber(set.weight)} kg` : null].filter(Boolean).join(' · ');
  } else if (exercise.type === ExerciseType.CARDIO) {
    main = [set.intensity != null ? `Int. ${formatNumber(set.intensity)}` : null, set.minutes != null ? `${formatNumber(set.minutes, 2)} min` : null].filter(Boolean).join(' · ');
  } else if (exercise.loadMode !== LoadMode.NONE) {
    main = bodyWeightSet(set, exercise.loadMode);
  } else if (set.weight != null && set.reps != null) main = `${formatNumber(set.weight)} kg × ${formatNumber(set.reps, 0)}`;
  else if (set.reps != null) main = `${formatNumber(set.reps, 0)} reps`;
  else if (set.weight != null) main = `${formatNumber(set.weight)} kg`;
  else main = '—';
  const extra = set.failure ? 'fallo' : set.rir != null ? `RIR ${formatNumber(set.rir, 0)}` : null;
  return (set.drop ? '↳ ' : '') + [main || '—', extra].filter(Boolean).join(' · ');
}

/** Cómo se carga el ejercicio, para la línea de detalle. */
export function loadModeLabel(mode) {
  return mode === LoadMode.ADD ? 'Peso corporal' : mode === LoadMode.SUBTRACT ? 'Asistida (se resta)' : '';
}
