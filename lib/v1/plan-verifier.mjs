import { isActivityDateRangeExempt, isFixedTimeActivity } from "../activity-types.mjs";
import { nextBackboneActivity } from "../schedule-branching.mjs";
import { addCalendarDays, calendarDayDifference, compareActivityDateTime, localDateTime } from "../trip-dates.mjs";

// Checks a compiled plan against Google Maps before someone approves it. It only warns.
// Anything Google cannot answer is reported as unchecked, never as fine.
const DAY = 1440;
const MAX_PLACES = 16;
const MAX_LEGS = 16;
const CONCURRENCY = 4;
const WALKABLE_METERS = 1_200;
// Beyond this, trains beat cars, so driving time says nothing about a missing train route.
const MAX_DRIVE_ESTIMATE_METERS = 60_000;
// After a longer gap the group has usually been somewhere the plan does not mention.
const MAX_GAP_MINUTES = 6 * 60;
const FIXED_TIME_MARGIN = 10;
const MOVEMENT_TYPES = new Set(["Transit", "Walk"]);
const NO_OPENING_HOURS_TYPES = new Set(["Transit", "Walk", "Meet", "Buffer"]);

const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const timeOf = (minutes) => `${String(Math.floor((minutes % DAY) / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const minutesBetween = (from, to) => calendarDayDifference(from.endDate, to.startDate) * DAY + minutesOf(to.start) - minutesOf(from.end);
const lengthOf = (item) => calendarDayDifference(item.startDate, item.endDate) * DAY + minutesOf(item.end) - minutesOf(item.start);
const counted = (item) => !item.skipped && !isActivityDateRangeExempt(item.type);

const distanceMeters = (from, to) => {
  if (!from || !to) return null;
  const rad = (degrees) => degrees * Math.PI / 180;
  const h = Math.sin(rad(to.latitude - from.latitude) / 2) ** 2
    + Math.cos(rad(from.latitude)) * Math.cos(rad(to.latitude)) * Math.sin(rad(to.longitude - from.longitude) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
};

/** Open intervals around `date`, in minutes from its midnight. Null when the hours are unknown. */
export function openIntervals(place, { date, timezone, checkedAt }) {
  const checkedDate = checkedAt ? localDateTime(checkedAt, timezone)?.date : null;
  const age = checkedDate ? calendarDayDifference(checkedDate, date) : -1;
  const dated = age >= 0 && age <= 6 && place.openingPeriods?.current?.every(({ open }) => open?.date);
  const periods = dated ? place.openingPeriods.current : place.openingPeriods?.regular;
  if (!periods?.length) return null;
  if (periods.some(({ open, close }) => open && !close)) return [{ start: -Infinity, end: Infinity }];
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const intervals = [];
  for (const offset of [-1, 0, 1]) {
    for (const { open, close } of periods) {
      if (dated ? open.date !== addCalendarDays(date, offset) : open.day !== (weekday + offset + 7) % 7) continue;
      let length = ((close.day - open.day + 7) % 7) * DAY + close.minute - open.minute;
      if (length <= 0) length += 7 * DAY;
      const start = offset * DAY + open.minute;
      intervals.push({ start, end: start + length });
    }
  }
  return intervals.sort((a, b) => a.start - b.start).reduce((merged, next) => {
    const last = merged.at(-1);
    if (last && next.start <= last.end + 1) last.end = Math.max(last.end, next.end);
    else merged.push({ ...next });
    return merged;
  }, []);
}

const hoursProblem = (activity, intervals) => {
  const start = minutesOf(activity.start), end = start + lengthOf(activity);
  const values = { title: activity.title, place: activity.place.name, date: activity.startDate, start: activity.start, end: activity.end };
  const open = intervals.find((interval) => interval.start <= start && start < interval.end);
  if (open) return end > open.end ? { code: "CLOSES_EARLY", values: { ...values, closes: timeOf(open.end) } } : null;
  const today = intervals.filter((interval) => interval.start >= 0 && interval.start < DAY);
  return today.length
    ? { code: "CLOSED_AT_TIME", values: { ...values, hours: today.map((item) => `${timeOf(item.start)}–${timeOf(item.end)}`).join(", ") } }
    : { code: "CLOSED_ALL_DAY", values };
};

// The stops in the order a group meets them: the main plan, then each option between its two ends.
const lanesOf = ({ activities, branchGroups = [] }) => {
  const backbone = activities.filter((item) => item.branchId == null).sort(compareActivityDateTime);
  const split = new Set(branchGroups.filter((group) => group.branches.length).map((group) => String(group.anchorActivityId)));
  const lanes = [{ items: backbone, split }];
  for (const group of branchGroups) for (const branch of group.branches) {
    const anchor = backbone.find((item) => String(item.id) === String(group.anchorActivityId));
    const rejoin = nextBackboneActivity(backbone, group.anchorActivityId);
    const items = activities.filter((item) => String(item.branchId) === String(branch.id)).sort(compareActivityDateTime);
    lanes.push({ items: [anchor, ...items, rejoin].filter(Boolean), split: new Set() });
  }
  return lanes;
};

const legsOf = (schedule) => lanesOf(schedule).flatMap(({ items, split }) => {
  const legs = [];
  let from = null, between = [];
  for (const item of items.filter(counted)) {
    if (!item.place || MOVEMENT_TYPES.has(item.type)) between.push(item);
    else {
      const gap = from ? minutesBetween(from, item) : null;
      const samePlace = from && (from.place === item.place || (from.place.googlePlaceId && from.place.googlePlaceId === item.place.googlePlaceId));
      if (from && !samePlace && gap <= MAX_GAP_MINUTES && [from, ...between, item].some((stop) => stop.changed)) {
        // Travel and buffer time in between is for travelling. Any other stop uses it up.
        const spent = between.filter((stop) => !MOVEMENT_TYPES.has(stop.type) && stop.type !== "Buffer").reduce((total, stop) => total + lengthOf(stop), 0);
        legs.push({ from, to: item, available: gap - spent, timezone: schedule.trip.timezone, tripKey: schedule.tripKey });
      }
      from = item; between = [];
    }
    if (split.has(String(item.id))) { from = null; between = []; }
  }
  return legs;
});

const waypointOf = (place) => place.googlePlaceId ? { placeId: place.googlePlaceId }
  : place.address ? { address: `${place.name}, ${place.address}`.slice(0, 500) } : null;
const fastest = (routes) => routes?.map((route) => ({ minutes: Math.ceil(Number.parseFloat(route.duration) / 60), meters: route.distanceMeters }))
  .filter(({ minutes }) => Number.isFinite(minutes)).sort((a, b) => a.minutes - b.minutes)[0] || null;

const eachLimited = async (items, work) => {
  const pending = [...items];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => { while (pending.length) await work(pending.shift()); }));
};

/** Warnings about closed places and journeys that do not fit, for the stops a batch changes. */
export async function verifyPlan({ schedules, research, signal = null, timeoutMs = 25_000 }) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const limit = signal ? AbortSignal.any([signal, timeout]) : timeout;
  // A failed or slow lookup leaves that one check unanswered; only a cancelled turn stops the rest.
  const lookup = async (call) => {
    if (limit.aborted) return null;
    try { return await call({ signal: limit }); } catch { return null; }
    finally { signal?.throwIfAborted(); }
  };
  const legs = schedules.flatMap(legsOf);
  const visits = schedules.flatMap((schedule) => schedule.activities
    .filter((item) => item.changed && counted(item) && item.place && !NO_OPENING_HOURS_TYPES.has(item.type))
    .map((activity) => ({ activity, timezone: schedule.trip.timezone, tripKey: schedule.tripKey })));

  const details = new Map();
  const placeIds = [...new Set([...visits.map(({ activity }) => activity), ...legs.flatMap(({ from, to }) => [from, to])]
    .map((item) => item.place.googlePlaceId).filter(Boolean))];
  await eachLimited(placeIds.slice(0, MAX_PLACES), async (placeId) => {
    const result = await lookup((options) => research.getPlaceDetails({ placeId }, options));
    if (result) details.set(placeId, result);
  });

  const warnings = [], checks = { hours: 0, travel: 0 };
  const unchecked = { hours: new Set(), travel: new Set() };
  for (const { activity, timezone, tripKey } of visits) {
    const found = details.get(activity.place.googlePlaceId);
    if (found && ["CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY"].includes(found.place.businessStatus)) {
      checks.hours += 1;
      warnings.push({ code: found.place.businessStatus, tripKey, values: { title: activity.title, place: activity.place.name } });
      continue;
    }
    const intervals = found ? openIntervals(found.place, { date: activity.startDate, timezone, checkedAt: found.checkedAt }) : null;
    if (!intervals) { unchecked.hours.add(activity.title); continue; }
    checks.hours += 1;
    const problem = hoursProblem(activity, intervals);
    if (problem) warnings.push({ tripKey, ...problem });
  }

  const positionOf = ({ place }) => details.get(place.googlePlaceId)?.place.location
    || (place.latitude != null && place.longitude != null ? { latitude: Number(place.latitude), longitude: Number(place.longitude) } : null);
  const travelTime = async ({ from, to, timezone }) => {
    const origin = waypointOf(from.place), destination = waypointOf(to.place);
    if (!origin || !destination) return null;
    const route = async (travelMode, extra = {}) => fastest((await lookup((options) => (
      research.computeRoute({ origin, destination, travelMode, timezone, ...extra }, options))))?.routes);
    const straight = distanceMeters(positionOf(from), positionOf(to));
    if (straight !== null && straight <= WALKABLE_METERS) {
      const walk = await route("WALK");
      return walk && { mode: "walk", minutes: walk.minutes };
    }
    const transit = await route("TRANSIT", { departureTime: `${from.endDate}T${from.end}` });
    if (transit) return { mode: "transit", minutes: transit.minutes };
    // Google has no train times for some countries and dates. Driving is a labelled stand-in.
    const drive = await route("DRIVE");
    return drive && drive.meters <= MAX_DRIVE_ESTIMATE_METERS ? { mode: "drive", minutes: drive.minutes } : null;
  };
  const results = new Map();
  await eachLimited(legs.slice(0, MAX_LEGS), async (leg) => { results.set(leg, await travelTime(leg)); });
  for (const leg of legs) {
    const travel = results.get(leg);
    if (!travel) { unchecked.travel.add(`${leg.from.title} → ${leg.to.title}`); continue; }
    checks.travel += 1;
    const margin = leg.available - travel.minutes;
    const code = margin < 0 ? "TRAVEL_SHORT" : isFixedTimeActivity(leg.to) && margin < FIXED_TIME_MARGIN ? "TRAVEL_TIGHT" : null;
    if (code) warnings.push({ code, tripKey: leg.tripKey, mode: travel.mode,
      values: { from: leg.from.title, to: leg.to.title, needed: travel.minutes, available: Math.max(0, leg.available) } });
  }
  if (unchecked.hours.size) warnings.push({ code: "HOURS_UNCHECKED", values: { items: [...unchecked.hours].join(", ") } });
  if (unchecked.travel.size) warnings.push({ code: "TRAVEL_UNCHECKED", values: { items: [...unchecked.travel].join(", ") } });
  return { warnings, checks };
}
