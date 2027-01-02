const point = (latitude, longitude) => {
  const lat = Number(latitude), lng = Number(longitude);
  return latitude !== null && latitude !== "" && longitude !== null && longitude !== ""
    && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng)
    ? { lat, lng } : null;
};
const pair = (text) => {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text || "");
  return match && point(match[1], match[2]);
};

/**
 * Coordinates written in a Google Maps link, without any request to Google.
 * For directions, `start` and `end` are the first and last stop; a link to one place
 * has only `end`. Short links and links that hold only names give neither.
 */
export function locationsFromGoogleMapsUrl(value) {
  let url;
  try { url = new URL(value); } catch { return { start: null, end: null }; }
  if (!/(^|\.)google(\.com?)?\.[a-z]{2,3}$/.test(url.hostname)) return { start: null, end: null };
  const params = url.searchParams;
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { path = url.pathname; }

  if (path.startsWith("/maps/dir/")) {
    const stops = [...path.matchAll(/!1d(-?\d+(?:\.\d+)?)!2d(-?\d+(?:\.\d+)?)/g)].map(([, lng, lat]) => point(lat, lng)).filter(Boolean);
    const named = path.slice("/maps/dir/".length).split("/").filter((part) => part && !part.startsWith("@") && !part.startsWith("data="));
    // Stops typed as coordinates are missing from `data`, so the counts show whether its ends are the route's ends.
    const complete = stops.length >= 2 && stops.length >= named.length;
    return {
      start: pair(params.get("origin")) || pair(named[0]) || (complete ? stops[0] : null),
      end: pair(params.get("destination")) || (named.length > 1 ? pair(named.at(-1)) : null) || (complete ? stops.at(-1) : null),
    };
  }
  const pin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(path);
  const center = path.startsWith("/maps/place/") && /\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(path);
  return {
    start: null,
    end: (pin && point(pin[1], pin[2])) || pair(params.get("query")) || pair(params.get("q")) || pair(params.get("ll"))
      || (center ? point(center[1], center[2]) : null),
  };
}

const normalize = (text) => String(text || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Where each stop of a day is: its saved place, else the destination of the directions
 * attached to it, else a place the trip already knows that its title names.
 * Stops at the same point share a pin.
 */
export function buildDayMap({ items, places = [], sources = [] }) {
  const placePoint = (place) => point(place.latitude ?? null, place.longitude ?? null) || locationsFromGoogleMapsUrl(place.googleMapsUrl).end;
  const placeById = new Map(places.map((place) => [String(place.id), place]));
  const sourceByNumber = new Map(sources.map((source) => [source.number, { ...source, ...locationsFromGoogleMapsUrl(source.url) }]));
  const known = [
    ...places.map((place) => ({ name: normalize(place.name), at: placePoint(place) })),
    ...[...sourceByNumber.values()].filter((source) => source.kind === "route").flatMap((source) => [
      { name: normalize(source.routeEnd), at: source.end },
      { name: normalize(source.routeStart), at: source.start },
    ]),
  ].filter(({ name, at }) => name.length >= 4 && at);

  const stops = items.filter((item) => !item.skipped).map((item, index) => {
    const place = placeById.get(String(item.placeId));
    const refs = (item.refs || []).map((number) => sourceByNumber.get(number)).filter(Boolean);
    const title = normalize(item.title);
    // "From A to B" ends at B, so the name written last wins.
    const named = known.map(({ name, at }) => ({ at, position: title.lastIndexOf(name), length: name.length }))
      .filter(({ position }) => position >= 0)
      .sort((a, b) => b.position + b.length - a.position - a.length || b.length - a.length)[0];
    const at = (place && placePoint(place)) || refs.filter((source) => source.kind === "route").findLast((source) => source.end)?.end
      || refs.find((source) => source.end)?.end || named?.at || null;
    return {
      id: item.id, number: index + 1, title: item.title, start: item.start, at,
      url: place?.googleMapsUrl || (at ? `https://www.google.com/maps/search/?api=1&query=${at.lat},${at.lng}` : null),
    };
  });
  const pins = new Map();
  for (const stop of stops) {
    if (!stop.at) continue;
    const key = `${stop.at.lat.toFixed(4)},${stop.at.lng.toFixed(4)}`;
    if (!pins.has(key)) pins.set(key, { key, at: stop.at, stops: [] });
    pins.get(key).stops.push(stop);
  }
  return { stops, pins: [...pins.values()] };
}
