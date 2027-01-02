import { validateBranchTimeline } from "../lib/schedule-branching.mjs";
import { slugify } from "../lib/schedule-keys.mjs";
import { compareActivityDateTime, isIsoDate, validateActivityInterval } from "../lib/trip-dates.mjs";
import { isGoogleMapsUrl } from "../lib/source-fields.mjs";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const fail = (message) => { throw new Error(`Invalid import: ${message}`); };
const object = (value, field) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${field} must be an object`);
  return value;
};
const text = (value, field, max = 500) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) fail(`${field} must be a non-empty string up to ${max} characters`);
  return value.trim();
};

export { slugify } from "../lib/schedule-keys.mjs";

export function assignItemKeys(items) {
  const seen = new Map();
  return items.map((item) => {
    const base = item.key ? slugify(item.key) : slugify(item.title);
    const occurrence = (seen.get(base) || 0) + 1;
    seen.set(base, occurrence);
    return { ...item, key: occurrence === 1 ? base : `${base}-${occurrence}` };
  });
}

export function normalizeTripImport(raw) {
  object(raw, "root");
  const rawTrip = object(raw.trip, "trip");
  const legacyDate = rawTrip.date == null ? null : text(rawTrip.date, "trip.date", 10);
  const trip = {
    slug: text(rawTrip.slug, "trip.slug", 100),
    title: text(rawTrip.title, "trip.title", 160),
    startDate: rawTrip.startDate ? text(rawTrip.startDate, "trip.startDate", 10) : legacyDate,
    endDate: rawTrip.endDate ? text(rawTrip.endDate, "trip.endDate", 10) : legacyDate,
    timezone: text(rawTrip.timezone || "Asia/Tokyo", "trip.timezone", 80),
    location: text(rawTrip.location, "trip.location", 160),
    currency: text(rawTrip.currency || "JPY", "trip.currency", 3),
  };
  if (!slugPattern.test(trip.slug)) fail("trip.slug must use lowercase letters, numbers and single hyphens");
  if (!isIsoDate(trip.startDate)) fail("trip.startDate must use YYYY-MM-DD");
  if (!isIsoDate(trip.endDate)) fail("trip.endDate must use YYYY-MM-DD");
  if (trip.endDate < trip.startDate) fail("trip.endDate must not be before trip.startDate");
  try { new Intl.DateTimeFormat("en", { timeZone: trip.timezone }).format(); }
  catch { fail("trip.timezone must be a valid IANA timezone"); }
  if (!["VND", "JPY", "USD"].includes(trip.currency)) fail("trip.currency must be VND, JPY or USD");

  const rawSources = raw.sources ?? [];
  if (!Array.isArray(rawSources)) fail("sources must be an array");
  const sourceNumbers = new Set();
  const sources = rawSources.map((value, index) => {
    const source = object(value, `sources[${index}]`);
    if (source.kind != null && !["reference", "route"].includes(source.kind)) fail(`sources[${index}].kind must be reference or route`);
    if (!Number.isInteger(source.number) || source.number <= 0 || sourceNumbers.has(source.number)) fail(`sources[${index}].number must be a unique positive integer`);
    sourceNumbers.add(source.number);
    const url = text(source.url, `sources[${index}].url`, 2000);
    if (source.kind === "route" && !isGoogleMapsUrl(url)) fail(`sources[${index}].url must be a Google Maps URL`);
    let inferredHost;
    try { inferredHost = new URL(url).hostname.replace(/^www\./, ""); }
    catch { fail(`sources[${index}].url must be a valid URL`); }
    const routeStart = source.kind === "route" ? text(source.routeStart, `sources[${index}].routeStart`, 160) : null;
    const routeEnd = source.kind === "route" ? text(source.routeEnd, `sources[${index}].routeEnd`, 160) : null;
    const title = source.kind === "route" && (source.title == null || (typeof source.title === "string" && !source.title.trim()))
      ? `${routeStart} → ${routeEnd}`
      : text(source.title, `sources[${index}].title`, 300);
    if (title.length > 300) fail(`sources[${index}].title must be at most 300 characters`);
    return {
      number: source.number,
      kind: source.kind ?? null,
      routeStart,
      routeEnd,
      title,
      host: source.host ? text(source.host, `sources[${index}].host`, 200) : inferredHost,
      url,
    };
  });
  const rawPlaces = raw.places ?? [];
  if (!Array.isArray(rawPlaces)) fail("places must be an array");
  const placeKeys = new Set();
  const placeUrls = new Set();
  const places = rawPlaces.map((value, index) => {
    const place = object(value, `places[${index}]`);
    const key = text(place.key, `places[${index}].key`, 120);
    if (!slugPattern.test(key) || placeKeys.has(key)) fail(`places[${index}].key must be a unique lowercase slug`);
    placeKeys.add(key);
    const googleMapsUrl = text(place.googleMapsUrl, `places[${index}].googleMapsUrl`, 2000);
    if (!isGoogleMapsUrl(googleMapsUrl)) fail(`places[${index}].googleMapsUrl must be a Google Maps URL`);
    if (placeUrls.has(googleMapsUrl)) fail(`places[${index}].googleMapsUrl must be unique`);
    placeUrls.add(googleMapsUrl);
    return {
      key,
      name: text(place.name, `places[${index}].name`, 240),
      address: place.address == null || place.address === "" ? place.address ?? null : text(place.address, `places[${index}].address`, 1000),
      googleMapsUrl,
      notes: place.notes == null || place.notes === "" ? place.notes ?? null : text(place.notes, `places[${index}].notes`, 2000),
    };
  });
  const parseActivity = (value, field, { allowBranch = true } = {}) => {
    const item = object(value, field);
    if (!allowBranch && item.branchGroup != null) fail(`${field}.branchGroup cannot be nested`);
    const start = text(item.start, `${field}.start`, 5);
    const end = text(item.end, `${field}.end`, 5);
    if (!timePattern.test(start) || !timePattern.test(end)) fail(`${field} times must use HH:MM`);
    const singleDayTrip = trip.startDate === trip.endDate;
    const startDate = item.startDate ? text(item.startDate, `${field}.startDate`, 10) : (singleDayTrip ? trip.startDate : null);
    const endDate = item.endDate ? text(item.endDate, `${field}.endDate`, 10) : (singleDayTrip ? trip.endDate : null);
    if (!startDate || !endDate) fail(`${field} must include startDate and endDate for a multi-day trip`);
    const type = text(item.type, `${field}.type`, 40);
    try { validateActivityInterval({ startDate, start, endDate, end, type }, { trip }); }
    catch (error) { fail(`${field}: ${error.message}`); }
    if (item.fixedTime != null && typeof item.fixedTime !== "boolean") fail(`${field}.fixedTime must be true or false`);
    const refs = item.refs == null ? [] : item.refs;
    if (!Array.isArray(refs) || refs.some((ref) => !Number.isInteger(ref) || !sourceNumbers.has(ref))) fail(`${field}.refs must only contain source numbers declared in sources`);
    const rawReservationContacts = item.reservationContacts ?? [];
    if (!Array.isArray(rawReservationContacts) || rawReservationContacts.length > 50) fail(`${field}.reservationContacts must be an array with at most 50 entries`);
    const reservationContacts = rawReservationContacts.map((value, index) => {
      const contact = object(value, `${field}.reservationContacts[${index}]`);
      const link = contact.link == null || contact.link === "" ? "" : text(contact.link, `${field}.reservationContacts[${index}].link`, 2000);
      if (link) {
        try {
          const url = new URL(link);
          if (!["http:", "https:"].includes(url.protocol)) throw new Error();
        } catch { fail(`${field}.reservationContacts[${index}].link must be a valid HTTP or HTTPS URL`); }
      }
      return {
        name: text(contact.name, `${field}.reservationContacts[${index}].name`, 160),
        phone: contact.phone == null || contact.phone === "" ? "" : text(contact.phone, `${field}.reservationContacts[${index}].phone`, 80),
        link,
      };
    });
    return {
      key: item.key ? text(item.key, `${field}.key`, 120) : null,
      startDate,
      start,
      endDate,
      end,
      displayEnd: item.displayEnd == null ? null : text(item.displayEnd, `${field}.displayEnd`, 20),
      type,
      icon: text(item.icon, `${field}.icon`, 16),
      title: text(item.title, `${field}.title`, 240),
      detail: text(item.detail, `${field}.detail`, 2000),
      placeKey: item.placeKey == null || item.placeKey === "" ? null : text(item.placeKey, `${field}.placeKey`, 120),
      reservationContacts,
      fixedTime: item.fixedTime ?? null,
      refs: [...new Set(refs)],
      branchGroup: allowBranch && item.branchGroup ? parseBranchGroup(item.branchGroup, `${field}.branchGroup`) : null,
    };
  };

  const parseBranchGroup = (value, field) => {
    const group = object(value, field);
    if (!Array.isArray(group.branches) || group.branches.length < 2) fail(`${field}.branches must contain at least two branches`);
    const branches = group.branches.map((value, branchIndex) => {
      const branchField = `${field}.branches[${branchIndex}]`;
      const branch = object(value, branchField);
      const rawBranchSchedule = branch.schedule ?? [];
      if (!Array.isArray(rawBranchSchedule)) fail(`${branchField}.schedule must be an array`);
      const branchSchedule = rawBranchSchedule.map((item, itemIndex) => parseActivity(item, `${branchField}.schedule[${itemIndex}]`, { allowBranch: false }));
      try { validateBranchTimeline({ anchor: null, rejoin: null, itinerary: branchSchedule }); }
      catch (error) { fail(`${branchField}.schedule: ${error.message}`); }
      return {
        key: branch.key ? text(branch.key, `${branchField}.key`, 120) : slugify(text(branch.label, `${branchField}.label`, 80)),
        label: text(branch.label, `${branchField}.label`, 80),
        condition: text(branch.condition, `${branchField}.condition`, 240),
        schedule: branchSchedule,
      };
    });
    if (new Set(branches.map((branch) => branch.key)).size !== branches.length) fail(`${field}.branches keys must be unique`);
    const defaultBranchKey = text(group.defaultBranchKey, `${field}.defaultBranchKey`, 120);
    if (!branches.some((branch) => branch.key === defaultBranchKey)) fail(`${field}.defaultBranchKey must match a branch key`);
    return {
      key: group.key ? text(group.key, `${field}.key`, 120) : slugify(text(group.title, `${field}.title`, 160)),
      title: text(group.title, `${field}.title`, 160),
      defaultBranchKey,
      branches,
    };
  };

  const rawSchedule = raw.schedule ?? raw.itinerary;
  if (!Array.isArray(rawSchedule) || !rawSchedule.length) fail("schedule must be a non-empty array");
  const startBranchGroup = raw.startBranchGroup == null ? null : parseBranchGroup(raw.startBranchGroup, "startBranchGroup");
  const schedule = rawSchedule.map((value, index) => parseActivity(value, `schedule[${index}]`));

  const seenItemKeys = new Map();
  const withStableKey = (item) => {
    const base = item.key ? slugify(item.key) : slugify(item.title);
    const occurrence = (seenItemKeys.get(base) || 0) + 1;
    seenItemKeys.set(base, occurrence);
    const keyed = { ...item, key: occurrence === 1 ? base : `${base}-${occurrence}` };
    if (!keyed.branchGroup) return keyed;
    return {
      ...keyed,
      branchGroup: {
        ...keyed.branchGroup,
        branches: keyed.branchGroup.branches.map((branch) => ({
          ...branch,
          schedule: branch.schedule.map(withStableKey),
        })),
      },
    };
  };
  const keyedStartBranchGroup = startBranchGroup ? {
    ...startBranchGroup,
    branches: startBranchGroup.branches.map((branch) => ({
      ...branch,
      schedule: branch.schedule.map(withStableKey),
    })),
  } : null;
  const keyedSchedule = schedule.map(withStableKey);

  const allActivities = [
    ...keyedSchedule,
    ...keyedSchedule.flatMap((item) => item.branchGroup?.branches.flatMap((branch) => branch.schedule) || []),
    ...(keyedStartBranchGroup?.branches.flatMap((branch) => branch.schedule) || []),
  ];
  for (const item of allActivities) {
    if (item.placeKey && !placeKeys.has(item.placeKey)) fail(`activity ${item.key}.placeKey must match a place key in places`);
  }

  for (let index = 1; index < keyedSchedule.length; index += 1) {
    if (compareActivityDateTime(keyedSchedule[index], keyedSchedule[index - 1]) < 0) fail("schedule must be ordered by start date and time");
  }
  for (const [index, item] of keyedSchedule.entries()) {
    if (!item.branchGroup) continue;
    const rejoin = keyedSchedule[index + 1] || null;
    for (const branch of item.branchGroup.branches) {
      try { validateBranchTimeline({ anchor: item, rejoin, itinerary: branch.schedule }); }
      catch (error) { fail(`branch ${branch.key}: ${error.message}`); }
    }
  }
  if (keyedStartBranchGroup) {
    const firstSharedActivity = keyedSchedule[0];
    for (const branch of keyedStartBranchGroup.branches) {
      try { validateBranchTimeline({ anchor: null, rejoin: firstSharedActivity, itinerary: branch.schedule }); }
      catch (error) { fail(`start branch ${branch.key}: ${error.message}`); }
    }
  }
  return { trip, sources, places, schedule: keyedSchedule, startBranchGroup: keyedStartBranchGroup };
}
