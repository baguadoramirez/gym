// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Contador de bolsillo ("Otros ejercicios"): con el móvil en el bolsillo delantero cuenta las
// repeticiones y mide recorrido, tempo y velocidad (o el balanceo de la cadera).

import { h, useEffect, useRef, useState } from '../../ui/dom.js';
import { beep, unlockAudio, vibrate } from '../../ui/feedback.js';
import { recordMotion, requestMotion } from '../../ui/motion.js';
import { analyzePullups, analyzeSway, analyzeThighAngle, downsample, velocityLoss } from '../../data/sensors.js';
import { addSetToDraft, pocketHistory, pocketSelected, savePocket, setPocketSelected } from '../../data/store.js';
import { ACCENT, BLUE, SeriesChart, Stats, fmt, formatPocketDate } from './common.js';

const ex = (name, reliable, mode, measures, tip, phases = [], axis = 'tilt', threshold = 15, minRom = null, concentric = null, options = undefined) =>
  ({ name, reliable, mode, measures, tip, phases, axis, threshold, minRom, concentric, options });

export const POCKET_EXERCISES = [
  ex('Fondos en paralelas (Dips)', true, 'vertical', 'Repeticiones, profundidad en cm, velocidad de subida y pérdida de velocidad',
    'Móvil en el bolsillo delantero. Empieza arriba con los brazos estirados y quieto un momento.', ['Subida', 'Bajada']),
  ex('Prensa de piernas', true, 'angle', 'Repeticiones, profundidad (ángulo del muslo), tempo de bajada y subida, velocidad',
    'Móvil en el bolsillo delantero de la pierna que mejor notes. Empieza con las piernas estiradas y quieto.', ['Bajada', 'Subida'], 'tilt', 15, 20),
  ex('Abducción máquina', true, 'angle', 'Repeticiones, grados de apertura, tempo de apertura y cierre',
    'Móvil en el bolsillo delantero, plano sobre el muslo. Empieza con las piernas cerradas y quieto.', ['Apertura', 'Cierre'], 'yaw', 8, 10, 'out'),
  ex('Sentadilla goblet', true, 'angle', 'Repeticiones, profundidad (ángulo del muslo), tempo, velocidad de subida y pérdida de velocidad',
    'Móvil en un bolsillo delantero ajustado. Empieza de pie y quieto.', ['Bajada', 'Subida'], 'tilt', 20, 30),
  ex('Peso muerto rumano con mancuernas', false, 'angle', 'Repeticiones, recorrido de cadera (grados), tempo de bajada',
    'Móvil en el bolsillo delantero. Empieza de pie y quieto; el recorrido que se ve es pequeño.', ['Bajada', 'Subida'], 'tilt', 8, 10),
  ex('Elevación de talones en máquina', false, 'vertical', 'Repeticiones, altura en cm y pausa arriba',
    'Solo de pie (no en la prensa: ahí el muslo no se mueve). Bolsillo ajustado y quieto al empezar.', ['Subida', 'Bajada'], 'tilt', 15, null, null,
    { minRom: 0.03, maxRom: 0.25, pivotThreshold: 0.025, extremeThreshold: 0.02, stillStd: 0.05, stillMean: 0.06 }),
  ex('Curl de bíceps con barra', false, 'sway', 'Índice de balanceo: si usas impulso con la cadera',
    'Móvil en el bolsillo delantero. Haz la serie y pulsa Terminar al acabar.'),
];
const PREP_SECONDS = 5;
const MAX_SECONDS = 120;
const STILL_SECONDS = 4;

/** { vertical } · { angle } · { sway }, o null si la serie es muy corta. */
export function analyzePocket(samples, e) {
  if (e.mode === 'vertical') { const v = analyzePullups(samples, e.options); return v && { vertical: v }; }
  if (e.mode === 'angle') { const a = analyzeThighAngle(samples, e.axis, e.threshold, e.minRom, e.concentric); return a && { angle: a }; }
  const s = analyzeSway(samples);
  return s && { sway: s };
}
const repCount = (a) => a?.vertical?.reps.length ?? a?.angle?.reps.length ?? 0;

/** ¿Quieto los últimos segundos? (aceleración casi constante y sin giro) */
function isStill(samples, seconds) {
  const last = samples.at(-1);
  if (!last) return false;
  const recent = samples.filter((s) => s.t >= last.t - seconds);
  if (recent.length < 20 || last.t - recent[0].t < seconds * 0.9) return false;
  const mags = recent.map((s) => Math.hypot(s.ax, s.ay, s.az));
  const avg = mags.reduce((a, b) => a + b, 0) / mags.length;
  const sd = Math.sqrt(mags.reduce((a, b) => a + (b - avg) * (b - avg), 0) / mags.length);
  const turn = recent.reduce((a, s) => a + Math.hypot(s.gx, s.gy, s.gz), 0) / recent.length;
  return sd < 0.15 && turn < 10;
}

const rirFromLoss = (loss) => (loss == null ? '' : loss < 10 ? 'RIR 4 o más' : loss < 20 ? '≈ RIR 3' : loss < 30 ? '≈ RIR 2' : loss < 40 ? '≈ RIR 1' : '≈ RIR 0 (al fallo)');

/** Lo que se guarda en el historial de bolsillo. */
function summaryOf(e, a) {
  if (a.sway) return { reps: null, rom: null, unit: '', loss: null, score: a.sway.score, label: a.sway.label };
  const vertical = e.mode === 'vertical';
  const velocities = a.vertical ? a.vertical.reps.map((r) => r.meanVelocity) : a.angle.reps.map((r) => r.velocity);
  const romMean = a.vertical?.romMean ?? a.angle?.romMean ?? null;
  return { reps: repCount(a), rom: romMean == null ? null : vertical ? romMean * 100 : romMean, unit: vertical ? 'cm' : '°', loss: velocityLoss(velocities) };
}

export function PocketSection({ user, onBusy }) {
  const [selected, setSelected] = useState(() => POCKET_EXERCISES.find((e) => e.name === pocketSelected()) ?? POCKET_EXERCISES[0]);
  const [phase, setPhase] = useState(null); // null · 'prep' · 'rec'
  const [live, setLive] = useState({ main: '', label: '', time: '' });
  const [status, setStatus] = useState('');
  const [result, setResult] = useState(null); // [ejercicio, análisis]
  const [history, setHistory] = useState(() => pocketHistory(user.key));
  const run = useRef(null); // { exercise, samples, stop, timer, reps, startedAt, left, phase }

  const cleanup = () => {
    const r = run.current;
    if (!r) return;
    r.stop?.();
    clearInterval(r.timer);
    run.current = null;
    setPhase(null);
    onBusy(false);
  };
  useEffect(() => cleanup, []);

  const finish = (manual) => {
    const r = run.current;
    if (!r) return;
    const wasRecording = r.phase === 'rec';
    let recorded = r.samples;
    const exercise = r.exercise;
    cleanup();
    if (!wasRecording) { setStatus('Cancelado.'); return; }
    // Al terminar en la pantalla, el último segundo y medio es sacar el móvil del bolsillo
    if (manual && recorded.length) { const end = recorded.at(-1).t - 1.5; recorded = recorded.filter((s) => s.t <= end); }
    beep(2);
    const analysis = analyzePocket(recorded, exercise);
    if (!analysis) { setStatus('La serie es demasiado corta para analizarla.'); return; }
    setResult([exercise, analysis]);
    const item = { ...summaryOf(exercise, analysis), date: new Date().toISOString(), exercise: exercise.name, mode: exercise.mode };
    savePocket(user.key, item).then(() => setHistory(pocketHistory(user.key)));
  };

  const tick = () => {
    const r = run.current;
    if (!r) return;
    if (r.phase === 'prep') {
      r.left--;
      if (r.left > 0) { setLive({ main: String(r.left), label: 'Guárdate el móvil en el bolsillo', time: '' }); beep(1); return; }
      r.phase = 'rec';
      r.startedAt = Date.now();
      setPhase('rec');
      setLive({ main: r.exercise.mode === 'sway' ? '—' : '0', label: r.exercise.mode === 'sway' ? 'Grabando… pulsa Terminar al acabar' : 'repeticiones · vibra con cada una', time: '' });
      vibrate([300]);
      return;
    }
    const elapsed = (Date.now() - r.startedAt) / 1000;
    let main = null;
    if (r.exercise.mode !== 'sway') {
      const count = repCount(analyzePocket(r.samples, r.exercise));
      if (count > r.reps) { r.reps = count; main = String(count); vibrate([70]); beep(1); }
      // Fin automático: quieto unos segundos después de al menos una repetición
      if (r.reps > 0 && isStill(r.samples, STILL_SECONDS)) { finish(false); return; }
    } else if (r.samples.length > 60) {
      const sway = analyzeSway(r.samples);
      if (sway) main = `${fmt(sway.score, 1)}°`;
    }
    setLive((l) => ({ ...l, main: main ?? l.main, time: `${Math.floor(elapsed)} s` }));
    if (elapsed >= MAX_SECONDS) finish(false);
  };

  const start = async () => {
    if (run.current) { finish(true); return; }
    unlockAudio();
    if (!(await requestMotion())) { setStatus('Este navegador no da acceso a los sensores de movimiento.'); return; }
    setResult(null);
    setStatus('');
    const r = { exercise: selected, samples: [], reps: 0, left: PREP_SECONDS, phase: 'prep', startedAt: 0 };
    r.stop = recordMotion((s) => { if (r.phase === 'rec') r.samples.push(s); });
    r.timer = setInterval(tick, 1000);
    run.current = r;
    setPhase('prep');
    onBusy(true);
    setLive({ main: String(PREP_SECONDS), label: 'Guárdate el móvil en el bolsillo', time: '' });
    beep(1);
  };

  const active = phase != null;
  const list = [...history].reverse().slice(0, 15);
  return h('div', null,
    h('p', { class: 'small muted', style: { marginTop: 0 } }, 'Con el móvil en el bolsillo delantero del pantalón, la app cuenta tus repeticiones y mide el recorrido, el tempo y la velocidad.'),
    h('div', { class: 'stack tight' }, POCKET_EXERCISES.map((e) => h('button', {
      key: e.name, class: `card pad pocket-option${e === selected ? ' selected' : ''}`, disabled: active,
      onClick: () => { setSelected(e); setPocketSelected(e.name); },
    },
    h('span', { class: 'grow' }, e.name),
    h('span', { class: `badge ${e.reliable ? 'ok' : 'warn'}` }, e.reliable ? 'Fiable' : 'Aproximado')))),
    h('p', null, h('strong', null, 'Mide: '), selected.measures),
    h('p', { class: 'small muted' }, h('strong', null, 'Cómo: '), selected.tip),
    h('button', { class: `btn block big${active ? ' stop' : ''}`, onClick: start }, active ? 'Terminar serie' : 'Empezar serie'),
    active ? h('div', { class: 'card pad pocket-live' },
      h('div', { class: 'pocket-count' }, live.main),
      h('div', null, live.label),
      live.time ? h('div', { class: 'muted' }, live.time) : null) : null,
    status ? h('p', null, status) : null,
    result ? h(PocketResult, { exercise: result[0], analysis: result[1], onAdd: async (reps) => setStatus(await addSetToDraft(user.key, user.name, result[0].name, reps)) }) : null,
    h('h2', { class: 'section-header' }, 'Series medidas'),
    list.length ? null : h('p', { class: 'muted' }, 'Aún no has medido ninguna serie.'),
    list.map((item, i) => {
      const detail = item.mode === 'sway' ? `${fmt(item.score, 1)}° · ${item.label ?? ''}`
        : [`${item.reps ?? 0} reps`, item.rom != null ? `${fmt(item.rom, item.unit === 'cm' ? 1 : 0)} ${item.unit}` : null, item.loss != null ? `−${fmt(item.loss, 0)} % vel.` : null].filter(Boolean).join(' · ');
      return h('div', { key: i, class: 'pocket-row' },
        h('strong', null, item.exercise), h('div', null, detail), h('div', { class: 'small muted' }, formatPocketDate(item.date)));
    }));
}

function PocketResult({ exercise, analysis, onAdd }) {
  if (analysis.sway) {
    const s = analysis.sway;
    return h('div', { class: 'card pad', style: { marginTop: '12px' } },
      h('div', { class: 'muted', style: { fontWeight: 700 } }, exercise.name),
      h('div', { class: 'row big-result' }, h('span', { class: 'big-number' }, `${fmt(s.score, 1)}°`), h('span', null, s.label)),
      h(Stats, { items: [['Inclinación máx.', `${fmt(s.maxTilt, 1)}°`], ['Giro máx.', `${fmt(s.maxYaw, 1)}°`], ['Duración', `${fmt(s.duration, 0)} s`]] }),
      h('p', { class: 'small muted' }, 'Un índice por encima de 3–5° suele indicar que te ayudas con la cadera.'),
      h(SeriesChart, { t: s.series.t, lines: [{ label: 'Inclinación de la cadera (°)', values: s.series.value, color: ACCENT }, { label: 'Giro de la cadera (°)', values: s.series.yaw, color: BLUE }] }));
  }
  const vertical = exercise.mode === 'vertical';
  const summary = summaryOf(exercise, analysis);
  const count = repCount(analysis);
  const rows = [];
  if (summary.rom != null) rows.push(['Recorrido medio', `${fmt(summary.rom, vertical ? 1 : 0)} ${summary.unit}`]);
  const v = analysis.vertical;
  const a = analysis.angle;
  if (v?.reps.length) rows.push([`${exercise.phases[0]} media`, `${fmt(v.reps.reduce((x, r) => x + r.duration, 0) / v.reps.length, 1)} s`]);
  if (a?.outMean != null) { rows.push([`${exercise.phases[0]} media`, `${fmt(a.outMean, 1)} s`]); rows.push([`${exercise.phases[1]} media`, `${fmt(a.backMean, 1)} s`]); }
  if (summary.loss != null) { rows.push(['Pérdida de velocidad', `${fmt(summary.loss, 0)} %`]); rows.push(['Esfuerzo estimado', rirFromLoss(summary.loss)]); }
  // La curva de la serie con cada repetición marcada
  const down = downsample((v ?? a).series, 400);
  const scale = vertical ? 100 : 1;
  const values = down.value.map((x) => x * scale);
  const markers = (v ? v.reps.map((r) => r.highTime) : a.reps.map((r) => r.time)).map((at) => {
    let index = down.t.findIndex((t) => t >= at);
    if (index < 0) index = down.t.length - 1;
    return [at, values[index] ?? 0];
  });
  return h('div', { class: 'card pad', style: { marginTop: '12px' } },
    h('div', { class: 'muted', style: { fontWeight: 700 } }, exercise.name),
    h('div', { class: 'row big-result' }, h('span', { class: 'big-number' }, String(count)), h('span', null, count === 1 ? 'repetición' : 'repeticiones')),
    rows.length ? h(Stats, { items: rows }) : null,
    h('div', { style: { marginTop: '8px' } }, h(SeriesChart, { t: down.t, lines: [{ label: vertical ? 'Altura (cm)' : 'Ángulo del muslo (°)', values, color: ACCENT }], markers })),
    count > 0 ? [
      h('div', { key: 'reps', style: { marginTop: '6px' } },
        v ? v.reps.map((r, i) => h('div', { key: i }, `${i + 1}. ${fmt(r.rom * 100, 1)} cm · ${fmt(r.duration, 1)} s · ${fmt(r.meanVelocity, 2)} m/s`)) : null,
        a ? a.reps.map((r, i) => h('div', { key: i }, `${i + 1}. ${fmt(r.rom, 0)}° · ${fmt(r.out, 1)} + ${fmt(r.back, 1)} s${r.velocity != null ? ` · ${fmt(r.velocity, 0)} °/s` : ''}`)) : null),
      h('button', { key: 'add', class: 'chip block-chip', style: { marginTop: '8px' }, onClick: () => onAdd(count) }, `Añadir serie de ${count} a la sesión`),
    ] : null,
    summary.loss == null && count >= 1 && count <= 2 ? h('p', { class: 'small muted' }, 'Con menos de 3 repeticiones no se calcula la pérdida de velocidad.') : null);
}
