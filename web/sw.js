/* Mesélő – service worker.
 *  - Az ngrok ingyenes figyelmeztető oldalát átugorja (minden kéréshez hozzáteszi a jelzést),
 *    így a telefon a manifestet és az ikonokat is rendesen megkapja → telepíthető alkalmazás lesz.
 *  - Az alkalmazás vázát eltárolja: ha a gép ki van kapcsolva, az app akkor is elindul,
 *    és jelzi, hogy a gép nem elérhető (majd magától újracsatlakozik).
 *  Az adatok (beszélgetések stb.) NEM kerülnek a gyorsítótárba.
 */
const CACHE = 'meselo-shell-v2';
const SHELL = ['./', 'index.html', 'app.js', 'i18n.js', 'style.css', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];
const SKIP = { 'ngrok-skip-browser-warning': '1' };

const withSkip = (url) => new Request(url, { headers: SKIP, credentials: 'include', cache: 'no-store' });

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (u) => {
      try {
        const r = await fetch(withSkip(new URL(u, self.registration.scope)));
        if (usable(r)) await c.put(new URL(u, self.registration.scope).href, r);
      } catch { /* offline */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

/** Valódi válasz a Mesélőtől (nem az ngrok hiba- vagy figyelmeztető oldala)? */
function usable(r) {
  return r && r.ok && !r.headers.get('ngrok-error-code') && !!r.headers.get('x-meselo');
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // API (beszélgetések, képek, állapot): mindig a hálózatról, csak a jelzést tesszük hozzá.
  if (url.pathname.startsWith('/api/')) {
    if (req.headers.get('ngrok-skip-browser-warning')) return;
    // (pl. a karakterképek <img>-ként töltődnek – azokhoz a böngésző nem tud saját fejlécet tenni)
    e.respondWith(fetch(url.href, { headers: SKIP, credentials: 'include' }).catch(() => fetch(req)));
    return;
  }

  // Az alkalmazás fájljai: előbb a hálózat (mindig a friss verzió), ha nem megy, a tárolt példány.
  e.respondWith((async () => {
    const key = req.mode === 'navigate' ? new URL('./', self.registration.scope).href : url.origin + url.pathname;
    try {
      const r = await fetch(withSkip(url.origin + url.pathname + url.search));
      if (usable(r)) {
        const c = await caches.open(CACHE);
        c.put(key, r.clone());
        return r;
      }
      const cached = await caches.match(key);
      return cached || r;
    } catch {
      const cached = await caches.match(key);
      return cached || Response.error();
    }
  })());
});
