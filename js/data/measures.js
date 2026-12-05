// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Medidas corporales en cm, guardadas en la copia (gym_measures_v1_<usuario>) como
// [{ id, date: "AAAA-MM-DD", values: { pecho: 102.5, … } }].

import * as DataFormat from './dataformat.js';

export const KINDS = [
  ['pecho', 'Pecho'], ['hombros', 'Hombros'], ['biceps_contraido', 'Bíceps contraído'], ['biceps', 'Bíceps relajado'],
  ['antebrazo', 'Antebrazo'], ['cuello', 'Cuello'], ['cintura', 'Cintura'], ['cadera', 'Cadera'], ['muslo', 'Muslo'], ['gemelo', 'Gemelo'],
];

export const storageKey = (userKey) => `gym_measures_v1_${userKey}`;

/** Mediciones válidas ordenadas por fecha: [{ id, date, values }]. */
export function parseMeasures(list) {
  return (Array.isArray(list) ? list : []).map((o) => {
    if (!o || typeof o !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(o.date ?? ''))) return null;
    const values = {};
    for (const [k, v] of Object.entries(o.values && typeof o.values === 'object' ? o.values : {})) {
      const n = typeof v === 'number' ? v : Number(v);
      if (Number.isFinite(n) && n > 0) values[k] = n;
    }
    if (!Object.keys(values).length) return null;
    return { id: String(o.id || o.date), date: o.date, values };
  }).filter(Boolean).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export const measuresOf = (data, userKey) => parseMeasures(DataFormat.array(data, storageKey(userKey)));

/** Con [entry] (si ya hay una con su id o su fecha, la sustituye). */
export const withMeasure = (list, entry) => [...list.filter((e) => e.id !== entry.id && e.date !== entry.date), entry].sort((a, b) => (a.date < b.date ? -1 : 1));

/** Serie de una medida: [[fecha, cm]], de la más antigua a la más reciente. */
export const measureSeries = (entries, kind) => entries.filter((e) => e.values[kind] != null).map((e) => [e.date, e.values[kind]]);
