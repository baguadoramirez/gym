// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Service worker: guarda la web en el dispositivo para que funcione sin conexión e instalada como
// app. Primero intenta la red (así siempre tienes la última versión) y, si no hay o tarda más de
// 3 s, usa la copia guardada. Solo toca archivos de este mismo sitio; tus datos no pasan por aquí.

const CACHE = 'gymtracker-v1';
const NETWORK_TIMEOUT_MS = 3000;

// Todo lo necesario para abrir la app sin conexión (tests/pwa.test.js comprueba que no falte nada)
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/catalog.json',
  'css/app.css',
  'css/glass.css',
  'icons/app-180.png',
  'icons/app-192.png',
  'icons/app-512.png',
  'icons/icon.svg',
  'js/app.js',
  'js/data/achievements.js',
  'js/data/backup.js',
  'js/data/bodymap.js',
  'js/data/catalog.js',
  'js/data/dashboard.js',
  'js/data/dataformat.js',
  'js/data/draft.js',
  'js/data/format.js',
  'js/data/load.js',
  'js/data/measures.js',
  'js/data/models.js',
  'js/data/progress.js',
  'js/data/records.js',
  'js/data/sensors.js',
  'js/data/sessionimage.js',
  'js/data/store.js',
  'js/data/summary.js',
  'js/data/text.js',
  'js/data/train.js',
  'js/screens/achievements.js',
  'js/screens/history.js',
  'js/screens/home.js',
  'js/screens/measures.js',
  'js/screens/notice.js',
  'js/screens/progress.js',
  'js/screens/recovery.js',
  'js/screens/session.js',
  'js/screens/settings.js',
  'js/screens/shareimage.js',
  'js/screens/summary.js',
  'js/screens/tests/common.js',
  'js/screens/tests/pocket.js',
  'js/screens/tests/tests.js',
  'js/screens/train/dialogs.js',
  'js/screens/train/edit.js',
  'js/screens/train/exercises.js',
  'js/screens/train/finish.js',
  'js/screens/train/parts.js',
  'js/screens/train/quickpanel.js',
  'js/screens/train/sets.js',
  'js/screens/train/start.js',
  'js/screens/train/train.js',
  'js/ui/charts.js',
  'js/ui/components.js',
  'js/ui/dialog.js',
  'js/ui/display.js',
  'js/ui/dom.js',
  'js/ui/feedback.js',
  'js/ui/groups.js',
  'js/ui/icons.js',
  'js/ui/install.js',
  'js/ui/motion.js',
  'js/ui/panels.js',
  'js/ui/resttimer.js',
  'js/ui/router.js',
  'js/ui/sessionimage.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gymtracker-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function fromCache(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, { ignoreSearch: true }))
    ?? (request.mode === 'navigate' ? cache.match('index.html') : undefined);
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok && response.type === 'basic') cache.put(request, response.clone());
    return response;
  });
  network.catch(() => {}); // si gana la copia guardada y luego falla la red, no es un error
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    // Si la red tarda, la copia guardada; la respuesta de la red, cuando llegue, actualiza la copia
    const quick = await Promise.race([network, timeout]);
    if (quick) return quick;
    return (await fromCache(request)) ?? await network;
  } catch {
    const cached = await fromCache(request);
    if (cached) return cached;
    throw new Error('Sin conexión y sin copia guardada');
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(request));
});
