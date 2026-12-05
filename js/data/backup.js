// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Lee la copia completa ("gym-tracker-backup"), en el formato actual o en el antiguo de la web.
// Los datos vienen de varias versiones, así que se toleran números como texto ("9"), comas
// decimales ("78,5") y nombres de campo antiguos (name/ejercicio, series, tiempo…).

import { EMPTY_CATALOG } from './catalog.js';
import * as DataFormat from './dataformat.js';
import { ExerciseType } from './models.js';
import { isoDate, str, toNumber } from './text.js';

export class InvalidBackupError extends Error {}

const isTrue = (v) => v === true || v === 'true';
const firstText = (json, keys) => keys.map((k) => str(json[k])).find((t) => t.trim() !== '') ?? null;

function parseSet(json, type) {
  const reps = toNumber(json.reps);
  const time = toNumber(json.tiempo);
  return {
    weight: toNumber(json.peso),
    // Registros antiguos de isométricos guardaban los segundos en tiempo o reps
    reps: type === ExerciseType.STRENGTH ? reps : null,
    seconds: type === ExerciseType.ISOMETRIC ? (toNumber(json.segundos) ?? time ?? reps) : null,
    minutes: type === ExerciseType.CARDIO ? (time ?? reps) : null,
    intensity: toNumber(json.intensidad),
    rir: toNumber(json.rir),
    failure: isTrue(json.fallo),
    drop: type === ExerciseType.STRENGTH && isTrue(json.drop),
  };
}

function parseExercise(json, catalog) {
  const rawName = firstText(json, ['nombre', 'name', 'exercise', 'ejercicio']);
  if (rawName === null) return null;
  const name = rawName.trim();
  const setsJson = Array.isArray(json.sets) ? json.sets : Array.isArray(json.series) ? json.series : [];
  const tipo = str(json.tipo).toLowerCase();
  const muscle = str(json.musculo) || str(json.seccion);
  const rawSets = setsJson.filter((s) => s && typeof s === 'object');
  // El catálogo manda; sin plantilla (personalizados), se deduce de los campos guardados
  const known = catalog.template(name) !== null;
  const byCatalog = catalog.typeOf(name, tipo, str(json.musculo));
  let type = byCatalog;
  if (byCatalog === ExerciseType.STRENGTH && !known) {
    // Con valor, no basta con que exista la clave: los personalizados guardan "intensidad": null
    if (rawSets.some((s) => toNumber(s.segundos) !== null)) type = ExerciseType.ISOMETRIC;
    // Cardio como en la web: todas las series con tiempo y sin repeticiones
    else if (tipo === 'cardio' || (rawSets.length > 0 && rawSets.every((s) => toNumber(s.tiempo) !== null && toNumber(s.reps) === null))) type = ExerciseType.CARDIO;
  }
  const fin = toNumber(json.fin);
  return {
    name,
    muscle,
    warmup: isTrue(json.calentamiento),
    type,
    sets: rawSets.map((s) => parseSet(s, type)),
    notes: str(json.notes).trim(),
    group: catalog.groupOf(name, str(json.musculo)),
    loadMode: catalog.loadModeOf(name, str(json.cargaCorporal)),
    finishedAt: fin && fin > 0 ? Math.trunc(fin) : null,
  };
}

function parseSensations(json) {
  const general = json ? toNumber(json.general) : null;
  const tiredness = json ? toNumber(json.tiredness) : null;
  const weight = json ? toNumber(json.weight) : null;
  return {
    general: general === null ? null : Math.trunc(general),
    tiredness: tiredness === null ? null : Math.trunc(tiredness),
    bodyWeight: weight !== null && weight > 0 ? weight : null,
    pain: str(json?.pain) === 'si',
    painZone: str(json?.painZone),
    comment: str(json?.comment).trim(),
  };
}

function parseHeartRate(json) {
  const avg = toNumber(json.avg);
  if (avg === null) return null;
  const samples = (Array.isArray(json.samples) ? json.samples : [])
    .filter((p) => Array.isArray(p) && toNumber(p[1]) > 0)
    .map((p) => [Math.trunc(toNumber(p[0]) ?? 0), Math.trunc(toNumber(p[1]))]);
  const bpms = samples.map((p) => p[1]);
  const min = toNumber(json.min);
  const max = toNumber(json.max);
  const end = toNumber(json.end);
  return {
    avg: Math.trunc(avg),
    sd: toNumber(json.sd),
    min: min !== null ? Math.trunc(min) : bpms.length ? Math.min(...bpms) : null,
    max: max !== null ? Math.trunc(max) : bpms.length ? Math.max(...bpms) : null,
    samples,
    end: end !== null ? Math.trunc(end) : null,
  };
}

export function parseSession(json, catalog) {
  const date = isoDate(json.date);
  if (!date) return null;
  const list = Array.isArray(json.exercises) ? json.exercises : Array.isArray(json.ejercicios) ? json.ejercicios : [];
  return {
    key: str(json.key) || `${date}_${str(json.week)}_${str(json.day)}`,
    date,
    week: str(json.week),
    day: str(json.day),
    exercises: list.filter((e) => e && typeof e === 'object').map((e) => parseExercise(e, catalog)).filter(Boolean),
    sensations: parseSensations(json.sensations && typeof json.sensations === 'object' ? json.sensations : null),
    heartRate: json.heartRate && typeof json.heartRate === 'object' ? parseHeartRate(json.heartRate) : null,
    effectiveBodyWeight: null,
  };
}

// Peso de cada sesión: el suyo o el último apuntado antes (getNearestBodyWeight de la web)
function withBodyWeights(sorted) {
  let last = null;
  return sorted.map((s) => {
    if (s.sensations.bodyWeight !== null) last = s.sensations.bodyWeight;
    return { ...s, effectiveBodyWeight: s.sensations.bodyWeight ?? last };
  });
}

/**
 * Copia → { createdAt, users: [{ key, name, sessions }] } con las sesiones de cada usuario
 * ordenadas por fecha. [root]: texto o la copia ya leída (no la cambia).
 */
export function parseBackup(root, catalog = EMPTY_CATALOG) {
  if (typeof root === 'string') {
    try {
      root = JSON.parse(root);
    } catch {
      throw new InvalidBackupError('El archivo no es un JSON válido.');
    }
  }
  if (!root || root.format !== DataFormat.FORMAT) throw new InvalidBackupError('No es una copia completa de Gym Tracker.');
  const data = root.data;
  if (!data || typeof data !== 'object') throw new InvalidBackupError('La copia no tiene datos.');
  const users = [];
  for (const entry of DataFormat.array(data, 'gym_user_list')) {
    const key = str(entry?.key);
    if (!key) continue;
    const name = str(entry.name) || key.replaceAll('_', ' ');
    const sessions = DataFormat.array(data, `gym_history_v1_${key}`)
      .filter((s) => s && typeof s === 'object')
      .map((s) => parseSession(s, catalog))
      .filter(Boolean)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    users.push({ key, name, sessions: withBodyWeights(sessions) });
  }
  return { createdAt: str(root.createdAt) || null, users };
}
