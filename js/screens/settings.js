// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Ajustes: usuario, copia de seguridad (importar y exportar), pantalla y acerca de.

import { h, useRef, useState, useStore } from '../ui/dom.js';
import { Card, ChipRow, toast } from '../ui/components.js';
import { CARD_EDGES, FONT_MAX, FONT_MIN, display, setCardEdge, setFontScale, setGlass, setTheme } from '../ui/display.js';
import { appState, backupText, createUser, hasData, importBackup, selectUser } from '../data/store.js';
import { formatNumber } from '../data/text.js';
import { install, installHint, promptInstall } from '../ui/install.js';
import { NoticeText } from './notice.js';

function download(name, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');

function NewUser() {
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const create = async (e) => {
    e.preventDefault();
    const result = await createUser(name);
    setError(result);
    if (!result) { toast(`Usuario «${name.trim()}» creado.`); setName(''); }
  };
  return h('form', { class: 'row new-user', onSubmit: create },
    h('input', { class: 'field grow', value: name, maxlength: 30, placeholder: 'Nombre', 'aria-label': 'Nombre del usuario nuevo', onInput: (e) => setName(e.target.value) }),
    h('button', { class: 'chip active', type: 'submit', disabled: !name.trim() }, 'Crear usuario'),
    error ? h('p', { class: 'warn small' }, error) : null);
}

/** Interruptor con título y explicación. */
const Switch = ({ title, text, checked, onChange }) => h('label', { class: 'switch-row' },
  h('div', { class: 'grow' }, h('div', { style: { fontWeight: 700 } }, title), h('div', { class: 'small muted' }, text)),
  h('input', { type: 'checkbox', role: 'switch', checked, onChange: (e) => onChange(e.target.checked) }));

function InstallApp() {
  const state = useStore(install);
  if (state.installed) return h('p', { class: 'muted', style: { margin: 0 } }, 'Ya la estás usando como app. Funciona también sin conexión.');
  return h('div', null,
    h('p', { class: 'muted', style: { marginTop: 0 } }, 'Instálala para abrirla desde el icono, a pantalla completa y sin conexión. Tus datos siguen solo en este dispositivo.'),
    state.canPrompt
      ? h('button', { class: 'chip active', onClick: async () => { if (await promptInstall()) toast('App instalada.'); } }, 'Instalar')
      : h('p', { class: 'small muted', style: { marginBottom: 0 } }, installHint()));
}

function Section({ title, open = false, children }) {
  return h('details', { class: 'setting', open: open || null }, h('summary', null, title), h(Card, null, children));
}

export function SettingsScreen() {
  const state = useStore(appState);
  const prefs = useStore(display);
  const file = useRef();
  const users = state.data?.users ?? [];

  async function onFile(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (hasData() && !confirm('Se sustituirán los datos de este navegador por los de la copia. ¿Seguir?')) return;
    const error = await importBackup(await f.text());
    toast(error ?? 'Copia importada.');
  }

  return h('div', { class: 'screen' },
    h(Section, { title: 'Usuario', open: !users.length && hasData() },
      users.length > 1 ? h(ChipRow, { options: users.map((u) => [u.key, u.name]), selected: state.userKey, onSelect: selectUser }) : null,
      users.length === 1 ? h('p', { class: 'muted', style: { marginTop: 0 } }, users[0].name) : null,
      h(NewUser, null)),
    h(Section, { title: 'Copia de seguridad', open: !hasData() },
      h('p', { class: 'muted', style: { marginTop: 0 } }, 'Tus datos se guardan solo en este navegador. Exporta copias de vez en cuando: si borras los datos del navegador, se pierden.'),
      state.data?.createdAt ? h('p', { class: 'small muted' }, `Datos actualizados el ${new Date(state.data.createdAt).toLocaleString('es-ES')}`) : null,
      h('div', { class: 'chip-row' },
        h('button', { class: 'chip active', onClick: () => file.current?.click() }, 'Importar copia'),
        h('button', { class: 'chip', disabled: !hasData(), onClick: () => download(`copia_gymtracker_${stamp()}.json`, backupText()) }, 'Exportar copia')),
      h('input', { type: 'file', accept: 'application/json,.json', ref: file, style: { display: 'none' }, onChange: onFile })),
    h(Section, { title: 'Pantalla' },
      h('div', { style: { fontWeight: 700, marginBottom: '6px' } }, 'Tema'),
      h(ChipRow, { options: [['dark', 'Oscuro'], ['light', 'Claro'], ['system', 'Sistema']], selected: prefs.theme, onSelect: setTheme }),
      h('div', { style: { fontWeight: 700, margin: '14px 0 6px' } }, 'Tamaño de letra'),
      h('div', { class: 'row' },
        h('button', { class: 'chip', style: { width: '48px' }, disabled: prefs.fontScale <= FONT_MIN, onClick: () => setFontScale(prefs.fontScale - 0.05), 'aria-label': 'Letra más pequeña' }, '−'),
        h('strong', { class: 'grow', style: { textAlign: 'center' } }, `${formatNumber(prefs.fontScale * 100, 0)} %`),
        h('button', { class: 'chip', style: { width: '48px' }, disabled: prefs.fontScale >= FONT_MAX, onClick: () => setFontScale(prefs.fontScale + 0.05), 'aria-label': 'Letra más grande' }, '+')),
      h('div', { style: { marginTop: '16px' } }, h(Switch, {
        title: 'Estilo cristal (experimental)', checked: prefs.glass, onChange: setGlass,
        text: 'Cristal en tarjetas, barras y menú. Si el sistema pide reducir la transparencia, se usa el estilo clásico.',
      })),
      prefs.glass ? h('label', { class: 'field-label', style: { marginTop: '12px' } }, 'Borde de las tarjetas',
        h('select', { class: 'field block', value: prefs.cardEdge, onChange: (e) => setCardEdge(e.target.value) },
          CARD_EDGES.map(([k, label]) => h('option', { key: k, value: k, selected: k === prefs.cardEdge }, label)))) : null),
    h(Section, { title: 'Instalar como app' }, h(InstallApp, null)),
    h(Section, { title: 'Acerca de' },
      h('p', { style: { marginTop: 0 } }, h('strong', null, 'GymTracker'), ' — registro de entrenamientos. Funciona sin servidor: nada sale de tu navegador.'),
      h('p', { class: 'small muted' }, 'Código con licencia GPL-3.0-or-later. El mapa muscular, el catálogo de ejercicios y sus notas de técnica se hicieron para este proyecto.'),
      h('h3', { class: 'label spaced-top' }, 'Aviso de salud'),
      h(NoticeText, null)));
}
