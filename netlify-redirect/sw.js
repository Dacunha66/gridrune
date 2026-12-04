// GridRune ist umgezogen: https://gridrune.d-reich91.workers.dev
// Abschalt-Version des Service Workers für gridrune.netlify.app. Geräte, die das Spiel früher hier geöffnet haben,
// laden diese Datei bei der nächsten Update-Prüfung: sie löscht die hier gespeicherte alte Spielversion, meldet
// sich ab und schickt offene Fenster zur neuen Adresse. Danach hat die alte Adresse keinen Service Worker mehr.
const TARGET = 'https://gridrune.d-reich91.workers.dev/';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) {
      try { await client.navigate(TARGET); } catch { /* window closed or not navigable */ }
    }
  })());
});

// Until it is gone: every request goes straight to the network (where Netlify redirects to the new address).
self.addEventListener('fetch', () => {});
