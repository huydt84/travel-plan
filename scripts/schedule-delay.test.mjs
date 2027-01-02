import test from "node:test";
import assert from "node:assert/strict";
import { getDelayTarget, planScheduleDelay } from "../lib/schedule-delay.mjs";
import { resolveActiveItinerary, validateBranchTimeline } from "../lib/schedule-branching.mjs";

const day = "2030-04-01";
const stop = (id, start, end, type = "Visit", extra = {}) => ({ id, title: id, type, startDate: day, start, endDate: day, end, skipped: false, fixedTime: null, ...extra });
const planOf = (backbone, branchGroups = []) => ({
  trip: { startDate: day, endDate: day, timezone: "Asia/Tokyo" },
  backbone, branchGroups, itinerary: resolveActiveItinerary(backbone, branchGroups),
});
const at = (time) => new Date(`${day}T${time}:00+09:00`);
const delay = (plan, time, minutes, skipIds) => planScheduleDelay({ plan, now: at(time), minutes, skipIds });
const times = (result) => Object.fromEntries(result.changes.map(({ id, start, end }) => [id, `${start}-${end}`]));

test("free time absorbs a delay before anything is shortened", () => {
  const result = delay(planOf([stop("walk", "10:00", "11:00"), stop("cafe", "11:10", "12:00", "Cafe"), stop("museum", "12:30", "13:30")]), "10:30", 30);
  assert.deepEqual(times(result), { walk: "10:00-11:30", cafe: "11:30-12:20" });
  assert.deepEqual(result.conflicts, []);
});

test("stops before a fixed time shorten only as much as needed, closest first", () => {
  const plan = planOf([stop("walk", "10:00", "11:00"), stop("shop", "11:00", "12:00"), stop("cafe", "12:00", "12:40", "Cafe"), stop("train", "12:40", "14:00", "Transit")]);
  assert.deepEqual(times(delay(plan, "10:30", 15)), { walk: "10:00-11:15", shop: "11:15-12:15", cafe: "12:15-12:40" });
  // The café stops at half its length, so the shop gives up the rest.
  assert.deepEqual(times(delay(plan, "10:30", 45)), { walk: "10:00-11:45", shop: "11:45-12:20", cafe: "12:20-12:40" });
});

test("an unreachable fixed time is reported until a stop is skipped", () => {
  const plan = planOf([stop("walk", "10:00", "11:00"), stop("cafe", "11:00", "11:40", "Cafe"), stop("train", "11:45", "13:00", "Transit"), stop("lunch", "13:00", "14:00", "Lunch")]);
  const late = delay(plan, "10:30", 60);
  assert.deepEqual(late.conflicts, [{ id: "train", reason: "late", minutes: 35 }]);
  assert.equal(times(late).train, undefined);
  assert.equal(times(late).lunch, undefined);
  assert.equal(delay(plan, "10:30", 60, ["cafe"]).conflicts[0].minutes, 15);
  const fits = delay(plan, "10:30", 45, ["cafe"]);
  assert.deepEqual([fits.conflicts, fits.skipIds], [[], ["cafe"]]);
});

test("a marked taxi moves but is never shortened, and a marked dinner stays", () => {
  const plan = planOf([stop("walk", "10:00", "11:00"), stop("taxi", "11:00", "11:20", "Transit", { fixedTime: false }), stop("table", "11:30", "12:30", "Lunch", { fixedTime: true })]);
  const result = delay(plan, "10:30", 30);
  assert.equal(times(result).taxi, "11:30-11:50");
  assert.deepEqual(result.conflicts, [{ id: "table", reason: "late", minutes: 20 }]);
});

test("a late train delays what follows it even though its time is fixed", () => {
  assert.deepEqual(times(delay(planOf([stop("train", "10:00", "11:00", "Transit"), stop("lunch", "11:00", "12:00")]), "10:30", 30)), { train: "10:00-11:30", lunch: "11:30-12:30" });
});

test("between stops the next one starts late, unless its time is fixed", () => {
  const walk = stop("walk", "09:00", "10:00");
  assert.deepEqual(times(delay(planOf([walk, stop("cafe", "11:00", "12:00")]), "10:30", 30)), { cafe: "11:30-12:30" });
  assert.deepEqual(delay(planOf([walk, stop("show", "11:00", "12:00", "Show")]), "10:30", 30).conflicts, [{ id: "show", reason: "late", minutes: 30 }]);
});

test("reminders, skipped stops and other days never start a delay", () => {
  const reminder = stop("book", "00:00", "23:59", "Reservation");
  const plan = planOf([reminder, stop("old", "10:00", "11:00", "Visit", { skipped: true }), stop("walk", "10:30", "11:30")]);
  assert.equal(getDelayTarget({ itinerary: plan.itinerary, timezone: "Asia/Tokyo", now: at("10:15") }).item.id, "walk");
  assert.equal(getDelayTarget({ itinerary: plan.itinerary, timezone: "Asia/Tokyo", now: at("12:00") }), null);
  assert.equal(getDelayTarget({ itinerary: plan.itinerary, timezone: "Asia/Tokyo", now: new Date("2030-03-31T12:00:00+09:00") }), null);
});

test("running past the last day of the trip is a conflict", () => {
  assert.deepEqual(delay(planOf([stop("bar", "22:00", "23:30")]), "23:00", 45).conflicts, [{ id: "bar", reason: "tripEnd", minutes: 0 }]);
});

test("options that are not in use still fit after a delay", () => {
  const groups = [{ id: "g", anchorActivityId: "walk", selectedBranchId: "dry", branches: [
    { id: "dry", label: "Dry", itinerary: [stop("park", "11:00", "12:00")] },
    { id: "rain", label: "Rain", itinerary: [stop("museum", "11:00", "12:10")] },
  ] }];
  const result = delay(planOf([stop("walk", "10:00", "11:00"), stop("train", "12:20", "13:00", "Transit")], groups), "10:30", 30);
  assert.deepEqual(times(result), { walk: "10:00-11:30", park: "11:30-12:20", museum: "11:30-12:20" });
});

test("a skipped activity no longer blocks choosing an option", () => {
  assert.doesNotThrow(() => validateBranchTimeline({ anchor: stop("a", "10:00", "11:00", "Visit", { skipped: true }), rejoin: null, itinerary: [stop("b", "10:30", "11:30")] }));
});
