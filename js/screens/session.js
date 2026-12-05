// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Detalle de una sesión: cada ejercicio con sus series, técnica y sensaciones.

import { h, useState } from '../ui/dom.js';
import { Icon } from '../ui/icons.js';
import { ConfirmDialog } from '../ui/dialog.js';
import { back, navigate } from '../ui/router.js';
import { toast } from '../ui/components.js';
import { deleteSession, loadDraft, repeatSession } from '../data/store.js';
import { Card, SectionHeader } from '../ui/components.js';
import { GroupIcon } from '../ui/groups.js';
import { formatSet, loadModeLabel } from '../data/format.js';
import { ShareImageDialog } from './shareimage.js';
import { routineLabel, volumeKg, workSets } from '../data/models.js';
import { formatDayFull, formatNumber, formatVolume } from '../data/text.js';

function Technique({ template }) {
  const parts = [['Cómo hacerlo', template.howTo], ['Evita', template.avoid], ['Trucos', template.tips]].filter(([, t]) => t.trim());
  if (!parts.length) return null;
  return h('details', { class: 'technique' }, h('summary', null, 'Técnica'),
    parts.map(([title, html]) => [h('h4', { key: `t${title}` }, title), h('p', { key: `p${title}`, html })]));
}

const InfoRow = ({ label, value }) => h('div', { class: 'info-row' }, h('span', null, label), h('strong', null, value));

export function SessionScreen({ user, sessionKey, catalog }) {
  const session = user?.sessions.find((s) => s.key === sessionKey);
  if (!session) return h('div', { class: 'screen' }, h('p', { class: 'muted' }, 'No se encontró la sesión.'));
  const volume = volumeKg(session);
  const s = session.sensations;
  return h('div', { class: 'screen' },
    h('h1', { style: { margin: '0 0 2px', fontSize: '1.5rem' } }, formatDayFull(session.date)),
    routineLabel(session) ? h('div', { class: 'routine', style: { fontSize: '1.05rem' } }, routineLabel(session)) : null,
    h('div', { class: 'wrap', style: { margin: '10px 0 14px' } },
      h('span', { class: 'tag' }, `${session.exercises.length} ${session.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}`),
      h('span', { class: 'tag' }, `${workSets(session)} series`),
      volume > 0 ? h('span', { class: 'tag' }, formatVolume(volume)) : null),
    h('div', { class: 'stack' }, session.exercises.map((e, i) => {
      const template = catalog.template(e.name);
      const meta = [template ? [template.muscle, template.section].filter(Boolean).join(' – ') : e.muscle, loadModeLabel(e.loadMode), e.warmup ? 'Calentamiento' : ''].filter(Boolean);
      return h(Card, { key: `e${i}` },
        h('div', { class: 'row' }, h(GroupIcon, { group: e.group, size: 22 }), h('strong', { style: { fontSize: '1.05rem', color: e.warmup ? 'var(--on-surface-variant)' : null } }, e.name)),
        meta.length ? h('div', { class: 'small muted' }, meta.join(' · ')) : null,
        h('div', { style: { marginTop: '8px' } },
          e.sets.length === 0 ? h('div', { class: 'muted' }, 'Sin series') : null,
          e.sets.map((set, k) => h('div', { class: `set-line${set.failure ? ' failure' : ''}`, key: `s${k}` }, h('span', { class: 'n' }, `${k + 1}.`), h('strong', null, formatSet(set, e))))),
        e.notes ? h('p', { class: 'muted', style: { fontStyle: 'italic', margin: '6px 0 0' } }, `“${e.notes}”`) : null,
        template ? h(Technique, { template }) : null);
    })),
    h(SectionHeader, null, 'Sensaciones'),
    h(Card, null,
      h(InfoRow, { label: 'General', value: s.general != null ? `${s.general}/10` : '—' }),
      h(InfoRow, { label: 'Cansancio', value: s.tiredness != null ? `${s.tiredness}/10` : '—' }),
      h(InfoRow, { label: 'Dolor', value: s.pain ? ['Sí', s.painZone].filter(Boolean).join(' · ') : 'No' }),
      s.bodyWeight != null ? h(InfoRow, { label: 'Peso corporal', value: `${formatNumber(s.bodyWeight)} kg` }) : null,
      s.comment ? h('p', { style: { fontStyle: 'italic', margin: '8px 0 0' } }, `“${s.comment}”`) : null));
}

/** Barra superior del detalle: Editar y ⋮ (Repetir hoy, Eliminar sesión). */
export function SessionActions({ user, sessionKey }) {
  const [menu, setMenu] = useState(false);
  const [ask, setAsk] = useState(null); // 'repetir' | 'eliminar' | 'imagen'
  const session = user?.sessions.find((s) => s.key === sessionKey);
  if (!session) return null;
  const repeat = async () => {
    const error = await repeatSession(user.key, user.name, sessionKey);
    if (error) toast(error); else navigate('entrenar');
  };
  return h('div', { class: 'row topbar-actions' },
    h('button', { class: 'text-btn', onClick: () => navigate('editar', sessionKey) }, 'Editar'),
    h('div', { class: 'menu-anchor' },
      h('button', { class: 'icon-btn', 'aria-label': 'Más acciones de la sesión', 'aria-expanded': menu ? 'true' : 'false', onClick: () => setMenu(!menu) }, h(Icon, { name: 'more' })),
      menu ? [
        h('div', { key: 's', class: 'menu-scrim', onClick: () => setMenu(false) }),
        h('div', { key: 'm', class: 'menu', role: 'menu' },
          h('button', { role: 'menuitem', onClick: () => { setMenu(false); setAsk('imagen'); } }, 'Compartir imagen'),
          h('button', { role: 'menuitem', onClick: async () => { setMenu(false); if (await loadDraft(user.key)) setAsk('repetir'); else repeat(); } }, 'Repetir hoy'),
          h('button', { role: 'menuitem', class: 'danger', onClick: () => { setMenu(false); setAsk('eliminar'); } }, 'Eliminar sesión')),
      ] : null),
    ask === 'imagen' ? h(ShareImageDialog, { user, sessionKey, onClose: () => setAsk(null) }) : null,
    ask === 'repetir' ? h(ConfirmDialog, {
      title: 'Repetir sesión', text: 'Tienes una sesión en curso en Entrenar. ¿Sustituirla por esta?', confirm: 'Sustituir',
      onClose: () => setAsk(null), onConfirm: repeat,
    }) : null,
    ask === 'eliminar' ? h(ConfirmDialog, {
      title: 'Eliminar sesión', text: `¿Eliminar completamente la sesión del ${formatDayFull(session.date)}? Si quieres conservarla, exporta antes una copia en Ajustes.`,
      confirm: 'Eliminar', danger: true, onClose: () => setAsk(null),
      onConfirm: async () => { const error = await deleteSession(user.key, sessionKey); if (error) toast(error); else { toast('Sesión eliminada.'); back(); } },
    }) : null);
}
