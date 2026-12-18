/*
 * Guest app service worker (light PWA). It only does two things:
 *  1. keeps the guest pages the visitor opened (/billet/<token>, /sejour/<token>) and the assets
 *     they need, so a ticket still opens without a connection (network first, cache as fallback);
 *  2. nothing else: no push, no background sync, never /admin or /api.
 * Bump VERSION to drop older caches.
 */
const VERSION = "v1";
const PAGES = `guest-pages-${VERSION}`;
const ASSETS = `guest-assets-${VERSION}`;
const OFFLINE_HTML =
  '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hors connexion</title><body style="font-family:system-ui,sans-serif;padding:2rem;max-width:32rem;margin:auto"><h1>Vous êtes hors connexion</h1><p>Cette page n’a pas encore été ouverte sur cet appareil. Reconnectez-vous, ou appelez l’hôtel.</p></body></html>';

const isGuestPage = (url) => /^\/(billet|sejour)\/[A-Za-z0-9_-]{43}\/?$/.test(url.pathname);
const isAsset = (url) => /^\/(_next\/static\/|_next\/image|brand\/|icons\/)/.test(url.pathname);

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

// The page tells us what it loaded: cache it (and its assets) right after the first visit.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "precache") return;
  event.waitUntil(
    (async () => {
      const page = new URL(data.page, self.location.origin);
      if (page.origin === self.location.origin && isGuestPage(page)) {
        const response = await fetch(page.href, { credentials: "same-origin" });
        if (response.ok) await (await caches.open(PAGES)).put(page.href, response);
      }
      const assets = await caches.open(ASSETS);
      await Promise.all(
        (data.assets || []).map(async (href) => {
          const url = new URL(href, self.location.origin);
          if (url.origin !== self.location.origin || !isAsset(url)) return;
          if (await assets.match(url.href)) return;
          try {
            const response = await fetch(url.href);
            if (response.ok) await assets.put(url.href, response);
          } catch {
            // Best effort.
          }
        }),
      );
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && isGuestPage(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGES);
        try {
          const response = await fetch(request);
          // Only keep real pages: an invalid/expired link (404) must not replace a good copy.
          if (response.ok) await cache.put(url.href, response.clone());
          return response;
        } catch {
          return (
            (await cache.match(url.href)) ||
            new Response(OFFLINE_HTML, {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            })
          );
        }
      })(),
    );
    return;
  }

  if (isAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSETS);
        const hit = await cache.match(url.href);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) await cache.put(url.href, response.clone());
        return response;
      })(),
    );
  }
});
