// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Tabla de series (las casillas se rellenan con el teclado compacto) y el teclado.

import { h, useRef, useState } from '../../ui/dom.js';
import { Icon } from '../../ui/icons.js';
import { useTicker } from '../../ui/resttimer.js';
import { ExerciseType } from '../../data/models.js';
import { isRecord } from '../../data/records.js';
import { nextTarget, pressKey, setFields } from '../../data/train.js';

const number = (v) => { const t = v.trim().replace(',', '.'); return t === '' || !Number.isFinite(Number(t)) ? null : Number(t); };
const replaceSet = (e, i, fn) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? fn(s) : s)) });

/**
 * [hold]: serie isométrica en cuenta atrás ({ setIndex, startedAt, seconds }); [target]: casilla
 * elegida para el teclado ({ exerciseId, set, field }).
 */
export function SetsTable({ exercise, hold, onHold, change, bests, bodyWeight, target, onTarget }) {
  const strength = exercise.type === ExerciseType.STRENGTH;
  const isometric = exercise.type === ExerciseType.ISOMETRIC;
  const fields = setFields(exercise);
  const hasDrops = exercise.sets.some((s) => s.drop);
  useTicker(!!hold, 200);
  const columns = [hasDrops ? '22px' : null, ...fields.map(() => 'minmax(0, 1fr)'), strength || isometric ? '44px' : null, '44px'].filter(Boolean).join(' ');
  const grid = { gridTemplateColumns: columns };

  return h('div', { class: 'sets' },
    h('div', { class: 'sets-row head', style: grid },
      hasDrops ? h('span') : null,
      fields.map((f) => h('span', { key: f.key }, f.label.toUpperCase())),
      strength ? h('span', null, 'FALLO') : isometric ? h('span') : null,
      h('span')),
    exercise.sets.map((set, i) => {
      const record = isRecord(bests, exercise.type, number(set.weight), number(set.reps), number(set.seconds), bodyWeight);
      const running = hold?.setIndex === i;
      return h('div', { key: i, class: `sets-row${record ? ' record' : ''}`, style: grid, 'aria-label': record ? `Serie ${i + 1}: récord personal` : null },
        hasDrops ? (set.drop
          ? h('button', { class: 'drop-mark', 'aria-label': 'Quitar dropset', onClick: () => change((e) => replaceSet(e, i, (s) => ({ ...s, drop: false }))) }, '↳')
          : h('span')) : null,
        fields.map((field, f) => {
          const live = running && field.key === 'seconds';
          const selected = target?.exerciseId === exercise.id && target.set === i && target.field === f;
          const value = live ? String(Math.max(0, Math.ceil((hold.startedAt + hold.seconds * 1000 - Date.now()) / 1000))) : set[field.key];
          const hint = !value && field.key === 'rir' ? '0' : '';
          return h('button', {
            key: field.key, class: `cell${selected ? ' selected' : ''}${value ? '' : ' empty'}`, disabled: live,
            'aria-label': `${field.label}, serie ${i + 1}: ${value || 'vacío'}`, 'aria-pressed': selected ? 'true' : 'false',
            onClick: () => onTarget(selected ? null : { exerciseId: exercise.id, set: i, field: f }),
          }, value || hint);
        }),
        strength ? h('button', {
          class: `fail-box${set.failure ? ' on' : ''}`, 'aria-label': `Fallo en la serie ${i + 1}: ${set.failure ? 'sí' : 'no'}`, 'aria-pressed': set.failure ? 'true' : 'false',
          onClick: () => change((e) => replaceSet(e, i, (s) => ({ ...s, failure: !s.failure }))),
        }, set.failure ? '✓' : '') : null,
        isometric ? (() => {
          const canStart = running || (parseInt(set.seconds, 10) || 0) > 0;
          return h('button', {
            class: `play${running ? ' on' : ''}`, disabled: !canStart,
            'aria-label': running ? 'Parar la cuenta atrás' : `Cuenta atrás de la serie ${i + 1}`, onClick: () => onHold(i),
          }, h(Icon, { name: running ? 'stop' : 'play', size: 20 }));
        })() : null,
        h('button', {
          class: 'remove', 'aria-label': `Quitar la serie ${i + 1}`,
          onClick: () => {
            // Si se está cronometrando una serie, se para antes (los índices cambian al borrar)
            if (hold) onHold(hold.setIndex);
            onTarget(null);
            change((e) => ({ ...e, sets: e.sets.filter((_, j) => j !== i) }));
          },
        }, '−'));
    }));
}

export const KEY_HEIGHT = { default: 46, min: 34, max: 84 };

/**
 * Teclado compacto para las series: cifras, coma (si el campo admite decimales) y borrar. La
 * primera tecla sustituye el valor; "Sig." pasa a la casilla siguiente (y a la siguiente serie).
 * El asa de arriba cambia el alto de las teclas (se recuerda).
 */
export function CompactKeypad({ exercise, target, onTarget, change }) {
  const fields = setFields(exercise);
  const field = fields[target.field];
  const set = exercise.sets[target.set];
  // Al llegar a una casilla, la primera tecla sustituye lo que había (el teclado se crea de nuevo
  // en cada casilla: key)
  const [fresh, setFresh] = useState(true);
  const [keyHeight, setKeyHeight] = useState(() => Number(localStorage.getItem('keyHeight')) || KEY_HEIGHT.default);
  const drag = useRef(null);
  if (!field || !set) {
    queueMicrotask(() => onTarget(null)); // la casilla ya no existe (se borró la serie)
    return null;
  }
  const press = (key) => {
    const value = pressKey(set[field.key], key, fresh, field.decimal);
    setFresh(false);
    if (value !== null) change((e) => replaceSet(e, target.set, (s) => ({ ...s, [field.key]: value })));
  };
  const resize = (delta) => setKeyHeight((v) => Math.min(KEY_HEIGHT.max, Math.max(KEY_HEIGHT.min, v + delta)));
  const save = () => localStorage.setItem('keyHeight', String(Math.round(keyHeight)));
  const key = (label, opts = {}) => h('button', {
    key: label, class: `key${opts.accent ? ' accent' : ''}${opts.muted ? ' muted-key' : ''}${opts.wide ? ' wide' : ''}`,
    disabled: opts.disabled, 'aria-label': label === '⌫' ? 'Borrar' : label === 'C' ? 'Vaciar' : label,
    onClick: opts.onClick ?? (() => press(label)),
  }, label);
  const next = () => onTarget(nextTarget(target, fields.length, exercise.sets.length));

  return h('div', { class: 'keypad', style: { '--key-height': `${keyHeight}px` } },
    h('div', {
      class: 'keypad-handle', role: 'slider', tabindex: 0, 'aria-label': 'Tamaño del teclado', 'aria-valuenow': Math.round(keyHeight),
      'aria-valuemin': KEY_HEIGHT.min, 'aria-valuemax': KEY_HEIGHT.max,
      onKeyDown: (e) => { if (e.key === 'ArrowUp') { resize(6); save(); } if (e.key === 'ArrowDown') { resize(-6); save(); } },
      onPointerDown: (e) => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); },
      onPointerMove: (e) => {
        if (drag.current === null) return;
        resize(-(e.clientY - drag.current) / 4); // 4 filas: el arrastre se reparte
        drag.current = e.clientY;
      },
      onPointerUp: () => { drag.current = null; save(); },
      onPointerCancel: () => { drag.current = null; save(); },
    }, h('i')),
    h('div', { class: 'keypad-label' }, `Serie ${target.set + 1} · ${field.label}`),
    h('div', { class: 'keys' },
      key('1'), key('2'), key('3'), key('⌫', { muted: true }),
      key('4'), key('5'), key('6'), key('C', { muted: true }),
      key('7'), key('8'), key('9'), key('Sig. ↵', { accent: true, onClick: next }),
      key(',', { disabled: !field.decimal }), key('0', { wide: true }), key('OK', { accent: true, onClick: () => onTarget(null) })));
}
