import { canShortenActivity, isActivityDateRangeExempt, isFixedTimeActivity } from "./activity-types.mjs";
import { localDateTime } from "./trip-dates.mjs";

// Fits a delay into the rest of the schedule. The tracker previews with this module
// and the server repeats the calculation before saving, so both must use it as is.
// Times are wall-clock minutes: a delay never needs to know the time zone.
const MINUTE = 60_000;
const ROUNDING = 5;
export const DELAY_OPTIONS = Object.freeze([15, 30, 45, 60, 90, 120]);

const minutesOf = (date, time) => Date.parse(`${date}T${time}:00.000Z`) / MINUTE;
const wallTime = (minutes) => new Date(minutes * MINUTE).toISOString();
const interval = (item) => ({ start: minutesOf(item.startDate, item.start), end: minutesOf(item.endDate, item.end) });
const timeFields = ({ start, end }) => ({
  startDate: wallTime(start).slice(0, 10), start: wallTime(start).slice(11, 16),
  endDate: wallTime(end).slice(0, 10), end: wallTime(end).slice(11, 16),
});

// "Book this some time today" is a reminder, not somewhere the group has to be.
const isAllDayReminder = (item) => isActivityDateRangeExempt(item.type) && item.start === "00:00" && item.end === "23:59";

const stopsOf = (itinerary) => itinerary
  .filter((item) => !item.skipped && !isAllDayReminder(item))
  .map((item) => ({ item, id: String(item.id), fixed: isFixedTimeActivity(item), planned: interval(item) }))
  .sort((left, right) => left.planned.start - right.planned.start || left.planned.end - right.planned.end);

/** What a delay starts from: the stop under way, or else the next one today. */
export function getDelayTarget({ itinerary, timezone, now }) {
  const local = localDateTime(now, timezone);
  if (!local) return null;
  const clock = minutesOf(local.date, local.time);
  const stops = stopsOf(itinerary);
  const active = stops.find(({ planned }) => planned.start <= clock && clock < planned.end);
  if (active) return { mode: "active", item: active.item };
  const next = stops.find(({ planned }) => planned.start > clock);
  return next?.item.startDate === local.date ? { mode: "next", item: next.item } : null;
}

const shortestLength = (length) => Math.min(length, Math.ceil(length / 2 / ROUNDING) * ROUNDING);

// `before` holds stops already placed. Later stops wait only for the ones that were
// planned to finish before they start, so stops planned in parallel stay parallel.
function placeStops(before, stops) {
  const cuts = new Map();
  const accepted = new Set();
  for (;;) {
    const placed = [...before];
    let late = null;
    for (const stop of stops) {
      const previous = placed
        .filter((other) => other.planned.end <= stop.planned.start)
        .reduce((latest, other) => (!latest || other.end > latest.end ? other : latest), null);
      const length = stop.planned.end - stop.planned.start;
      // A stop that was placed elsewhere (the point where options rejoin) keeps that time.
      const base = stop.at ?? stop.planned;
      const start = stop.fixed ? base.start : Math.max(base.start, previous?.end ?? -Infinity);
      const end = stop.fixed ? base.end : start + length - (cuts.get(stop.id) || 0);
      const lateBy = stop.fixed && previous ? Math.max(0, previous.end - start) : 0;
      placed.push({ ...stop, start, end, previous, lateBy });
      if (lateBy && !accepted.has(stop.id)) { late = placed.at(-1); break; }
    }
    if (!late) return placed.slice(before.length);

    // Shorten the closest stop that still can be, as long as that gets the group there sooner.
    let candidate = late.previous;
    let room = 0;
    while (candidate && !candidate.fixed && !candidate.anchor) {
      const length = candidate.planned.end - candidate.planned.start;
      room = canShortenActivity(candidate.item) ? length - (cuts.get(candidate.id) || 0) - shortestLength(length) : 0;
      if (room > 0 || candidate.start <= candidate.planned.start) break;
      candidate = candidate.previous;
    }
    if (room > 0) cuts.set(candidate.id, (cuts.get(candidate.id) || 0) + Math.min(room, late.lateBy));
    else accepted.add(late.id);
  }
}

const changeOf = ({ item, planned, start, end }) => (
  start === planned.start && end === planned.end ? null : { id: String(item.id), ...timeFields({ start, end }) }
);

/**
 * Plans the rest of the trip after a delay. `conflicts` lists what cannot be reached in
 * time; a plan with conflicts must not be saved. `changes` also contains the times of
 * options that are not in use, so switching to them keeps working.
 */
export function planScheduleDelay({ plan, now, minutes, skipIds = [] }) {
  const target = getDelayTarget({ itinerary: plan.itinerary, timezone: plan.trip.timezone, now });
  if (!target) return null;
  const skipped = new Set(skipIds.map(String));
  const stops = stopsOf(plan.itinerary);
  const first = stops.find((stop) => stop.id === String(target.item.id));
  const startsLate = target.mode === "next";
  const blocked = startsLate && first.fixed;
  const anchor = {
    ...first,
    anchor: true,
    start: first.planned.start + (startsLate && !blocked ? minutes : 0),
    end: first.planned.end + (blocked ? 0 : minutes),
    lateBy: blocked ? minutes : 0,
  };
  const later = stops.filter((stop) => stop.id !== first.id && stop.planned.start >= first.planned.end);
  const placed = [anchor, ...placeStops([anchor], later.filter((stop) => !skipped.has(stop.id)))];
  const placedById = new Map(placed.map((stop) => [stop.id, stop]));

  const conflicts = placed.flatMap((stop) => {
    if (stop.lateBy) return [{ id: stop.id, reason: "late", minutes: stop.lateBy }];
    const overrun = !isActivityDateRangeExempt(stop.item.type) && timeFields(stop).endDate > plan.trip.endDate;
    return overrun ? [{ id: stop.id, reason: "tripEnd", minutes: 0 }] : [];
  });

  const alternatives = (plan.branchGroups || []).flatMap((group) => {
    const junction = plan.backbone.findIndex((item) => String(item.id) === String(group.anchorActivityId));
    if (junction < 0) return [];
    const junctionTime = interval(plan.backbone[junction]);
    if (junctionTime.end < first.planned.end) return [];
    // Shared stops are settled by the route in use; an option can only adjust its own.
    const before = placed.filter((stop) => stop.planned.end <= junctionTime.end).map((stop) => ({ ...stop, anchor: true }));
    const rejoin = placedById.get(String(plan.backbone[junction + 1]?.id));
    return group.branches.filter((branch) => branch.id !== group.selectedBranchId).flatMap((branch) => {
      const rest = placeStops(before, [...stopsOf(branch.itinerary), ...(rejoin ? [{ ...rejoin, fixed: true, at: { start: rejoin.start, end: rejoin.end } }] : [])]);
      // An option that no longer fits keeps its times; choosing it then explains why.
      return rest.some((stop) => stop.lateBy) ? [] : rest.filter((stop) => stop.id !== rejoin?.id).map(changeOf).filter(Boolean);
    });
  });

  const rows = [anchor, ...later.map((stop) => placedById.get(stop.id) || { ...stop, ...stop.planned, lateBy: 0, skipped: true })]
    .map((stop) => ({
      id: stop.id,
      item: stop.item,
      fixed: stop.fixed,
      after: timeFields(stop),
      changed: Boolean(changeOf(stop)),
      shortenedBy: Math.max(0, stop.planned.end - stop.planned.start - (stop.end - stop.start)),
      lateBy: stop.lateBy,
      skipped: Boolean(stop.skipped),
    }));
  const affected = rows.findLastIndex((row) => row.changed || row.lateBy || row.skipped);
  return {
    target,
    rows: rows.slice(0, affected + 1),
    conflicts,
    skipIds: later.filter((stop) => skipped.has(stop.id)).map((stop) => stop.id),
    changes: [...placed.map(changeOf).filter(Boolean), ...alternatives],
  };
}

/** Identifies what a preview would save, so the server can refuse a different result. */
export const delayFingerprint = (result) => JSON.stringify([
  ...result.changes.map(({ id, startDate, start, endDate, end }) => [id, startDate, start, endDate, end].join(" ")),
  ...result.skipIds.map((id) => `${id} skipped`),
].sort());
