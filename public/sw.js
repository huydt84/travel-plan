// Opens the saved copy of the last trip when the network cannot open a page.
// lib/offline-trip.mjs fills and deletes the cache; nothing is stored here, and API
// requests are never touched.
const CACHE = "travel-plan-offline";
const OFFLINE_PAGE = "/offline";
const PATIENCE_MS = 8_000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  // The page request starts while the worker is still starting, so online opens stay as fast.
  await self.registration.navigationPreload?.enable();
  await self.clients.claim();
})()));

const saved = async (request) => {
  const cache = await caches.open(CACHE);
  return cache.match(request, { ignoreSearch: true, ignoreVary: true });
};

async function openPage(event) {
  const online = (async () => (await event.preloadResponse) || fetch(event.request))();
  event.waitUntil(online.catch(() => {}));
  if (!await saved(OFFLINE_PAGE)) return online;
  // Someone who asks for the live trip from the saved copy has decided to wait.
  const waits = event.request.referrer && new URL(event.request.referrer).pathname === OFFLINE_PAGE;
  const slow = new Promise((resolve) => { if (!waits) setTimeout(resolve, PATIENCE_MS, null); });
  const response = await Promise.race([online, slow]).catch(() => null);
  return response || Response.redirect(OFFLINE_PAGE);
}

async function openSavedPage(event) {
  return (await saved(OFFLINE_PAGE)) || (await event.preloadResponse) || fetch(event.request);
}

async function loadAsset(event) {
  const client = await self.clients.get(event.clientId);
  const fromSavedPage = client && new URL(client.url).pathname === OFFLINE_PAGE;
  return (fromSavedPage && await saved(event.request)) || fetch(event.request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    if (pathname === OFFLINE_PAGE) event.respondWith(openSavedPage(event));
    else if (!/^\/(api|auth|share)\//.test(pathname)) event.respondWith(openPage(event));
  } else if (pathname.startsWith("/_next/static/")) event.respondWith(loadAsset(event));
});
