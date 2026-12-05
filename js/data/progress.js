// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Cálculos de Progreso: series por ejercicio con tendencia y
// récords, el selector de ejercicios y las series por grupo muscular.

import { ExerciseType, LoadMode, effectiveLoad } from './models.js';
import { addDays, daysBetween, plainText } from './text.js';

export const Metric = Object.freeze({ PERFORMANCE: 'PERFORMANCE', MAX_WEIGHT: 'MAX_WEIGHT', VOLUME: 'VOLUME' });
export const METRIC_LABELS = [[Metric.PERFORMANCE, '1RM est.'], [Metric.MAX_WEIGHT, 'Peso máx.'], [Metric.VOLUME, 'Volumen']];
export const BODY_WEIGHT = '__body_weight__';
export const BODY_WEIGHT_LABEL = 'Peso corporal';
/** La tendencia se compara con la sesión más cercana a hace 15 días. */
export const TREND_REFERENCE_DAYS = 15;
const TREND_ALPHA = 0.35;

/** Orden alfabético sin acentos ni mayúsculas (los espacios, antes que las letras). */
export const spanishOrder = (a, b) => {
  const x = plainText(a); const y = plainText(b);
  return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0;
};

/** Tendencia sin retraso: media de una exponencial hacia delante y otra hacia atrás. */
export function smoothTrend(values, alpha = TREND_ALPHA) {
  const n = values.length;
  const pass = (indices) => {
    const out = new Array(n);
    let previous = null;
    for (const i of indices) {
      previous = previous === null ? values[i] : alpha * values[i] + (1 - alpha) * previous;
      out[i] = previous;
    }
    return out;
  };
  const idx = [...Array(n).keys()];
  const forward = pass(idx);
  const backward = pass([...idx].reverse());
  return idx.map((i) => (forward[i] + backward[i]) / 2);
}

// Peso de una serie para "Peso máx." y "Volumen": con peso corporal se suma el lastre o se resta
// la asistencia; si no, el peso externo (o la intensidad en cardio).
function chartWeight(set, exercise, bodyWeight) {
  if (exercise.loadMode !== LoadMode.NONE && bodyWeight != null) {
    const extra = set.weight ?? 0;
    return Math.max(0, exercise.loadMode === LoadMode.SUBTRACT ? bodyWeight - extra : bodyWeight + extra);
  }
  return set.weight ?? set.intensity ?? null;
}

const maxOf = (list) => (list.length ? Math.max(...list) : null);
const maxWeight = (e, bw) => maxOf(e.sets.map((s) => chartWeight(s, e, bw)).filter((v) => v != null));
function volume(e, bw) {
  const parts = e.sets.map((s) => {
    const w = chartWeight(s, e, bw);
    const reps = s.reps ?? s.minutes;
    return w != null && reps != null && reps > 0 ? w * reps : null;
  }).filter((v) => v != null);
  return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
}
function performance(e, bw) {
  if (e.type !== ExerciseType.STRENGTH) return null;
  return maxOf(e.sets.map((s) => {
    const load = effectiveLoad(e, s, bw);
    return s.reps != null && s.reps > 0 && load != null ? load * (1 + s.reps / 30) : null;
  }).filter((v) => v != null));
}
const bestSeconds = (e) => maxOf(e.sets.map((s) => s.seconds).filter((v) => v != null && v > 0));
const metricValue = (m, e, bw) => (m === Metric.VOLUME ? volume(e, bw) : m === Metric.PERFORMANCE ? performance(e, bw) : maxWeight(e, bw));

/** Serie lista para dibujar: { points: [{date, sessionKey, value}], metric, unit, label, isometric, cardio, values, trend, records }. */
function makeSeries(points, metric, unit, label, isometric, cardio) {
  const values = points.map((p) => p.value);
  let best = -Infinity;
  const records = values.map((v, i) => { const r = label !== BODY_WEIGHT_LABEL && i > 0 && v > best; best = Math.max(best, v); return r; });
  return { points, metric, unit, label, isometric, cardio, values, trend: smoothTrend(values), records };
}

/** Un valor por día. Solo cuenta la primera aparición del ejercicio en la sesión; el cardio cae a su intensidad máxima. */
export function series(sessions, name, metric) {
  if (name === BODY_WEIGHT) {
    const byDate = new Map();
    for (const s of sessions) if (s.sensations.bodyWeight != null) byDate.set(s.date, { date: s.date, sessionKey: s.key, value: s.sensations.bodyWeight });
    const points = [...byDate.values()];
    return points.length ? makeSeries(points, Metric.MAX_WEIGHT, ' kg', BODY_WEIGHT_LABEL, false, false) : null;
  }
  const collect = (m) => {
    const byDate = new Map();
    let isometric = false;
    let cardio = false;
    for (const session of sessions) {
      const e = session.exercises.find((x) => x.name === name && !x.warmup);
      if (!e || !e.sets.length) continue;
      const iso = e.type === ExerciseType.ISOMETRIC;
      const value = iso ? bestSeconds(e) : metricValue(m, e, session.effectiveBodyWeight);
      if (value == null || !Number.isFinite(value)) continue;
      isometric ||= iso;
      cardio ||= e.type === ExerciseType.CARDIO;
      const current = byDate.get(session.date);
      if (!current) byDate.set(session.date, { date: session.date, sessionKey: session.key, value });
      else if (m === Metric.VOLUME) byDate.set(session.date, { ...current, value: current.value + value });
      else if (value > current.value) byDate.set(session.date, { date: session.date, sessionKey: session.key, value });
    }
    if (!byDate.size) return null;
    const points = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const unit = isometric ? ' s' : cardio ? '' : ' kg';
    const label = isometric ? 'Segundos (serie más larga)' : m === Metric.PERFORMANCE ? '1RM estimado' : m === Metric.MAX_WEIGHT ? (cardio ? 'Intensidad máx.' : 'Peso máximo') : 'Volumen';
    return makeSeries(points, m, unit, label, isometric, cardio);
  };
  return collect(metric) ?? (metric !== Metric.MAX_WEIGHT ? collect(Metric.MAX_WEIGHT) : null);
}

/** Sesión de referencia de la tendencia: la más cercana a 15 días antes de la última (a igualdad, la anterior). */
export function trendReference(s) {
  const last = s.points.length - 1;
  if (last < 1) return null;
  const target = addDays(s.points[last].date, -TREND_REFERENCE_DAYS);
  let best = null;
  for (let i = 0; i < last; i++) {
    const d = Math.abs(daysBetween(target, s.points[i].date));
    if (best === null || d < best[1]) best = [i, d];
  }
  return best[0];
}

/** "Última: 14 kg · tendencia +0,3 kg en 15 días (desde el 26 oct) · 4 récords (punto grande)". */
export function seriesSummary(s, format, shortDate) {
  const last = s.values.length - 1;
  const parts = [`Última: ${format(s.values[last])}${s.unit}`];
  const base = trendReference(s);
  if (base !== null) {
    const change = s.trend[last] - s.trend[base];
    const sign = change > 0 ? '+' : change < 0 ? '−' : '±';
    const days = daysBetween(s.points[base].date, s.points[last].date);
    parts.push(`tendencia ${sign}${format(Math.abs(change))}${s.unit} en ${days} ${days === 1 ? 'día' : 'días'} (desde el ${shortDate(s.points[base].date)})`);
  }
  const count = s.records.filter(Boolean).length;
  if (count > 0) parts.push(`${count} ${count === 1 ? 'récord' : 'récords'} (punto grande)`);
  return parts.join(' · ');
}

/**
 * Ejercicios del selector: sin [showAll], solo los hechos más de 2 veces en los últimos 3 meses (si
 * no hay ninguno, todos). Etiqueta con el mejor peso o segundos. [{ name, label, unit }].
 */
export function exerciseOptions(sessions, showAll, today, format) {
  const [y, m, d] = today.split('-').map(Number);
  const back = new Date(Date.UTC(y, m - 4, 1));
  const lastDay = new Date(Date.UTC(back.getUTCFullYear(), back.getUTCMonth() + 1, 0)).getUTCDate();
  const cutoff = `${back.getUTCFullYear()}-${String(back.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
  const recent = new Map(); const best = new Map(); const units = new Map(); const all = new Set();
  for (const session of sessions) {
    const namesToday = new Set();
    for (const e of session.exercises.filter((x) => !x.warmup)) {
      all.add(e.name);
      if (session.date >= cutoff) namesToday.add(e.name);
      if (!e.sets.length) continue;
      const value = e.type === ExerciseType.ISOMETRIC ? bestSeconds(e) : maxWeight(e, session.effectiveBodyWeight);
      if (value != null && value > (best.get(e.name) ?? -Infinity)) best.set(e.name, value);
      units.set(e.name, e.type === ExerciseType.ISOMETRIC ? ' s' : e.type === ExerciseType.CARDIO ? '' : ' kg');
    }
    namesToday.forEach((n) => recent.set(n, (recent.get(n) ?? 0) + 1));
  }
  const frequent = [...all].filter((n) => (recent.get(n) ?? 0) > 2);
  const names = showAll || !frequent.length ? [...all] : frequent;
  const options = names.sort(spanishOrder).map((name) => ({ name, label: best.has(name) ? `${name} · ${format(best.get(name))}${units.get(name) ?? ''}` : name, unit: units.get(name) ?? '' }));
  const bodyWeight = sessions.some((s) => s.sensations.bodyWeight != null);
  return [...(bodyWeight ? [{ name: BODY_WEIGHT, label: BODY_WEIGHT_LABEL, unit: ' kg' }] : []), ...options];
}

/** Series por grupo muscular y sus 8 ejercicios más hechos: [{ group, sets, exercises: [{ name, sessions, sets }] }]. */
export function groupTotals(sessions) {
  const totals = new Map();
  const perGroup = new Map();
  for (const s of sessions) {
    for (const e of s.exercises.filter((x) => !x.warmup && x.sets.length)) {
      totals.set(e.group, (totals.get(e.group) ?? 0) + e.sets.length);
      const stats = perGroup.get(e.group) ?? new Map();
      perGroup.set(e.group, stats);
      const [n, k] = stats.get(e.name) ?? [0, 0];
      stats.set(e.name, [n + 1, k + e.sets.length]);
    }
  }
  return [...totals].sort((a, b) => spanishOrder(a[0], b[0])).map(([group, sets]) => ({
    group, sets,
    exercises: [...(perGroup.get(group) ?? [])].map(([name, [n, k]]) => ({ name, sessions: n, sets: k }))
      .sort((a, b) => b.sets - a.sets || b.sessions - a.sessions).slice(0, 8),
  }));
}
