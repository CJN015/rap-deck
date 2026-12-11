// Service worker minimal : rend Rap Deck installable. Pas de cache, pour que les mises à jour arrivent tout de suite.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
