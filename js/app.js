// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Raíz de la app: barra superior, menú lateral y la pantalla de cada sección.

import { h, render, useState, useStore, useEffect } from './ui/dom.js';
import { Icon } from './ui/icons.js';
import { Toast } from './ui/components.js';
import { apply, display } from './ui/display.js';
import { back, navigate, route } from './ui/router.js';
import { appState, currentUser, hasData, load } from './data/store.js';
import { NoticeGate, noticeAccepted } from './screens/notice.js';
import { HomeScreen } from './screens/home.js';
import { HistoryScreen } from './screens/history.js';
import { SessionActions, SessionScreen } from './screens/session.js';
import { TrainScreen } from './screens/train/train.js';
import { EditSessionScreen } from './screens/train/edit.js';
import { closePanels, openDrawer, panels } from './ui/panels.js';
import { RestTimerButton } from './ui/resttimer.js';
import { SettingsScreen } from './screens/settings.js';
import { ProgressScreen } from './screens/progress.js';
import { SummaryScreen } from './screens/summary.js';
import { MeasuresScreen } from './screens/measures.js';
import { AchievementBanner, AchievementsScreen } from './screens/achievements.js';
import { RecoveryScreen } from './screens/recovery.js';
import { TestsScreen } from './screens/tests/tests.js';
import { setupInstall } from './ui/install.js';

export const SECTIONS = [
  ['inicio', 'Inicio', 'home'], ['entrenar', 'Entrenar', 'dumbbell'], ['historial', 'Historial', 'calendar'], ['progreso', 'Progreso', 'progress'],
  ['resumen', 'Resumen', 'summary'], ['medidas', 'Medidas', 'ruler'], ['recuperacion', 'Recuperación', 'battery'],
  ['logros', 'Logros', 'trophy'], ['tests', 'Tests', 'sensor'], ['ajustes', 'Ajustes', 'gear'],
];

function Drawer({ current, user, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  return h('div', null,
    h('div', { class: 'scrim', onClick: onClose }),
    h('nav', { class: 'drawer', 'aria-label': 'Secciones' },
      h('h2', null, 'GymTracker'),
      user ? h('div', { class: 'who' }, user.name) : null,
      h('hr'),
      SECTIONS.map(([id, label, icon]) => h('button', {
        key: id, class: `nav-item${current === id ? ' active' : ''}`, 'aria-current': current === id ? 'page' : null,
        onClick: () => { onClose(); navigate(id); },
      }, h('span', { class: 'ico' }, h(Icon, { name: icon, size: 22 })), label))));
}

function App() {
  const state = useStore(appState);
  const r = useStore(route);
  const ui = useStore(panels);
  const [accepted, setAccepted] = useState(noticeAccepted);
  const user = currentUser(state);
  const detail = r.section === 'sesion' || r.section === 'editar';
  const title = r.section === 'sesion' ? 'Sesión' : r.section === 'editar' ? 'Editar sesión' : SECTIONS.find(([id]) => id === r.section)?.[1] ?? 'GymTracker';
  useEffect(() => { document.title = `${title} · GymTracker`; window.scrollTo(0, 0); }, [r.section, r.args.join('/')]);

  // Primera vez (sin datos en este navegador): aviso de salud que hay que aceptar
  if (state.loaded && !accepted && !hasData()) return h('div', null, h('main', null, h(NoticeGate, { onAccept: () => setAccepted(true) })), h(Toast, null));

  let screen;
  if (!state.loaded) screen = h('div', { class: 'screen muted' }, 'Cargando…');
  else if (r.section === 'inicio') screen = h(HomeScreen, { user });
  else if (r.section === 'historial') screen = h(HistoryScreen, { user });
  else if (r.section === 'sesion') screen = h(SessionScreen, { user, sessionKey: r.args[0], catalog: state.catalog });
  else if (r.section === 'entrenar') screen = h(TrainScreen, { user, catalog: state.catalog });
  else if (r.section === 'editar') screen = h(EditSessionScreen, { key: r.args[0], user, sessionKey: r.args[0], catalog: state.catalog });
  else if (r.section === 'progreso') screen = h(ProgressScreen, { user });
  else if (r.section === 'resumen') screen = h(SummaryScreen, { user });
  else if (r.section === 'medidas') screen = h(MeasuresScreen, { user });
  else if (r.section === 'logros') screen = h(AchievementsScreen, { user });
  else if (r.section === 'recuperacion') screen = h(RecoveryScreen, { user });
  else if (r.section === 'tests') screen = h(TestsScreen, { user });
  else if (r.section === 'ajustes') screen = h(SettingsScreen, null);
  else screen = h('div', { class: 'screen' }, h('p', { class: 'muted' }, 'Esta sección no existe.'), h('button', { class: 'btn', onClick: () => navigate('inicio') }, 'Ir a Inicio'));

  return h('div', null,
    h('header', { class: 'topbar' },
      detail ? h('button', { class: 'icon-btn', onClick: back, 'aria-label': 'Volver' }, h(Icon, { name: 'back' }))
        : h('button', { class: 'icon-btn', onClick: openDrawer, 'aria-label': 'Abrir el menú' }, h(Icon, { name: 'menu' })),
      h('h1', null, title),
      r.section === 'sesion' ? h(SessionActions, { user, sessionKey: r.args[0] }) : null,
      ui.inExercises && r.section === 'entrenar' ? h(RestTimerButton, null) : null),
    h('main', { key: r.section }, screen),
    ui.drawer ? h(Drawer, { current: r.section, user, onClose: closePanels }) : null,
    h(AchievementBanner, null),
    h(Toast, null));
}

apply(display.get());
setupInstall();
render(h(App, null), document.getElementById('app'));
load();
