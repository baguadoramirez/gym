// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Datos de la web: la copia completa guardada en el navegador
// (IndexedDB). Se lee una vez y se queda en memoria; todos los cambios pasan por mutate().
// Nada sale del navegador: importar y exportar son archivos que eliges tú.

import { createStore } from '../ui/dom.js';
import { parseBackup, InvalidBackupError } from './backup.js';
import { Catalog, templatesFrom } from './catalog.js';
import * as DataFormat from './dataformat.js';
import { CUSTOM_ROUTINE_DAY, emptySet, fromWebJson, newDraft, overwriteHistory, toWebJson, upsertHistory, withZeroRir } from './draft.js';
import { plainText, today } from './text.js';
import { evaluate as evaluateAchievements, unlock as unlockAchievements } from './achievements.js';
import { measuresOf, storageKey as measuresKey, withMeasure } from './measures.js';

const DB_NAME = 'gymtracker';
const DB_STORE = 'kv';
const ROOT_KEY = 'backup';
export const CUSTOM_EXERCISES_PREFIX = 'gym_custom_exercises_v1_';

/** Estado para las pantallas: { loaded, data: { createdAt, users }, userKey, catalog }. */
export const appState = createStore({ loaded: false, data: null, userKey: null, catalog: new Catalog() });

let root = null; // la copia en memoria (formato actual)
let baseCatalog = new Catalog();

// ---------- IndexedDB ----------

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGet(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(DB_STORE).objectStore(DB_STORE).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function dbDelete(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function dbPut(key, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- Catálogo con los personalizados ----------

function catalogFor(data) {
  const more = new Map();
  for (const key of Object.keys(data ?? {})) {
    if (!key.startsWith(CUSTOM_EXERCISES_PREFIX)) continue;
    for (const [name, t] of templatesFrom(DataFormat.obj(data, key) ?? {})) more.set(name, t);
  }
  return baseCatalog.plus(more);
}

function publish() {
  const data = root?.data ?? null;
  const catalog = catalogFor(data);
  const parsed = root ? parseBackup(root, catalog) : null;
  const saved = localStorage.getItem('user');
  const users = parsed?.users ?? [];
  const userKey = users.some((u) => u.key === saved) ? saved : users[0]?.key ?? null;
  appState.set({ loaded: true, data: parsed, userKey, catalog });
}

/** Lee el catálogo y los datos guardados en este navegador. */
export async function load() {
  baseCatalog = Catalog.parse(await (await fetch('assets/catalog.json')).json());
  try {
    root = await dbGet(ROOT_KEY);
  } catch {
    root = null;
  }
  if (root && DataFormat.version(root) < DataFormat.VERSION) {
    DataFormat.upgrade(root.data ?? {});
    root.version = DataFormat.VERSION;
  }
  publish();
}

export const catalog = () => appState.get().catalog;
export const routines = () => baseCatalog.routines;

export function selectUser(key) {
  localStorage.setItem('user', key ?? '');
  appState.set({ ...appState.get(), userKey: key });
}

/** El usuario elegido ({ key, name, sessions }) o null. */
export function currentUser(state = appState.get()) {
  return state.data?.users.find((u) => u.key === state.userKey) ?? null;
}

/** Importa una copia (texto de un archivo). Sustituye los datos de este navegador. Devuelve null o el error. */
export async function importBackup(text) {
  let parsedRoot;
  try {
    parsedRoot = JSON.parse(text);
  } catch {
    return 'El archivo no es un JSON válido.';
  }
  try {
    parseBackup(parsedRoot, baseCatalog);
  } catch (e) {
    return e instanceof InvalidBackupError ? e.message : 'No se pudo leer la copia.';
  }
  DataFormat.upgrade(parsedRoot.data);
  parsedRoot.version = DataFormat.VERSION;
  await dbPut(ROOT_KEY, parsedRoot);
  root = parsedRoot;
  publish();
  return null;
}

/**
 * Cambia los datos con [change] (recibe el objeto data; devuelve null o un error) y los guarda.
 * Sin datos todavía, se crean.
 */
export async function mutate(change) {
  const next = root ? structuredClone(root) : DataFormat.empty();
  next.data ??= {};
  const error = change(next.data);
  if (error) return error;
  next.createdAt = new Date().toISOString();
  await dbPut(ROOT_KEY, next);
  root = next;
  publish();
  return null;
}

/** Texto de una copia completa para descargar (formato actual). */
export function backupText() {
  const data = root?.data ?? {};
  return JSON.stringify({ format: DataFormat.FORMAT, version: DataFormat.VERSION, appVersion: 'GymTracker web', createdAt: new Date().toISOString(), data });
}

export const hasData = () => !!root;

/** Los datos tal cual (solo para leer). */
export const rawData = () => root?.data ?? {};

// ---------- Usuarios ----------

const normalizeUserName = (name) => name.trim().replace(/\s+/g, '_');

/** Crea un usuario y lo elige. Devuelve null o el error. */
export async function createUser(name) {
  const key = normalizeUserName(name);
  if (!key) return 'Escribe un nombre.';
  const error = await mutate((data) => {
    const list = DataFormat.array(data, 'gym_user_list');
    if (list.some((u) => u?.key === key)) return 'Ya existe un usuario con ese nombre.';
    data.gym_user_list = [...list, { name: name.trim(), key }];
    data[`gym_history_v1_${key}`] = [];
    return null;
  });
  if (!error) selectUser(key);
  return error;
}

// ---------- Sesión en curso (borrador) ----------

export async function loadDraft(userKey) {
  const json = await dbGet(`draft_${userKey}`).catch(() => null);
  return json ? fromWebJson(json, catalog()) : null;
}

export const saveDraft = (userKey, userName, draft) => dbPut(`draft_${userKey}`, toWebJson(draft, userKey, userName));
export const discardDraft = (userKey) => dbDelete(`draft_${userKey}`);

/**
 * Guarda la sesión en el historial (una por fecha; la anterior pasa a revisiones) y borra el
 * borrador. Devuelve null o el error.
 */
export async function saveSession(userKey, userName, draft) {
  const error = await mutate((data) => {
    const key = `gym_history_v1_${userKey}`;
    const history = DataFormat.array(data, key);
    const session = toWebJson(withZeroRir(draft), userKey, userName);
    // Si se vuelve a guardar una sesión importada con pulsaciones, se conservan
    const previous = history.find((s) => s?.key === session.key);
    if (previous?.heartRate) session.heartRate = previous.heartRate;
    data[key] = upsertHistory(history, session, new Date().toISOString());
    registerAchievements(data, userKey);
    return null;
  });
  if (!error) await discardDraft(userKey);
  return error;
}

// ---------- Logros ----------

/** Logros que acaba de desbloquear la última sesión guardada (para el aviso). */
export const achievementNews = createStore([]);

/** Logros calculados del historial guardado: [{ achievement, value, date }]. */
export function achievements(userKey) {
  const data = rawData();
  return evaluateAchievements(DataFormat.array(data, `gym_history_v1_${userKey}`), data, userKey, catalog());
}

// Registra los logros nuevos en los datos y deja los nuevos para el aviso
function registerAchievements(data, userKey) {
  try {
    const results = evaluateAchievements(DataFormat.array(data, `gym_history_v1_${userKey}`), data, userKey, catalog());
    const knownKey = `gym_achievements_v1_${userKey}`;
    const catalogKey = `gym_achievements_catalog_${userKey}`;
    const stored = DataFormat.obj(data, knownKey);
    const result = unlockAchievements(results, stored, parseInt(DataFormat.string(data, catalogKey), 10) || null);
    if (result.changed) {
      data[knownKey] = result.known;
      data[catalogKey] = result.catalog;
    }
    achievementNews.set(result.announce);
  } catch (e) {
    console.warn('No se pudieron calcular los logros', e);
  }
}

// ---------- Medidas ----------

export const measures = (userKey) => measuresOf(rawData(), userKey);

/** Guarda una medición; si ya hay una con su id (al editar) o esa fecha, la sustituye. */
export const saveMeasure = (userKey, entry) => mutate((data) => {
  data[measuresKey(userKey)] = withMeasure(measuresOf(data, userKey), entry);
  return null;
});

export const deleteMeasure = (userKey, id) => mutate((data) => {
  data[measuresKey(userKey)] = measuresOf(data, userKey).filter((e) => e.id !== id);
  return null;
});


/** Una sesión del historial como borrador, para editarla. */
export function loadSessionForEdit(userKey, key) {
  const json = DataFormat.array(rawData(), `gym_history_v1_${userKey}`).find((s) => s?.key === key);
  return json ? fromWebJson(json, catalog()) : null;
}

/** Guarda los cambios de una sesión del historial (la anterior queda como revisión). */
export const overwriteSession = (userKey, userName, key, draft) => mutate((data) => {
  const historyKey = `gym_history_v1_${userKey}`;
  const result = overwriteHistory(DataFormat.array(data, historyKey), key, toWebJson(withZeroRir(draft), userKey, userName), new Date().toISOString());
  if (!result) return 'No se encontró la sesión en el historial.';
  data[historyKey] = result[0];
  return null;
});

/** Empieza hoy una sesión con los ejercicios de otra (la primera serie de cada uno). */
export async function repeatSession(userKey, userName, key) {
  const source = loadSessionForEdit(userKey, key);
  if (!source) return 'No se encontró la sesión.';
  const draft = newDraft(today(), {
    startedAt: Math.floor(Date.now() / 1000), week: source.week, day: source.day,
    exercises: source.exercises.map((e) => ({ ...e, sets: e.sets.length ? [{ ...e.sets[0], rir: '', failure: false, drop: false }] : [emptySet()], notes: '', finishedAt: null })),
  });
  await saveDraft(userKey, userName, draft);
  return null;
}

export const deleteSession = (userKey, key) => mutate((data) => {
  const historyKey = `gym_history_v1_${userKey}`;
  const history = DataFormat.array(data, historyKey);
  const kept = history.filter((s) => s?.key !== key);
  if (kept.length === history.length) return 'No se encontró la sesión.';
  data[historyKey] = kept;
  delete data[key];
  return null;
});

// ---------- Rutinas propias y favoritos ----------

/** Rutinas propias: { nombre: { "Día 1 - Sesión guardada": [ejercicios] } }. */
export function customRoutines(userKey) {
  return DataFormat.obj(rawData(), `gym_custom_routines_v1_${userKey}`) ?? {};
}

export const saveCustomRoutine = (userKey, name, exercises) => mutate((data) => {
  const key = `gym_custom_routines_v1_${userKey}`;
  data[key] = { ...(DataFormat.obj(data, key) ?? {}), [name.trim()]: { [CUSTOM_ROUTINE_DAY]: exercises } };
  return null;
});

export const deleteCustomRoutine = (userKey, name) => mutate((data) => {
  const key = `gym_custom_routines_v1_${userKey}`;
  const all = { ...(DataFormat.obj(data, key) ?? {}) };
  delete all[name];
  data[key] = all;
  return null;
});

export function favorites(userKey) {
  return [...new Set(DataFormat.array(rawData(), `gym_favorites_v1_${userKey}`).map((n) => String(n).trim()).filter(Boolean))];
}

export const toggleFavorite = (userKey, name) => mutate((data) => {
  const list = favorites(userKey);
  data[`gym_favorites_v1_${userKey}`] = list.includes(name) ? list.filter((n) => n !== name) : [...list, name];
  return null;
});

/** Guarda un ejercicio personalizado clasificado: desde ahí es como uno del catálogo (para este usuario). */
export const saveCustomExercise = (userKey, template, toJson) => mutate((data) => {
  const key = `${CUSTOM_EXERCISES_PREFIX}${userKey}`;
  data[key] = { ...(DataFormat.obj(data, key) ?? {}), [template.name]: toJson(template) };
  return null;
});

// ---------- Tests con sensores y contador de bolsillo ----------

export const tests = (userKey) => DataFormat.array(rawData(), `gym_tests_v1_${userKey}`).filter((t) => t && typeof t === 'object');

/** Guarda un test (se quedan los 50 últimos) y anuncia los logros que desbloquee. */
export const saveTest = (userKey, test) => mutate((data) => {
  const key = `gym_tests_v1_${userKey}`;
  data[key] = [...DataFormat.array(data, key).filter((t) => t && typeof t === 'object'), test].slice(-50);
  registerAchievements(data, userKey);
  return null;
});

export const deleteTest = (userKey, id) => mutate((data) => {
  const key = `gym_tests_v1_${userKey}`;
  data[key] = DataFormat.array(data, key).filter((t) => t && typeof t === 'object' && String(t.id) !== String(id));
  return null;
});

export const pocketHistory = (userKey) => DataFormat.array(rawData(), `gym_pocket_v1_${userKey}`).filter((t) => t && typeof t === 'object');

/** Guarda una serie medida (se quedan las 100 últimas). */
export const savePocket = (userKey, item) => mutate((data) => {
  const key = `gym_pocket_v1_${userKey}`;
  data[key] = [...DataFormat.array(data, key).filter((t) => t && typeof t === 'object'), item].slice(-100);
  return null;
});

export const pocketSelected = () => DataFormat.string(rawData(), 'gym_pocket_selected') || null;
export const setPocketSelected = (name) => mutate((data) => { data.gym_pocket_selected = name; return null; });

/**
 * Pasa una serie medida al ejercicio de la sesión en curso: añade una serie con esas repeticiones
 * (y el peso de la anterior); si la última está vacía, la rellena. Devuelve el mensaje para mostrar.
 */
export async function addSetToDraft(userKey, userName, exerciseName, reps) {
  const plain = (s) => plainText(s).trim();
  const draft = await loadDraft(userKey);
  if (!draft) return `Empieza la sesión de hoy en Entrenar y añade «${exerciseName}» para poder pasarle la serie.`;
  const exercise = draft.exercises.find((e) => plain(e.name) === plain(exerciseName));
  if (!exercise) return `Añade «${exerciseName}» a la sesión de hoy (Entrenar) para poder pasarle la serie.`;
  const previous = exercise.sets.at(-1);
  const sets = previous && !previous.reps.trim() && !previous.weight.trim()
    ? [...exercise.sets.slice(0, -1), { ...previous, reps: String(reps) }]
    : [...exercise.sets, emptySet({ weight: previous?.weight ?? '', reps: String(reps) })];
  await saveDraft(userKey, userName, { ...draft, exercises: draft.exercises.map((e) => (e.id === exercise.id ? { ...e, sets } : e)) });
  return `Serie de ${reps} añadida a «${exercise.name}» en la sesión de hoy. Revisa el peso.`;
}
