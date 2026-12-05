// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Lo que sale en la imagen de una sesión: series agrupadas,
// 1RM estimado, récord y sensaciones. Trabaja con la sesión tal como se guarda (JSON de la copia).

import { ExerciseType } from './models.js';
import { formatDayFull, formatNumber } from './text.js';

// Nombres cortos de los días de la rutina base
const ROUTINE_LABELS = {
  'Día 1 – Tren superior (tirón + pecho secundario)': 'Día 1 – Tren superior (tirón)',
  'Día 2 – Tren superior (empuje + hombro y brazos)': 'Día 2 – Tren superior (empuje)',
};

const isNil = (v) => v === null || v === undefined;

/** parseFloat con coma decimal: número o texto que empieza por número; si no, null. */
export function toNumber(value) {
  if (isNil(value)) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' && typeof value !== 'boolean') return null;
  const match = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(String(value).replaceAll(',', '.'));
  return match ? Number(match[0].trim()) : null;
}

/** Epley; por encima de 12 repeticiones deja de ser fiable. */
export function estimateOneRepMax(weight, reps) {
  if (weight == null || reps == null || weight === 0 || reps === 0 || reps > 12) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

const text = (obj, key) => (obj && !isNil(obj[key]) ? String(obj[key]) : '');
const truthy = (v) => v === true || v === 'true';
const setsOf = (exercise) => (Array.isArray(exercise?.sets) ? exercise.sets.filter((s) => s && typeof s === 'object') : []);
const isWarmup = (exercise) => truthy(exercise?.calentamiento);

function bestEstimatedMax(sets) {
  let best = 0;
  for (const set of sets) {
    const e = estimateOneRepMax(toNumber(set.peso), toNumber(set.reps));
    if (e != null && e > best) best = e;
  }
  return best;
}

function previousBest(history, name, before) {
  let best = 0;
  for (const session of history) {
    const date = text(session, 'date');
    if (!date || date >= before || !Array.isArray(session.exercises)) continue;
    for (const ex of session.exercises) {
      if (!ex || text(ex, 'nombre') !== name || isWarmup(ex)) continue;
      best = Math.max(best, bestEstimatedMax(setsOf(ex)));
    }
  }
  return best;
}

const first = (...values) => values.find((v) => !isNil(v));

/** Datos de la imagen: [saved] la sesión guardada, [history] el historial del usuario (JSON). */
export function sessionImageData(saved, history, userName, catalog) {
  const date = text(saved, 'date');
  const dateLabel = /^\d{4}-\d{2}-\d{2}$/.test(date) ? formatDayFull(date) : date;
  // El día genérico de las rutinas personalizadas ("Día 1 - Sesión guardada") no se muestra
  const day = text(saved, 'day');
  const routineLabel = [text(saved, 'week'), /sesi[oó]n guardada/i.test(day) ? '' : day].filter(Boolean)
    .map((l) => ROUTINE_LABELS[l] ?? l).join(' · ');

  let effectiveSets = 0;
  let volume = 0;
  const list = Array.isArray(saved?.exercises) ? saved.exercises.filter((e) => e && typeof e === 'object') : [];
  const exercises = list.map((ex) => {
    const warmup = isWarmup(ex);
    const name = text(ex, 'nombre');
    const musculo = text(ex, 'musculo');
    const type = catalog.typeOf(name, text(ex, 'tipo'), musculo);
    const sets = setsOf(ex);
    const chips = [];
    for (const set of sets) {
      if (type === ExerciseType.ISOMETRIC) {
        const seconds = toNumber(first(set.segundos, set.tiempo, set.reps));
        if (seconds == null) continue;
        const load = toNumber(set.peso);
        const rir = toNumber(set.rir);
        chips.push({ main: `${formatNumber(seconds, 0)} s${load != null && load !== 0 ? ` · +${formatNumber(load)} kg` : ''}`, extra: rir != null ? `RIR ${formatNumber(rir, 0)}` : '', failure: false });
        if (!warmup) effectiveSets++;
      } else if (type === ExerciseType.CARDIO) {
        const intensity = toNumber(first(set.intensidad, set.peso));
        const time = toNumber(first(set.tiempo, set.reps));
        if (intensity == null && time == null) continue;
        chips.push({ main: [intensity != null ? `Int. ${formatNumber(intensity)}` : null, time != null ? `${formatNumber(time, 2)} min` : null].filter(Boolean).join(' · '), extra: '', failure: false });
        if (!warmup) effectiveSets++;
      } else {
        const weight = toNumber(set.peso);
        const reps = toNumber(set.reps);
        if (weight == null && reps == null) continue;
        const main = weight != null && reps != null ? `${formatNumber(weight)} kg × ${formatNumber(reps, 0)}`
          : reps != null ? `${formatNumber(reps, 0)} reps` : `${formatNumber(weight)} kg`;
        const failure = truthy(set.fallo);
        const rir = toNumber(set.rir);
        chips.push({ main: (truthy(set.drop) ? '↳ ' : '') + main, extra: failure ? 'fallo' : rir != null ? `RIR ${formatNumber(rir, 0)}` : '', failure });
        if (!warmup) {
          effectiveSets++;
          if (weight != null && reps != null && weight !== 0 && reps !== 0) volume += weight * reps;
        }
      }
    }
    // Series seguidas idénticas en una sola etiqueta ("3× 70 kg × 10")
    const grouped = [];
    for (const chip of chips) {
      const last = grouped.at(-1);
      if (last && last.main === chip.main && last.extra === chip.extra && last.failure === chip.failure) last.count++;
      else grouped.push({ ...chip, count: 1 });
    }
    const best = type !== ExerciseType.STRENGTH || warmup ? 0 : bestEstimatedMax(sets);
    const previous = best > 0 ? previousBest(history, name, date) : 0;
    const meta = [musculo || null, warmup ? 'Calentamiento' : null, best > 0 ? `1RM est. ${formatNumber(best, 0)} kg` : null].filter(Boolean).join(' · ');
    return {
      name: name || 'Ejercicio', meta, warmup, chips: grouped,
      note: text(ex, 'notes').trim(),
      record: best > 0 && previous > 0 && best > previous + 0.01,
    };
  });

  const s = saved?.sensations && typeof saved.sensations === 'object' ? saved.sensations : {};
  const painText = text(s, 'pain') === 'si' ? ['Sí', text(s, 'painZone'), text(s, 'painExercise')].filter(Boolean).join(' · ') : 'No';
  const general = text(s, 'general');
  const bodyWeight = toNumber(s.weight);
  return {
    dateLabel, routineLabel,
    userName: userName || text(saved, 'user'),
    stats: [
      ['Ejercicios', String(exercises.filter((e) => !e.warmup).length)],
      ['Series', String(effectiveSets)],
      ['Volumen', volume === 0 ? '—' : volume >= 10_000 ? `${formatNumber(volume / 1000, 1)}k kg` : `${formatNumber(volume, 0)} kg`],
      ['Sensación', general ? `${general}/10` : '—'],
    ],
    exercises,
    general: toNumber(s.general),
    tiredness: toNumber(s.tiredness),
    painText,
    bodyWeight: bodyWeight !== 0 ? bodyWeight : null,
    comment: (text(s, 'comment') || text(saved, 'comment')).trim(),
  };
}

/** Nombre del archivo: sesion_2026-11-05_Día_1.png */
export function sessionImageFileName(date, day) {
  const shortDay = String(day ?? '').split(/[–—-]/)[0].trim();
  return `${['sesion', date, shortDay].filter(Boolean).join('_').replace(/[^\w.\-áéíóúñÁÉÍÓÚÑ]+/g, '_')}.png`;
}
