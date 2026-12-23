/*
 * Thrash Image Tools: service worker. Keeps a copy of the app for offline use.
 * Files come from the network first, so a new version is used at once.
 * Your images are never stored here.
 * Copyright (C) 2026 Muhammad Zaini. SPDX-License-Identifier: GPL-3.0-or-later
 */
const APP = 'thrash-images-app';
const FILES = [
  './',
  'favicon.svg',
  'icon-192.png',
  'icon-512.png',
  'manifest.json',
  'css/shell.css',
  'js/vendor/jszip.min.js',
  'js/core.js',
  'js/file-handler.js',
  'js/image-processor.js',
  'js/cropper.js',
  'js/favicon-generator.js',
  'js/zip-handler.js',
  'js/app.js',
  'js/shell.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function answer(event) {
  const { request } = event;
  try {
    const response = await fetch(request);
    if (response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(caches.open(APP).then((cache) => cache.put(request, copy)).catch(() => {}));
    }
    return response;
  } catch (error) {
    const cache = await caches.open(APP);
    const stored = await cache.match(request, { ignoreSearch: true }) ||
      (request.mode === 'navigate' && await cache.match('./'));
    if (stored) return stored;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(answer(event));
});
