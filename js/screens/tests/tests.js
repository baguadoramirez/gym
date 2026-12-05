// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Tests: dominadas y Pallof con los sensores del móvil, el contador de bolsillo ("Otros
// ejercicios") y los sensores en directo.

import { h, useEffect, useRef, useState } from '../../ui/dom.js';
import { ChipRow } from '../../ui/components.js';
import { ConfirmDialog } from '../../ui/dialog.js';
import { beep, unlockAudio } from '../../ui/feedback.js';
import { motionAvailable, recordMotion, requestMotion } from '../../ui/motion.js';
import { analyzePullups, analyzeSway, downsample } from '../../data/sensors.js';
import { deleteTest, saveTest, tests as loadTests } from '../../data/store.js';
import { ACCENT, BLUE, LiveSensors, SeriesChart, Stats, exportCsv, fmt, formatTestDate, num } from './common.js';
import { PocketSection } from './pocket.js';

const TESTS = {
  pullups: { label: 'Dominadas', countdown: 5, trimSeconds: 1.5, instructions: 'Guarda el móvil en un bolsillo ajustado o en la cintura, con la pantalla encendida. Cuélgate y quédate quieto un momento antes de la primera repetición y al acabar.' },
  pallof: { label: 'Pallof', countdown: 3, trimSeconds: 1.0, instructions: 'Mide la estabilidad de la cadera con el móvil en el bolsillo delantero. Colócate y haz la serie (aguantando o con repeticiones): cuanto menos gire e incline la cadera, mejor.' },
};
const MAX_RECORDING_SECONDS = 180;

const variantOf = (t) => t.variant || (t.type === 'pallof' ? 'hands' : 'free');
const isHipPallof = (t) => t.type === 'pallof' && variantOf(t) === 'pocket';
const testLabel = (t) => (t.type === 'pallof' ? (isHipPallof(t) ? 'Pallof · cadera' : 'Pallof') : variantOf(t) === 'assisted' ? 'Dominadas asistidas' : 'Dominadas');
function describeTest(t) {
  const side = t.side === 'derecha' ? 'der.' : 'izq.';
  if (isHipPallof(t)) return `Pallof · cadera (${side}) · ${fmt(num(t, 'score'))}° · ${t.label ?? ''}`;
  if (t.type === 'pallof') return `Pallof (${side}) · ${fmt(num(t, 'rotationRms'))} °/s · máx. ${fmt(num(t, 'maxDeviation'))}°`;
  return `${testLabel(t)} · ${Array.isArray(t.reps) ? t.reps.length : 0} reps · ${fmt(num(t, 'romMean') != null ? num(t, 'romMean') * 100 : null, 0)} cm`;
}

export function TestsScreen({ user }) {
  if (!user) return h('div', { class: 'screen muted' }, 'Importa una copia o crea un usuario en Ajustes para usar los tests.');
  if (!motionAvailable()) return h('div', { class: 'screen muted' }, 'Este navegador no tiene acceso a sensores de movimiento.');
  return h(Tests, { key: user.key, user });
}

function Tests({ user }) {
  const [mode, setMode] = useState('pullups'); // pullups · pallof · pocket
  const [side, setSide] = useState('izquierda');
  const [phase, setPhase] = useState('idle'); // idle · countdown · recording
  const [status, setStatus] = useState('');
  const [list, setList] = useState(() => loadTests(user.key));
  const [shown, setShown] = useState(null);
  const [lastRecording, setLastRecording] = useState(null); // [id, muestras]
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pocketBusy, setPocketBusy] = useState(false);
  const rec = useRef({ samples: [], stop: null, timers: [], phase: 'idle', type: 'pullups', side: 'izquierda' });

  const release = () => {
    const r = rec.current;
    r.stop?.();
    r.stop = null;
    r.timers.forEach(clearTimeout);
    r.timers = [];
  };
  const go = (p) => { rec.current.phase = p; setPhase(p); };
  useEffect(() => () => release(), []);

  const cancel = (message = 'Test cancelado.') => {
    if (rec.current.phase === 'idle') return;
    release();
    go('idle');
    rec.current.samples = [];
    setStatus(message);
  };

  const finish = async (manual) => {
    const r = rec.current;
    if (r.phase !== 'recording') return;
    release();
    go('idle');
    beep(2);
    const config = TESTS[r.type];
    let recorded = r.samples;
    r.samples = [];
    if (manual && recorded.length) { const cutoff = recorded.at(-1).t - config.trimSeconds; recorded = recorded.filter((s) => s.t <= cutoff); }
    const duration = recorded.length ? recorded.at(-1).t - recorded[0].t : 0;
    if (duration < 2) { setStatus('La medición es demasiado corta. Inténtalo de nuevo.'); return; }
    const id = String(Date.now());
    const base = { id, date: new Date().toISOString(), type: r.type, variant: r.type === 'pallof' ? 'pocket' : 'free' };
    let test;
    let message = 'Test guardado.';
    if (r.type === 'pallof') {
      const a = analyzeSway(recorded);
      if (!a) { setStatus('No se pudieron analizar los datos. Inténtalo de nuevo.'); return; }
      test = { ...base, duration: a.duration, sampleRate: recorded.length / duration, series: downsample(a.series), side: r.side, maxTilt: a.maxTilt, maxYaw: a.maxYaw, score: a.score, label: a.label, rate: a.rate };
    } else {
      const a = analyzePullups(recorded);
      if (!a) { setStatus('No se pudieron analizar los datos. Inténtalo de nuevo.'); return; }
      test = {
        ...base, duration: a.duration, sampleRate: recorded.length / duration, series: downsample(a.series),
        romMean: a.romMean, romSd: a.romSd, meanVelocity: a.meanVelocity,
        reps: a.reps.map((p) => ({ rom: p.rom, duration: p.duration, meanVelocity: p.meanVelocity, peakVelocity: p.peakVelocity, highTime: p.highTime })),
      };
      if (a.discarded > 0) message = `Test guardado, pero ${a.discarded === 1 ? 'se ha descartado 1 repetición imposible' : `se han descartado ${a.discarded} repeticiones imposibles`} (más de 1 m). Revisa que el móvil vaya bien sujeto.`;
      else if (!a.reps.length) message = 'No se han detectado repeticiones. Revisa que el móvil vaya bien sujeto y quédate quieto al empezar y al acabar.';
    }
    setLastRecording([id, recorded]);
    setStatus(message);
    setShown(test);
    await saveTest(user.key, test);
    setList(loadTests(user.key));
  };

  const startRecording = () => {
    const r = rec.current;
    go('recording');
    r.samples = [];
    beep(1);
    r.stop = recordMotion((s) => r.samples.push(s));
    setStatus('Grabando… pulsa Parar al terminar.');
    r.timers.push(setTimeout(() => { if (r.phase === 'recording' && !r.samples.length) cancel('Este dispositivo no envía datos de movimiento. Usa un móvil con acelerómetro y giroscopio.'); }, 1500));
    r.timers.push(setTimeout(() => finish(false), MAX_RECORDING_SECONDS * 1000));
  };

  const start = async () => {
    const r = rec.current;
    if (r.phase === 'countdown') { cancel(); return; }
    if (r.phase === 'recording') { finish(true); return; }
    unlockAudio();
    if (!(await requestMotion())) { setStatus('Este navegador no da acceso a los sensores de movimiento.'); return; }
    r.type = mode === 'pallof' ? 'pallof' : 'pullups';
    r.side = side;
    go('countdown');
    const countdown = TESTS[r.type].countdown;
    for (let k = 0; k < countdown; k++) r.timers.push(setTimeout(() => setStatus(`Empieza en ${countdown - k}…`), k * 1000));
    r.timers.push(setTimeout(() => { r.timers = []; startRecording(); }, countdown * 1000));
  };

  const busy = phase !== 'idle' || pocketBusy;
  const type = mode === 'pallof' ? 'pallof' : 'pullups';
  const config = TESTS[type];
  const ofType = list.filter((t) => t.type === type);
  return h('div', { class: 'screen' },
    h('p', { class: 'muted', style: { marginTop: 0 } }, 'Mide con los sensores del móvil. Es experimental: compara los resultados con un vídeo antes de fiarte de ellos. Haz cada test solo si puedes hacer el ejercicio con seguridad, y para si notas dolor.'),
    h('div', { class: busy ? 'disabled-row' : '' }, h(ChipRow, { options: [['pullups', 'Dominadas'], ['pallof', 'Pallof'], ['pocket', 'Otros ejercicios']], selected: mode, onSelect: (m) => { if (!busy) { setMode(m); setStatus(''); } } })),
    h('div', { style: { marginTop: '12px' } }, mode === 'pocket' ? h(PocketSection, { user, onBusy: setPocketBusy }) : [
      h('p', { key: 'i', style: { marginTop: 0 } }, config.instructions),
      mode === 'pallof' ? h('div', { key: 's', class: phase !== 'idle' ? 'disabled-row' : '', style: { marginBottom: '12px' } },
        h(ChipRow, { options: [['izquierda', 'Izquierda'], ['derecha', 'Derecha']], selected: side, onSelect: (v) => { if (phase === 'idle') setSide(v); } })) : null,
      h('button', { key: 'b', class: `btn block big${phase === 'recording' ? ' stop' : ''}`, onClick: start }, phase === 'countdown' ? 'Cancelar' : phase === 'recording' ? 'Parar' : 'Empezar'),
      status ? h('p', { key: 'st', style: { fontWeight: phase !== 'idle' ? 700 : 400 } }, status) : null,
    ]),
    h(LiveSensors, null),
    mode !== 'pocket' ? [
      shown && shown.type === type ? h(TestResult, {
        key: 'r', test: shown, canExport: lastRecording?.[0] === shown.id,
        onExport: () => setStatus(exportCsv(shown, lastRecording[1])), onDelete: () => setConfirmDelete(true),
      }) : null,
      h('h2', { key: 'h', class: 'section-header' }, `Tests anteriores · ${config.label}`),
      ofType.length ? null : h('p', { key: 'e', class: 'muted' }, `Aún no hay tests de ${config.label.toLowerCase()} guardados.`),
      h('div', { key: 'l', class: 'stack tight' }, [...ofType].reverse().map((t) => h('button', {
        key: String(t.id), class: `card pad test-row${shown?.id === t.id ? ' selected' : ''}`, onClick: () => setShown(t),
      }, h('div', { class: 'small muted' }, formatTestDate(t.date)), h('strong', null, describeTest(t))))),
    ] : null,
    confirmDelete ? h(ConfirmDialog, {
      title: 'Eliminar test', text: '¿Eliminar este test?', confirm: 'Eliminar', danger: true,
      onClose: () => setConfirmDelete(false),
      onConfirm: async () => {
        setConfirmDelete(false);
        const id = shown?.id;
        setShown(null);
        setStatus('');
        if (id != null) { await deleteTest(user.key, id); setList(loadTests(user.key)); }
      },
    }) : null);
}

function TestResult({ test, canExport, onExport, onDelete }) {
  const side = test.side === 'derecha' ? 'Derecha' : 'Izquierda';
  const reps = Array.isArray(test.reps) ? test.reps.filter((r) => r && typeof r === 'object') : [];
  let items;
  if (isHipPallof(test)) {
    items = [['Lado', side], ['Duración', `${fmt(num(test, 'duration'))} s`], ['Estabilidad', test.label ?? ''], ['Índice de balanceo', `${fmt(num(test, 'score'))}°`],
      ['Inclinación máxima', `${fmt(num(test, 'maxTilt'))}°`], ['Giro máximo', `${fmt(num(test, 'maxYaw'))}°`]];
  } else if (test.type === 'pallof') {
    items = [['Lado', side], ['Duración', `${fmt(num(test, 'duration'))} s`], ['Giro de las manos', `${fmt(num(test, 'rotationRms'))} °/s`], ['Desviación máxima', `${fmt(num(test, 'maxDeviation'))}°`],
      ['Desviación media', `${fmt(num(test, 'deviationRms'))}°`], ['Movimiento lineal', `${fmt(num(test, 'linearRms'), 2)} m/s²`]];
  } else {
    const rom = num(test, 'romMean'); const sd = num(test, 'romSd'); const v = num(test, 'meanVelocity');
    items = [['Repeticiones', String(reps.length)], ['Recorrido medio', rom != null ? `${fmt(rom * 100, 0)} cm` : '—'],
      ['Variación', sd != null ? `± ${fmt(sd * 100, 0)} cm` : '—'], ['Velocidad de subida', v != null ? `${fmt(v, 2)} m/s` : '—']];
  }
  const series = test.series && typeof test.series === 'object' ? test.series : null;
  let chart = null;
  if (series && Array.isArray(series.t)) {
    const t = series.t;
    const isPullups = test.type === 'pullups';
    const value = (series.value ?? []).map((v) => v * (isPullups ? 100 : 1));
    const lines = [{ label: isPullups ? 'Altura (cm)' : isHipPallof(test) ? 'Inclinación de la cadera (°)' : 'Desviación de las manos (°)', values: value, color: ACCENT }];
    if (isHipPallof(test) && Array.isArray(series.yaw)) lines.push({ label: 'Giro de la cadera (°)', values: series.yaw, color: BLUE });
    const markers = isPullups ? reps.map((r) => {
      let index = t.findIndex((x) => x >= r.highTime);
      if (index < 0) index = t.length - 1;
      return [r.highTime, value[index] ?? 0];
    }) : [];
    chart = h('div', { class: 'card pad', style: { marginTop: '10px' } }, h(SeriesChart, { t, lines, markers, beginAtZero: true }));
  }
  return h('div', null,
    h('h2', { class: 'section-header' }, `${testLabel(test)} · ${formatTestDate(test.date)}`),
    h(Stats, { items }),
    chart,
    reps.length ? h('div', { class: 'card pad', style: { marginTop: '10px' } }, reps.map((r, i) => h('div', { key: i },
      `${i + 1}. ${fmt(r.rom * 100, 0)} cm · ${fmt(num(r, 'meanVelocity'), 2)} m/s · ${fmt(r.duration)} s`))) : null,
    h('div', { class: 'row', style: { marginTop: '10px' } },
      canExport ? h('button', { class: 'chip grow', onClick: onExport }, 'Exportar CSV') : null,
      h('button', { class: 'chip danger grow', onClick: onDelete }, 'Eliminar test')));
}
