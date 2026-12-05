// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Recuperación: carga y frescura por zona muscular (17 zonas en 7 grupos).
// Unidad de carga: "serie efectiva" = una serie de trabajo ponderada por el esfuerzo (RIR). No se
// usan kilos: las series duras por grupo muscular sí son comparables entre ejercicios.

import { ExerciseType } from './models.js';
import { addDays, daysBetween, plainText, today as todayOf } from './text.js';

/** Zonas: [clave, nombre, grupo, vida media de la fatiga en horas]. */
export const ZONES = [
  ['DELT_ANT', 'Deltoides anterior', 'Hombros', 24], ['DELT_LAT', 'Deltoides lateral', 'Hombros', 24],
  ['DELT_POST', 'Deltoides posterior', 'Hombros', 24], ['BICEPS', 'Bíceps', 'Brazos', 20],
  ['TRICEPS', 'Tríceps', 'Brazos', 20], ['FOREARMS', 'Antebrazos', 'Antebrazos', 16],
  ['CHEST', 'Pecho', 'Pecho', 30], ['LATS', 'Dorsales', 'Espalda', 30],
  ['UPPER_BACK', 'Espalda alta / trapecio', 'Espalda', 28], ['LOWER_BACK', 'Lumbar', 'Espalda', 30],
  ['ABS', 'Abdominales', 'Core', 16], ['OBLIQUES', 'Oblicuos', 'Core', 16],
  ['QUADS', 'Cuádriceps', 'Piernas', 36], ['HAMSTRINGS', 'Isquiotibiales', 'Piernas', 36],
  ['GLUTES', 'Glúteos', 'Piernas', 36], ['ADDUCTORS', 'Aductores', 'Piernas', 30], ['CALVES', 'Gemelos', 'Piernas', 24],
].map(([key, label, group, halfLifeH]) => ({ key, label, group, halfLifeH }));
export const zone = (key) => ZONES.find((z) => z.key === key) ?? null;
export const zonesInGroup = (group) => ZONES.filter((z) => z.group === group);

/** Los 7 grupos, en el orden de la lista. */
export const GROUPS = ['Piernas', 'Espalda', 'Pecho', 'Hombros', 'Brazos', 'Antebrazos', 'Core'];
export const Fresh = Object.freeze({ FRESH: 'FRESH', TIRED: 'TIRED', EXHAUSTED: 'EXHAUSTED', CALIBRATING: 'CALIBRATING' });
export const Status = Object.freeze({ DETRAINING: 'DETRAINING', MAINTAINING: 'MAINTAINING', PRODUCTIVE: 'PRODUCTIVE', PEAKING: 'PEAKING', OVERREACHING: 'OVERREACHING', CALIBRATING: 'CALIBRATING' });

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const SESSION_IMPACT = 1 / 0.7;
const ISOMETRIC_FACTOR = 0.5;
const DROP_FACTOR = 0.5;
export const FRESH = 75;
export const TIRED = 35;
export const CALIBRATION_DAYS = 3;
const BASELINE_SESSIONS = 8;
const STALE_DAYS = 42;
const ACUTE_DAYS = 7;
const CHRONIC_DAYS = 42;
export const MIN_DAYS_GLOBAL = 10;
export const MIN_DAYS_GROUP = 6;
/** Peso de una zona secundaria: cada serie cuenta la mitad. */
export const SECONDARY = 0.5;

// ---------- A qué zonas va cada ejercicio ----------

const zoneCache = new Map();

/**
 * Zonas de un ejercicio: la principal (1) por el músculo del catálogo y el nombre, y las secundarias
 * (0,5). Por reglas, así valen también para ejercicios propios. Cardio y "Otros" no cargan ninguna.
 * Devuelve [[clave, peso]] en orden.
 */
export function zonesOf(name, group, muscle = '') {
  const id = `${group}|${muscle}|${name}`;
  if (!zoneCache.has(id)) zoneCache.set(id, computeZones(plainText(name), group, plainText(muscle)));
  return zoneCache.get(id);
}
export const exerciseZones = (e) => zonesOf(e.name, e.group, e.muscle ?? '');

function computeZones(n, group, m) {
  const has = (...words) => words.some((w) => n.includes(w) || m.includes(w));
  const zones = (primary, ...secondary) => [[primary, 1], ...[...new Set(secondary.filter((z) => z !== primary))].map((z) => [z, SECONDARY])];
  switch (group) {
    case 'Pecho':
      return has('press', 'flexion', 'fondos') ? zones('CHEST', 'TRICEPS', 'DELT_ANT') : zones('CHEST');
    case 'Hombros':
      if (has('posterior', 'pajaro', 'reverse fly', 'face pull')) return zones('DELT_POST', 'UPPER_BACK');
      if (has('remo al menton', 'upright')) return zones('DELT_LAT', 'UPPER_BACK');
      if (has('lateral')) return zones('DELT_LAT');
      if (has('press', 'arnold')) return zones('DELT_ANT', 'DELT_LAT', 'TRICEPS');
      if (has('frontal', 'rotacion interna')) return zones('DELT_ANT');
      if (has('rotacion externa', 'manguito')) return zones('DELT_POST');
      return zones('DELT_ANT');
    case 'Brazos':
      if (has('fondos', 'dips')) return zones('TRICEPS', 'CHEST', 'DELT_ANT');
      if (has('tricep', 'frances', 'skullcrusher', 'patada', 'katana')) return zones('TRICEPS');
      if (has('martillo')) return zones('BICEPS', 'FOREARMS');
      return zones('BICEPS');
    case 'Antebrazos':
      if (has('farmer', 'granjero')) return zones('FOREARMS', 'UPPER_BACK', 'ABS');
      if (has('colgar')) return zones('FOREARMS', 'LATS');
      if (has('curl inverso')) return zones('FOREARMS', 'BICEPS');
      return zones('FOREARMS');
    case 'Espalda':
      if (has('peso muerto')) return zones('LOWER_BACK', 'HAMSTRINGS', 'GLUTES', 'FOREARMS', 'UPPER_BACK');
      if (has('encogimiento', 'trapecio')) return zones('UPPER_BACK', 'FOREARMS');
      if (has('remo alto', 'polea alta ancho', 'espalda media')) return zones('UPPER_BACK', 'DELT_POST', 'BICEPS');
      if (has('lumbar')) return zones('LOWER_BACK');
      if (has('pullover')) return zones('LATS');
      if (has('dominada')) return zones('LATS', 'BICEPS', 'UPPER_BACK', 'FOREARMS');
      if (has('jalon')) return zones('LATS', 'BICEPS', 'UPPER_BACK');
      if (has('remo con barra', 't-bar', 'remo inclinado')) return zones('LATS', 'UPPER_BACK', 'BICEPS', 'FOREARMS');
      if (has('remo')) return zones('LATS', 'UPPER_BACK', 'BICEPS');
      return zones('LATS');
    case 'Core':
      if (has('extension lumbar', 'bird-dog', 'bird dog', 'estabilizador')) return zones('LOWER_BACK', 'ABS');
      if (has('oblicuo', 'pallof', 'rotacion', 'russian', 'plancha lateral')) return zones('OBLIQUES', 'ABS');
      if (has('colgado')) return zones('ABS', 'FOREARMS');
      return zones('ABS');
    case 'Piernas':
      if (has('talon', 'gemelo', 'soleo')) return zones('CALVES');
      if (has('aduct', 'aduccion', 'copenhague')) return zones('ADDUCTORS');
      if (has('abduccion', 'abductor', 'gluteo medio')) return zones('GLUTES');
      if (has('peso muerto', 'buenos dias')) return zones('HAMSTRINGS', 'GLUTES', 'LOWER_BACK', 'FOREARMS');
      if (has('curl femoral', 'isquio', 'femoral') && !has('prensa')) return zones('HAMSTRINGS');
      if (has('hip thrust', 'puente de gluteo', 'extension de cadera', 'empuje de cadera')) return zones('GLUTES', 'HAMSTRINGS');
      if (has('pies juntos arriba')) return zones('GLUTES', 'HAMSTRINGS', 'QUADS');
      if (has('sumo')) return zones('QUADS', 'GLUTES', 'ADDUCTORS');
      if (has('zancada', 'bulgara', 'step-up', 'step up')) return zones('QUADS', 'GLUTES');
      if (has('sentadilla') && !has('isometrica', 'pared', 'spanish', 'espanola')) return zones('QUADS', 'GLUTES', 'ABS');
      if (has('prensa', 'hack')) return zones('QUADS', 'GLUTES');
      return zones('QUADS');
    default:
      return [];
  }
}

// ---------- Carga ----------

/** Peso del esfuerzo según las repeticiones en reserva (sin RIR apuntado: esfuerzo moderado-alto). */
export function effortFactor(set) {
  if (set.failure) return 1;
  const rir = set.rir;
  if (rir == null) return 0.85;
  return rir <= 0 ? 1 : rir <= 1 ? 0.95 : rir <= 2 ? 0.9 : rir <= 3 ? 0.8 : rir <= 4 ? 0.7 : 0.55;
}

export function setLoad(set, type) {
  if (type === ExerciseType.CARDIO) return 0;
  // Un isométrico fatiga menos que una serie dinámica dura; las bajadas de un dropset, también
  if (type === ExerciseType.ISOMETRIC) return (set.seconds ?? 0) > 0 ? effortFactor(set) * ISOMETRIC_FACTOR : 0;
  return (set.reps ?? 0) > 0 || (set.weight ?? 0) > 0 ? effortFactor(set) * (set.drop ? DROP_FACTOR : 1) : 0;
}

// Hora aproximada de la sesión: el final de las pulsaciones si las hay; si no, las 19:00
function sessionTime(session) {
  const end = session.heartRate?.end;
  if (end != null && end > 0) return end * 1000;
  const [y, m, d] = session.date.split('-').map(Number);
  return new Date(y, m - 1, d, 19, 0).getTime();
}

function sessionLoads(sessions) {
  return sessions.map((session) => {
    const groups = new Map(); // por zona
    let total = 0;
    for (const e of session.exercises) {
      if (e.warmup) continue;
      const zones = exerciseZones(e);
      if (!zones.length) continue;
      const load = e.sets.reduce((a, s) => a + setLoad(s, e.type), 0);
      if (load <= 0) continue;
      total += load;
      // Zona principal entera y secundarias a la mitad; la carga total sigue siendo la de las series reales
      for (const [z, w] of zones) groups.set(z, (groups.get(z) ?? 0) + load * w);
    }
    return { date: session.date, time: sessionTime(session), groups, total };
  }).filter((x) => x.total > 0).sort((a, b) => a.time - b.time);
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Frescura por zona: { [clave]: { group, days, lastDate, status, pct, readyInHours } } (pct 1–100;
 * null calibrando). [now] en milisegundos.
 */
export function freshness(sessions, now = Date.now()) {
  const loads = sessionLoads(sessions).filter((x) => x.time <= now);
  const result = {};
  for (const z of ZONES) {
    const group = z.key;
    const entries = loads.filter((x) => (x.groups.get(group) ?? 0) > 0);
    const days = new Set(entries.map((x) => x.date)).size;
    const last = entries.at(-1);
    if (!last || days < CALIBRATION_DAYS || now - last.time > STALE_DAYS * DAY_MS) {
      result[group] = { group, days, lastDate: last?.date ?? null, status: Fresh.CALIBRATING, pct: null, readyInHours: null };
      continue;
    }
    // Sesión normal de la zona: mediana de las últimas (varias sesiones el mismo día suman)
    const perDay = new Map();
    for (const x of entries) perDay.set(x.date, (perDay.get(x.date) ?? 0) + x.groups.get(group));
    const baseline = median([...perDay.values()].slice(-BASELINE_SESSIONS));
    const halfLife = z.halfLifeH * HOUR_MS;
    const fatigue = entries.filter((x) => now - x.time < 14 * DAY_MS)
      .reduce((a, x) => a + x.groups.get(group) * 0.5 ** ((now - x.time) / halfLife), 0);
    const capacity = SESSION_IMPACT * baseline;
    const pct = Math.min(100, Math.max(1, Math.round(100 * (1 - fatigue / capacity))));
    // Toda la fatiga decae con la misma vida media: el tiempo hasta el 75 % tiene solución exacta
    const target = (1 - FRESH / 100) * capacity;
    const readyInHours = fatigue > target ? z.halfLifeH * (Math.log(fatigue / target) / Math.log(2)) : 0;
    const status = pct >= FRESH ? Fresh.FRESH : pct >= TIRED ? Fresh.TIRED : Fresh.EXHAUSTED;
    result[group] = { group, days, lastDate: last.date, status, pct, readyInHours };
  }
  return result;
}

export function workloadStatus(ratio) {
  return ratio < 0.6 ? Status.DETRAINING : ratio < 0.85 ? Status.MAINTAINING : ratio <= 1.25 ? Status.PRODUCTIVE : ratio <= 1.5 ? Status.PEAKING : Status.OVERREACHING;
}

/**
 * Carga de los últimos 7 días frente a la media semanal de 6 semanas, global y por zona, y la
 * serie diaria de las 6 semanas: { global, groups: {clave: …}, series: [{date, acute, chronic}] }.
 */
export function workload(sessions, now = Date.now()) {
  const loads = sessionLoads(sessions);
  const today = todayOf(new Date(now));
  const byDay = new Map(); // fecha → [total, Map(zona → carga)]
  for (const x of loads) {
    const day = byDay.get(x.date) ?? [0, new Map()];
    for (const [g, v] of x.groups) day[1].set(g, (day[1].get(g) ?? 0) + v);
    byDay.set(x.date, [day[0] + x.total, day[1]]);
  }
  const days = [...byDay].map(([date, day]) => [daysBetween(date, today), day]);
  const sumWindow = (endOffset, length, pick) => {
    let sum = 0;
    let count = 0;
    for (const [o, day] of days) {
      if (o >= endOffset && o < endOffset + length) {
        const value = pick(day);
        if (value > 0) { sum += value; count++; }
      }
    }
    return [sum, count];
  };
  const summarize = (pick, minDays) => {
    const acute = sumWindow(0, ACUTE_DAYS, pick)[0];
    const [chronicSum, count] = sumWindow(0, CHRONIC_DAYS, pick);
    const chronic = chronicSum / (CHRONIC_DAYS / 7);
    if (count < minDays || chronic <= 0) return { status: Status.CALIBRATING, acute, chronic, ratio: null, days: count, minDays };
    const ratio = acute / chronic;
    return { status: workloadStatus(ratio), acute, chronic, ratio, days: count, minDays };
  };
  const total = (day) => day[0];
  const global = summarize(total, MIN_DAYS_GLOBAL);
  const groups = Object.fromEntries(ZONES.map((z) => [z.key, summarize((day) => day[1].get(z.key) ?? 0, MIN_DAYS_GROUP)]));
  const series = [];
  for (let o = CHRONIC_DAYS - 1; o >= 0; o--) {
    series.push({ date: addDays(today, -o), acute: sumWindow(o, ACUTE_DAYS, total)[0], chronic: sumWindow(o, CHRONIC_DAYS, total)[0] / (CHRONIC_DAYS / 7) });
  }
  return { global, groups, series };
}

/** Un grupo a partir de sus zonas: la zona con datos más cansada (si ninguna, calibrando con la que más días tenga). */
export function groupFreshness(fresh, group) {
  const zones = zonesInGroup(group).map((z) => fresh[z.key]).filter(Boolean);
  const lastDate = zones.map((x) => x.lastDate).filter(Boolean).sort().at(-1) ?? null;
  const known = zones.filter((x) => x.pct != null);
  if (known.length) {
    const worst = known.reduce((a, b) => (b.pct < a.pct ? b : a));
    return { ...worst, group, lastDate };
  }
  const most = zones.reduce((a, b) => (a === null || b.days > a.days ? b : a), null);
  return { group, days: most?.days ?? 0, lastDate, status: Fresh.CALIBRATING, pct: null, readyInHours: null };
}
