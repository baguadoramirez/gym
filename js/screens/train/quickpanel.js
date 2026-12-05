// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Panel de entreno rápido (desde la derecha): cuenta atrás, acciones de ejercicio y de sesión y la
// técnica del ejercicio actual. Se abre deslizando desde el borde derecho, con la pestaña o con el cronómetro;
// se cierra tocando fuera, deslizando hacia la derecha o con Escape.

import { h, useEffect, useRef } from '../../ui/dom.js';
import { Icon } from '../../ui/icons.js';
import { closePanels, openQuick } from '../../ui/panels.js';
import { RestTimerPanel } from '../../ui/resttimer.js';

/** Borde derecho: deslizar hacia la izquierda (o tocar la pestaña) abre el panel. */
export function QuickPanelEdge() {
  const start = useRef(null);
  return h('div', {
    class: 'quick-edge',
    onTouchStart: (e) => { start.current = e.touches[0].clientX; },
    onTouchMove: (e) => {
      if (start.current !== null && e.touches[0].clientX - start.current < -30) { start.current = null; openQuick(); }
    },
    onTouchEnd: () => { start.current = null; },
  }, h('button', { class: 'quick-tab', onClick: openQuick, 'aria-label': 'Abrir el panel de entreno rápido' }, '‹'));
}

const PanelAction = ({ icon, label, enabled = true, danger = false, onClick }) =>
  h('button', { class: `panel-action${danger ? ' danger' : ''}`, disabled: !enabled, onClick, 'aria-label': label },
    h('span', { class: 'ico' }, h(Icon, { name: icon, size: 24 })), h('span', null, label));

export function QuickPanel({ exercise, template, exerciseCount, onAdd, onSwap, onOrder, onDelete, onChangeRoutine, onSaveRoutine, discardLabel, onDiscard }) {
  const start = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') closePanels(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const act = (fn) => () => { closePanels(); fn(); };
  const technique = template ? [['Cómo hacerlo', template.howTo], ['Evita', template.avoid], ['Trucos', template.tips]].filter(([, t]) => t.trim()) : [];
  return h('div', null,
    h('div', { class: 'scrim', onClick: closePanels }),
    h('aside', {
      class: 'drawer right quick-panel', 'aria-label': 'Panel de entreno rápido',
      onTouchStart: (e) => { start.current = e.touches[0].clientX; },
      onTouchMove: (e) => { if (start.current !== null && e.touches[0].clientX - start.current > 40) { start.current = null; closePanels(); } },
    },
    h('h3', { class: 'panel-title' }, 'CUENTA ATRÁS'),
    h(RestTimerPanel, null),
    h('hr'),
    h('h3', { class: 'panel-title' }, 'EJERCICIOS'),
    h('div', { class: 'panel-actions' },
      h(PanelAction, { icon: 'plus', label: 'Añadir', onClick: act(onAdd) }),
      h(PanelAction, { icon: 'swap', label: 'Cambiar', enabled: !!exercise, onClick: act(onSwap) }),
      h(PanelAction, { icon: 'sort', label: 'Ordenar', enabled: exerciseCount > 1, onClick: act(onOrder) }),
      h(PanelAction, { icon: 'close', label: 'Eliminar', enabled: !!exercise, danger: true, onClick: act(onDelete) })),
    h('hr'),
    h('h3', { class: 'panel-title' }, 'SESIÓN'),
    onChangeRoutine || onSaveRoutine ? h('div', { class: 'row' },
      onChangeRoutine ? h('button', { class: 'chip grow', onClick: act(onChangeRoutine) }, '⇆ Cambiar rutina') : null,
      onSaveRoutine ? h('button', { class: 'chip grow', onClick: act(onSaveRoutine) }, '☆ Guardar rutina') : null) : null,
    h('button', { class: 'chip danger block-chip', onClick: act(onDiscard) }, `✕ ${discardLabel}`),
    technique.length ? [
      h('hr', { key: 'hr' }),
      h('details', { key: 'tech', class: 'tile foldable' },
        h('summary', null, `Técnica · ${exercise.name}`),
        technique.map(([title, html]) => h('div', { key: title, class: 'technique-part' }, h('strong', null, title), h('p', { html })))),
    ] : null));
}
