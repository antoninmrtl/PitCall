// Service worker de PIT CALL : contourne les 10 min de cache de GitHub Pages.
// Chaque fichier est redemandé au serveur (cache: 'no-cache' = « vérifie s'il a changé »),
// et la copie gardée ici ne sert que hors connexion. Changer CACHE à chaque version.
const CACHE = 'pitcall-v0.9.1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
      return res;
    } catch {
      return (await caches.match(req)) || (await caches.match('./')) || Response.error(); // hors connexion
    }
  })());
});
