// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Resumen de una semana (lunes a domingo) o un mes: sesiones, series, volumen, y grupos.

import { setIsEmpty, volumeKg, workSets } from './models.js';
import { addDays, dayOfWeek, formatMonth } from './text.js';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** Periodo { kind: 'week' | 'month', start, end } que contiene [date]. */
export function periodOf(kind, date) {
  if (kind === 'week') {
    const start = addDays(date, 1 - dayOfWeek(date));
    return { kind, start, end: addDays(start, 6) };
  }
  const start = `${date.slice(0, 7)}-01`;
  const [y, m] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { kind, start, end: `${date.slice(0, 7)}-${String(last).padStart(2, '0')}` };
}

export const previousPeriod = (p) => periodOf(p.kind, addDays(p.start, -1));
export const nextPeriod = (p) => periodOf(p.kind, addDays(p.end, 1));
export const inPeriod = (p, date) => date >= p.start && date <= p.end;
export const previousName = (p) => (p.kind === 'week' ? 'la semana anterior' : 'el mes anterior');

/** "10–16 nov 2026", "30 nov–6 dic 2026" o "Noviembre de 2026". */
export function periodLabel(p) {
  if (p.kind === 'month') return formatMonth(p.start.slice(0, 7));
  const short = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
  const left = p.start.slice(5, 7) === p.end.slice(5, 7) ? String(Number(p.start.slice(8, 10))) : short(p.start);
  return `${left}–${short(p.end)} ${p.end.slice(0, 4)}`;
}

/** { sessions, sets, exercises, volume, groups: [[grupo, series]] } del periodo. */
export function periodStats(all, p) {
  const sessions = all.filter((s) => inPeriod(p, s.date)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const work = sessions.flatMap((s) => s.exercises.filter((e) => !e.warmup));
  const groups = new Map();
  for (const e of work) {
    const g = e.group.trim() || 'Otros';
    groups.set(g, (groups.get(g) ?? 0) + e.sets.filter((s) => !setIsEmpty(s)).length);
  }
  return {
    sessions,
    sets: sessions.reduce((n, s) => n + workSets(s), 0),
    exercises: work.length,
    volume: sessions.reduce((n, s) => n + volumeKg(s), 0),
    groups: [...groups].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]),
  };
}
