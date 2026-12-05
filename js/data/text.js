// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Textos y fechas comunes. Las fechas van como texto ISO "AAAA-MM-DD" (se ordenan y comparan
// como texto) y se calculan en UTC para que no las mueva la zona horaria.

/** Texto para comparar y buscar: sin tildes ni diéresis y en minúsculas ("Jalón" → "jalon"). */
export function plainText(text) {
  return String(text ?? '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();
}

/** Número tolerante: acepta 78.5, "78.5" y "78,5"; vacío o no numérico → null. */
export function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const t = value.trim().replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Texto de un valor JSON (como optString): null o ausente → "". */
export function str(value) {
  return value === null || value === undefined ? '' : String(value);
}

/** "AAAA-MM-DD" válido o null (acepta textos más largos, como "2026-11-05T20:00"). */
export function isoDate(value) {
  const t = str(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const d = new Date(`${t}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t ? null : t;
}

const toDate = (iso) => new Date(`${iso}T00:00:00Z`);
const fromDate = (d) => d.toISOString().slice(0, 10);

export function addDays(iso, days) {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDate(d);
}

/** Días de [from] a [to] (positivo si [to] es posterior). */
export function daysBetween(from, to) {
  return Math.round((toDate(to) - toDate(from)) / 86_400_000);
}

/** Hoy en la zona del dispositivo, como "AAAA-MM-DD". */
export function today(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Día de la semana (1 = lunes … 7 = domingo). */
export function dayOfWeek(iso) {
  const w = toDate(iso).getUTCDay();
  return w === 0 ? 7 : w;
}

// ---------- Español de España ----------

const numberFormats = new Map();

/** "62,5"; hasta [maxDecimals] decimales (sin ceros sobrantes). */
export function formatNumber(value, maxDecimals = 1) {
  let f = numberFormats.get(maxDecimals);
  if (!f) {
    f = new Intl.NumberFormat('es-ES', { maximumFractionDigits: maxDecimals, useGrouping: true });
    numberFormats.set(maxDecimals, f);
  }
  return f.format(value);
}

/** Con decimales fijos: formatFixed(62, 1) = "62,0". */
export function formatFixed(value, digits = 0) {
  return value.toFixed(digits).replace('.', ',');
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const DAYS_LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const capitalize = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const parts = (iso) => ({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)), d: Number(iso.slice(8, 10)) });

/** "5 nov", o "5 nov 2025" si no es de este año. */
export function formatShortDate(iso, todayIso = today()) {
  const { y, m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1]}` + (String(y) === todayIso.slice(0, 4) ? '' : ` ${y}`);
}

/** "Lun, 2 nov 2026" */
export function formatDayLong(iso) {
  const { y, m, d } = parts(iso);
  return capitalize(`${DAYS[dayOfWeek(iso) - 1]}, ${d} ${MONTHS[m - 1]} ${y}`);
}

/** "Domingo, 1 de noviembre de 2026" */
export function formatDayFull(iso) {
  const { y, m, d } = parts(iso);
  return capitalize(`${DAYS_LONG[dayOfWeek(iso) - 1]}, ${d} de ${MONTHS_LONG[m - 1]} de ${y}`);
}

/** "Noviembre de 2026" a partir de "AAAA-MM". */
export function formatMonth(yearMonth) {
  const [y, m] = yearMonth.split('-').map(Number);
  return capitalize(`${MONTHS_LONG[m - 1]} de ${y}`);
}

export function formatVolume(kg) {
  return kg >= 1000 ? `${formatNumber(kg / 1000)} t` : `${formatNumber(kg, 0)} kg`;
}

