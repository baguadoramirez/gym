// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Formato de las copias:
//   { format: "gym-tracker-backup", version, createdAt, data: { clave: valor } }
// Versión 1: cada valor es un texto con JSON dentro.
// Versión 2 (actual): los valores son JSON de verdad. Los lectores aceptan las dos.

export const FORMAT = 'gym-tracker-backup';
export const VERSION = 2;

export const version = (root) => (Number.isInteger(root?.version) ? root.version : 1);

/** El valor de una clave como JSON: si es un texto con un objeto o una lista dentro (versión 1), se descifra. */
export function value(data, key) {
  const v = data?.[key];
  if (v === undefined) return undefined;
  if (typeof v !== 'string') return v;
  const t = v.trim();
  if (t.startsWith('[') || t.startsWith('{')) {
    try {
      return JSON.parse(t);
    } catch {
      return v;
    }
  }
  return v;
}

export const array = (data, key) => {
  const v = value(data, key);
  return Array.isArray(v) ? v : [];
};

export const obj = (data, key) => {
  const v = value(data, key);
  return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
};

export const objects = (data, key) => array(data, key).filter((o) => o && typeof o === 'object' && !Array.isArray(o));

/** Valor simple (texto o número) como texto; "" si no hay. */
export function string(data, key) {
  const v = data?.[key];
  return v === null || v === undefined ? '' : String(v);
}

/**
 * Pasa [data] a la versión 2 en el sitio: los textos que son un objeto o una lista JSON pasan a
 * ser JSON. Los textos normales ("dark", "0.9"…) se quedan igual. Devuelve cuántas claves cambió.
 */
export function upgrade(data) {
  let changed = 0;
  for (const key of Object.keys(data)) {
    const raw = data[key];
    const parsed = value(data, key);
    if (typeof raw === 'string' && typeof parsed !== 'string') {
      data[key] = parsed;
      changed++;
    }
  }
  return changed;
}

/** Raíz vacía de la versión actual. */
export const empty = () => ({ format: FORMAT, version: VERSION, data: {} });
