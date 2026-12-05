// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Sesión en curso (borrador):
//   DraftSet      { weight, reps, seconds, minutes, intensity, rir, failure, drop }  (texto tal cual se escribe)
//   DraftExercise { id, name, muscle, section, type, group, loadMode, warmup, sets, notes, finishedAt }
//   DraftSession  { date, week, day, exercises, general, tiredness, bodyWeight, pain, painZone,
//                   painExercise, comment, startedAt, finishedAt }
// Se guarda en el formato de las copias (toWebJson) y se vuelve a abrir (fromWebJson).

import { ExerciseType, LoadMode } from './models.js';
import { str, toNumber } from './text.js';

/** Nombre del único día de una rutina propia guardada desde una sesión (como la web). */
export const CUSTOM_ROUTINE_DAY = 'Día 1 - Sesión guardada';

export const emptySet = (fields = {}) => ({ weight: '', reps: '', seconds: '', minutes: '', intensity: '', rir: '', failure: false, drop: false, ...fields });

export function newDraft(date, fields = {}) {
  return {
    date, week: '', day: '', exercises: [], general: null, tiredness: null, bodyWeight: '', pain: false,
    painZone: '', painExercise: '', comment: '', startedAt: null, finishedAt: null, ...fields,
  };
}

/** Clave de sesión: gym_<usuario>_<fecha>_<semana>_<día>. */
export const draftKey = (d, userKey) => `gym_${userKey}_${d.date}_${d.week}_${d.day}`;

/** Al guardar: las series con datos y sin RIR quedan con RIR 0 (fuerza e isométricos). */
export function withZeroRir(d) {
  return {
    ...d,
    exercises: d.exercises.map((e) => (e.type === ExerciseType.CARDIO ? e : {
      ...e,
      sets: e.sets.map((s) => ([s.weight, s.reps, s.seconds].some((v) => v.trim() !== '') && s.rir.trim() === '' ? { ...s, rir: '0' } : s)),
    })),
  };
}

// Como parseFloat / parseInt de la web: vacío o inválido → null
const decimal = (t) => toNumber(str(t).trim().replace(',', '.'));
const integer = (t) => { const n = decimal(t); return n === null ? null : Math.trunc(n); };

/** La sesión en el formato de las copias: series con números o null, sensaciones como texto. */
export function toWebJson(d, userKey, userName) {
  const exercises = d.exercises.map((e) => {
    const sets = e.sets.map((s, i) => {
      const json = { serie: i + 1 };
      if (e.type === ExerciseType.CARDIO) Object.assign(json, { intensidad: decimal(s.intensity), tiempo: decimal(s.minutes) });
      else if (e.type === ExerciseType.ISOMETRIC) Object.assign(json, { peso: decimal(s.weight), segundos: decimal(s.seconds), rir: integer(s.rir) });
      else Object.assign(json, { peso: decimal(s.weight), reps: integer(s.reps), rir: integer(s.rir), fallo: s.failure }, s.drop ? { drop: true } : {});
      return json;
    });
    const json = { nombre: e.name, musculo: e.muscle || 'N/A', seccion: e.section || 'N/A', calentamiento: e.warmup, sets, notes: e.notes };
    if (e.finishedAt != null) json.fin = e.finishedAt;
    if (e.type === ExerciseType.ISOMETRIC) json.tipo = 'isometrico';
    return json;
  });
  const json = {
    key: draftKey(d, userKey), date: d.date, week: d.week, day: d.day, exercises,
    sensations: {
      general: d.general != null ? String(d.general) : '', tiredness: d.tiredness != null ? String(d.tiredness) : '',
      weight: d.bodyWeight.trim().replace(',', '.'), pain: d.pain ? 'si' : 'no',
      painZone: d.pain ? d.painZone.trim() : '', painExercise: d.pain ? d.painExercise : '', comment: d.comment.trim(),
    },
    user: userName,
  };
  if (d.startedAt != null) json.inicio = d.startedAt;
  if (d.finishedAt != null) json.final = d.finishedAt;
  return json;
}

// Número guardado → texto para editar, con coma decimal ("62,5")
function text(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v).replace('.', ',');
  return String(v).replace('.', ',');
}

/** Vuelve a abrir un borrador guardado (mismo formato que toWebJson). */
export function fromWebJson(json, catalog) {
  if (!json || !/^\d{4}-\d{2}-\d{2}$/.test(str(json.date))) return null;
  let id = 1;
  const exercises = (Array.isArray(json.exercises) ? json.exercises : []).filter((e) => e && str(e.nombre)).map((e) => {
    const name = str(e.nombre);
    const musculo = str(e.musculo);
    return {
      id: id++, name, muscle: musculo, section: str(e.seccion),
      type: catalog.typeOf(name, str(e.tipo), musculo), group: catalog.groupOf(name, musculo),
      loadMode: catalog.loadModeOf(name, str(e.cargaCorporal)), warmup: e.calentamiento === true || e.calentamiento === 'true',
      sets: (Array.isArray(e.sets) ? e.sets : []).filter((s) => s && typeof s === 'object').map((s) => emptySet({
        weight: text(s.peso), reps: text(s.reps), seconds: text(s.segundos), minutes: text(s.tiempo),
        intensity: text(s.intensidad), rir: text(s.rir), failure: s.fallo === true || s.fallo === 'true', drop: s.drop === true || s.drop === 'true',
      })),
      notes: str(e.notes), finishedAt: toNumber(e.fin) > 0 ? toNumber(e.fin) : null,
    };
  });
  const s = json.sensations && typeof json.sensations === 'object' ? json.sensations : {};
  const int = (v) => (/^-?\d+$/.test(str(v)) ? Number(v) : null);
  return newDraft(json.date, {
    week: str(json.week), day: str(json.day), exercises,
    general: int(s.general), tiredness: int(s.tiredness), bodyWeight: str(s.weight), pain: str(s.pain) === 'si',
    painZone: str(s.painZone), painExercise: str(s.painExercise), comment: str(s.comment),
    startedAt: toNumber(json.inicio) > 0 ? toNumber(json.inicio) : null, finishedAt: toNumber(json.final) > 0 ? toNumber(json.final) : null,
  });
}

// ---------- Ejercicios nuevos ----------

const fmt = (v) => (v == null ? '' : Number.isInteger(v) ? String(v) : String(v).replace('.', ','));

// Primera serie rellenada con la última de la vez anterior
function firstSet(name, type, history) {
  let last = null;
  for (let i = history.length - 1; i >= 0 && !last; i--) {
    const e = history[i].exercises.find((x) => x.name === name && !x.warmup && x.sets.length);
    if (e) last = e.sets.at(-1);
  }
  if (type === ExerciseType.CARDIO) return emptySet({ intensity: fmt(last?.intensity), minutes: fmt(last?.minutes) });
  if (type === ExerciseType.ISOMETRIC) return emptySet({ weight: fmt(last?.weight), seconds: fmt(last?.seconds) });
  return emptySet({ weight: fmt(last?.weight), reps: fmt(last?.reps) });
}

/** Ejercicio nuevo con una serie rellenada como la última vez. */
export function newExercise(id, name, catalog, history, warmup = false) {
  const template = catalog.template(name);
  if (!template) {
    // Personalizado ya usado: se queda con su músculo, tipo y carga de la última vez
    for (let i = history.length - 1; i >= 0; i--) {
      const previous = history[i].exercises.find((x) => x.name === name);
      if (previous) {
        return { id, name, muscle: previous.muscle, section: 'N/A', type: previous.type, group: previous.group, loadMode: previous.loadMode, warmup, sets: [firstSet(name, previous.type, history)], notes: '', finishedAt: null };
      }
    }
  }
  const muscle = template?.muscle ?? '';
  const type = catalog.typeOf(name, '', muscle);
  return {
    id, name, muscle, section: template?.section ?? '', type, group: catalog.groupOf(name, muscle),
    loadMode: catalog.loadModeOf(name, ''), warmup, sets: [firstSet(name, type, history)], notes: '', finishedAt: null,
  };
}

/** Ejercicio personalizado: músculo "Personalizado" o "Cardio" (si está clasificado, como uno del catálogo). */
export function customExercise(id, rawName, { cardio = false, isometric = false, warmup = false }, catalog, history) {
  const name = rawName.trim();
  if (catalog.template(name)) return newExercise(id, name, catalog, history, warmup);
  const muscle = cardio ? 'Cardio' : 'Personalizado';
  const type = cardio ? ExerciseType.CARDIO : isometric ? ExerciseType.ISOMETRIC : ExerciseType.STRENGTH;
  return { id, name, muscle, section: 'N/A', type, group: catalog.groupOf(name, muscle), loadMode: LoadMode.NONE, warmup, sets: [firstSet(name, type, history)], notes: '', finishedAt: null };
}

// ---------- Historial ----------

// Copia para las revisiones: sin sus propias revisiones y sin las muestras de pulso
function revision(session) {
  const copy = structuredClone(session);
  delete copy.revisions;
  if (copy.heartRate && typeof copy.heartRate === 'object') delete copy.heartRate.samples;
  return copy;
}

/** Inserta la sesión: una por fecha; si ya había, la anterior pasa a "revisions" (máximo 10). */
export function upsertHistory(history, session, savedAt) {
  const result = [];
  const revisions = [];
  let inserted = false;
  for (const existing of history) {
    if (!existing || typeof existing !== 'object') continue;
    const sameDay = str(existing.key) === session.key || str(existing.date) === session.date;
    if (!sameDay) { result.push(existing); continue; }
    if (Array.isArray(existing.revisions)) revisions.push(...existing.revisions);
    revisions.push({ savedAt, data: revision(existing) });
    if (!inserted) { result.push(session); inserted = true; }
  }
  if (!inserted) result.push(session);
  session.revisions = revisions.slice(-10);
  return result;
}

/**
 * Edita una sesión ya guardada: se quedan su clave, fecha, rutina, pulsaciones y demás campos, y se
 * sustituyen ejercicios y sensaciones; la anterior pasa a revisiones. null si no está.
 */
export function overwriteHistory(history, key, edited, savedAt) {
  const index = history.findIndex((s) => str(s?.key) === key);
  if (index < 0) return null;
  const old = history[index];
  const merged = structuredClone(old);
  for (const field of ['exercises', 'sensations']) if (field in edited) merged[field] = edited[field];
  merged.revisions = [...(Array.isArray(old.revisions) ? structuredClone(old.revisions) : []), { savedAt, data: revision(old) }].slice(-10);
  return [history.map((s, i) => (i === index ? merged : s)), merged];
}

