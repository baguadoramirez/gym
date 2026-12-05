// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// 3. Valoración (sensaciones, cansancio, peso, dolor y comentario) y 4. Guardada.

import { ImagePreview, share, useSessionImage } from '../shareimage.js';
import { h } from '../../ui/dom.js';
import { Hint, Label, Segment } from './parts.js';

/** Escala 0–10; sin valorar sale en gris con "—" (tocar o deslizar la valora). */
function ScaleSlider({ title, value, low, high, onChange }) {
  const set = (e) => onChange(Number(e.target.value));
  return h('div', null,
    h(Label, null, title),
    h('div', { class: 'card pad' },
      h('div', { class: 'row' },
        h('span', { class: `scale-value${value == null ? ' unset' : ''}` }, value ?? '—'),
        h('span', { class: 'muted bold' }, value != null ? 'de 10' : 'Sin valorar: desliza o toca')),
      h('input', { type: 'range', min: 0, max: 10, step: 1, value: value ?? 5, class: `scale${value == null ? ' unset' : ''}`, 'aria-label': title, onInput: set, onClick: set }),
      h('div', { class: 'row small muted' }, h('span', { class: 'grow' }, `0 · ${low}`), h('span', null, `${high} · 10`))));
}

export function RatingStep({ draft, update, error, onBack, onSave, saveLabel = 'Guardar sesión', saving = false }) {
  const field = (key) => (e) => { const v = e.target.value; update((d) => ({ ...d, [key]: v })); };
  return h('div', { class: 'train-rating' },
    h('div', { class: 'screen stack' },
      h(ScaleSlider, { title: 'Sensaciones del entrenamiento', value: draft.general, low: 'Muy mal', high: 'Excelente', onChange: (v) => update((d) => ({ ...d, general: v })) }),
      h(ScaleSlider, { title: 'Cansancio percibido', value: draft.tiredness, low: 'Fresco', high: 'Agotado', onChange: (v) => update((d) => ({ ...d, tiredness: v })) }),
      h('div', null,
        h(Label, null, 'Peso corporal'),
        h('div', { class: 'card pad row' },
          h('input', {
            class: 'field body-weight', inputmode: 'decimal', placeholder: '—', value: draft.bodyWeight, 'aria-label': 'Peso corporal en kg',
            onInput: (e) => { const v = e.target.value.replace(/[^\d,.]/g, '').slice(0, 6); e.target.value = v; update((d) => ({ ...d, bodyWeight: v })); },
          }),
          h('span', { class: 'muted' }, 'kg · opcional'))),
      h('div', null,
        h(Label, null, '¿Dolor en algún músculo?'),
        h('div', { class: 'segments' },
          h(Segment, { label: 'No', active: !draft.pain, onClick: () => update((d) => ({ ...d, pain: false })) }),
          h(Segment, { label: 'Sí', active: draft.pain, onClick: () => update((d) => ({ ...d, pain: true })) })),
        draft.pain ? h('div', { class: 'stack' },
          h('label', { class: 'field-label' }, 'Zona del dolor', h('input', { class: 'field block', value: draft.painZone, onInput: field('painZone') })),
          h('div', { class: 'small muted' }, '¿Algún ejercicio responsable?'),
          h('div', { class: 'wrap' }, [...new Set(draft.exercises.map((e) => e.name))].map((name) => h(Segment, {
            key: name, label: name, active: draft.painExercise === name,
            onClick: () => update((d) => ({ ...d, painExercise: d.painExercise === name ? '' : name })),
          })))) : null),
      h('label', { class: 'field-label' }, 'Comentario de la sesión', h('textarea', { class: 'field block', rows: 3, value: draft.comment, onInput: field('comment') })),
      error ? h('p', { class: 'warn', role: 'alert' }, error) : null,
      h('button', { class: 'btn block big', disabled: saving, onClick: onSave }, saveLabel),
      h(Hint, null, 'Se guarda en este navegador. Descarga una copia en Ajustes de vez en cuando.')),
    h('nav', { class: 'pager' }, h('button', { class: 'btn outlined grow', onClick: onBack }, '← Ejercicios'), h('span', { class: 'grow' })));
}

export function DoneStep({ user, savedKey, onOpen, onRating, onNew }) {
  const image = useSessionImage(user, savedKey);
  return h('div', { class: 'screen done-step' },
    h('h2', { class: 'done-title' }, '✓ Sesión guardada'),
    h('p', { class: 'muted' }, 'Está en tu historial, en este navegador.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn outlined grow', onClick: onRating }, 'Cambiar la valoración'),
      h('button', { class: 'btn outlined grow', onClick: onOpen }, 'Ver la sesión')),
    h('div', { class: 'row' },
      h('button', { class: 'btn outlined grow', disabled: !image, onClick: () => share(image) }, 'Compartir imagen'),
      h('button', { class: 'btn grow', onClick: onNew }, 'Nueva sesión')),
    h(ImagePreview, { image }));
}
