// sw.js — CertPrep Studio Offline-Ready Service Worker
const CACHE_NAME = 'certprep-studio-v19';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css?v=19',
  './js/seedData.js?v=19',
  './js/utils.js?v=19',
  './js/store.js?v=19',
  './js/cloudSync.js?v=19',
  './js/reminder.js?v=19',
  './js/udemyParser.js?v=19',
  './js/podcast.js?v=19',
  './js/timer.js?v=19',
  './js/views/dashboard.js?v=19',
  './js/views/schedule.js?v=19',
  './js/views/dumps.js?v=19',
  './js/views/wrongNotes.js?v=19',
  './js/views/flashcards.js?v=19',
  './js/views/podcast.js?v=19',
  './js/modals.js?v=19',
  './js/app.js?v=19',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-64.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(APP_SHELL_ASSETS.map((asset) => new Request(asset, { cache: 'no-cache' })))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with HTTP cache bypass so GitHub Pages updates apply immediately while staying offline-capable
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./index.html');
    })
  );
});
