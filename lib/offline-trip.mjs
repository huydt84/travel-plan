// The last opened trip, kept on this device so it opens without a connection.
// public/sw.js serves it under the same cache name. Keep this file free of imports:
// tests/offline-e2e runs it against a production build.
export const OFFLINE_CACHE = "travel-plan-offline";
export const OFFLINE_PAGE = "/offline";
const TRIP_DATA = "/offline/trip.json";
// Also matches paths without the /_next/ prefix, as in the page's embedded data.
const ASSET = /(?:\/_next\/)?static\/[^"'\\\s<>()]+?\.(?:js|css|woff2)(?:\?[^"'\\\s<>()]*)?/g;

let preparedLocale = null;
let signedOut = false;

const supported = () => typeof window !== "undefined" && "caches" in window && "serviceWorker" in navigator;

/** Only what the offline view shows: no expenses and no email addresses. */
export const offlineTripRecord = ({ plan, suggestions = [], savedAt }) => ({
  savedAt,
  plan: {
    trip: plan.trip,
    sources: plan.sources,
    places: plan.places,
    backbone: plan.backbone,
    branchGroups: plan.branchGroups,
  },
  notes: suggestions.filter((note) => !note.hidden && note.status !== "rejected")
    .map(({ id, activityId, kind, body, author }) => ({ id, activityId, kind, body, author: author.name })),
});

export const assetUrls = (html) => [...new Set((html.match(ASSET) || [])
  .map((path) => path.startsWith("/") ? path : `/_next/${path}`))];

async function preparePage(cache, locale) {
  // Without cookies, so the saved page carries nothing about who is signed in.
  const page = await fetch(`${OFFLINE_PAGE}?locale=${locale}`, { credentials: "omit", cache: "no-store" });
  if (!page.ok) throw new Error("Offline page unavailable");
  const fonts = performance.getEntriesByType("resource").map((entry) => new URL(entry.name))
    .filter((url) => url.origin === location.origin && url.pathname.endsWith(".woff2")).map((url) => url.pathname + url.search);
  const assets = [...new Set([...assetUrls(await page.clone().text()), ...fonts])];
  const known = new Set((await cache.keys()).map((request) => request.url));
  await Promise.all(assets.filter((path) => !known.has(new URL(path, location.origin).href)).map(async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Offline file unavailable: ${path}`);
    await cache.put(path, response);
  }));
  // The page comes last: until all its files are here, the previous copy keeps working.
  await cache.put(OFFLINE_PAGE, page);
  const current = new Set([...assets, OFFLINE_PAGE, TRIP_DATA].map((path) => new URL(path, location.origin).href));
  await Promise.all((await cache.keys()).filter((request) => !current.has(request.url)).map((request) => cache.delete(request)));
}

/** Resolves to false when this browser cannot keep a copy. */
export async function saveOfflineTrip({ plan, suggestions, locale }) {
  if (!supported()) return false;
  const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  if (!registration) return false;
  const cache = await caches.open(OFFLINE_CACHE);
  await cache.put(TRIP_DATA, Response.json(offlineTripRecord({ plan, suggestions, savedAt: new Date().toISOString() })));
  if (preparedLocale !== locale) {
    await preparePage(cache, locale);
    preparedLocale = locale;
  }
  // A sign-out while this was running must win.
  if (signedOut) await caches.delete(OFFLINE_CACHE);
  return !signedOut;
}

export async function readOfflineTrip() {
  if (!supported()) return null;
  const response = await (await caches.open(OFFLINE_CACHE)).match(TRIP_DATA);
  return response ? response.json() : null;
}

export async function deleteOfflineTrip({ signingOut = false } = {}) {
  if (signingOut) signedOut = true;
  preparedLocale = null;
  if (supported()) await caches.delete(OFFLINE_CACHE);
}
