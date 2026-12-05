// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// App instalable: registra el service worker (funciona sin conexión) y guarda el aviso de
// instalación del navegador para ofrecerlo desde Ajustes.

import { createStore } from './dom.js';

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** { canPrompt: el navegador deja instalar con un botón, installed: ya se usa como app } */
export const install = createStore({ canPrompt: false, installed: standalone() });

let deferred = null;

// Instalada: se pide al navegador que no borre los datos si le falta espacio
const keepData = () => navigator.storage?.persist?.().catch(() => {});

export function setupInstall() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sin service worker: la web funciona igual con conexión */ });
  }
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    install.set({ ...install.get(), canPrompt: true });
  });
  addEventListener('appinstalled', () => {
    deferred = null;
    install.set({ canPrompt: false, installed: true });
    keepData();
  });
  if (standalone()) keepData();
  matchMedia('(display-mode: standalone)').addEventListener?.('change', () => install.set({ ...install.get(), installed: standalone() }));
}

/** Abre el aviso de instalación del navegador. Devuelve true si se instaló. */
export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  install.set({ ...install.get(), canPrompt: false });
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

/** Cómo instalarla a mano en este navegador, si no hay botón. */
export function installHint() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return 'En Safari: botón Compartir → «Añadir a pantalla de inicio».';
  }
  if (/Firefox/.test(ua) && !/Android/.test(ua)) return 'Firefox de ordenador no instala webs como app; usa Chrome, Edge o Safari.';
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return 'En Safari: menú Archivo → «Añadir al Dock».';
  return 'En el menú del navegador (⋮): «Instalar app» o «Añadir a pantalla de inicio».';
}
