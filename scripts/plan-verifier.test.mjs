import test from "node:test";
import assert from "node:assert/strict";
import { openIntervals, verifyPlan } from "../lib/v1/plan-verifier.mjs";
import { prepareBatch } from "../lib/v1/batch-proposal.mjs";
import { createCachedResearch } from "../lib/v1/research-cache.mjs";
import { createGeminiModelAdapter } from "../lib/v1/gemini-adapter.mjs";
import { toolDefinitions } from "../lib/v1/tool-runtime.mjs";
import { snapshot, call, scriptedClient } from "./assistant-fixtures.mjs";

const timezone = "Asia/Tokyo";
const nineToFive = [1, 2, 3, 4, 5, 6].map((day) => ({ open: { day, minute: 540 }, close: { day, minute: 1020 } })); // closed on Sunday
const place = (id, extra = {}) => ({ name: id, address: "Tokyo", googlePlaceId: id, latitude: null, longitude: null, ...extra });
// 2030-01-07 is a Monday.
const stop = (title, start, end, where, extra = {}) => ({ id: title, title, startDate: "2030-01-07", endDate: "2030-01-07", start, end, type: "Visit", branchId: null, place: where, changed: true, ...extra });
const schedule = (activities, branchGroups = []) => [{ tripKey: "id:1", trip: { timezone }, activities, branchGroups }];
const maps = ({ regular = nineToFive, minutes = 20, transit = true, meters = 5000, status = "OPERATIONAL" } = {}) => {
  const calls = [];
  return { calls,
    async getPlaceDetails({ placeId }) { calls.push(placeId); return { checkedAt: "2029-12-01T00:00:00Z", place: { location: null, businessStatus: status, openingPeriods: { regular, current: null } } }; },
    async computeRoute(args) { calls.push(args); return { routes: args.travelMode === "TRANSIT" && !transit ? [] : [{ duration: `${minutes * 60}s`, distanceMeters: meters }] }; } };
};
const codes = ({ warnings }) => warnings.map(({ code }) => code);

test("closed days, closed hours and early closing are told apart", async () => {
  const check = async (activity) => codes(await verifyPlan({ schedules: schedule([activity]), research: maps() }));
  assert.deepEqual(await check(stop("ok", "09:00", "17:00", place("a"))), []);
  assert.deepEqual(await check(stop("early", "08:00", "10:00", place("a"))), ["CLOSED_AT_TIME"]);
  assert.deepEqual(await check(stop("late", "16:00", "17:30", place("a"))), ["CLOSES_EARLY"]);
  assert.deepEqual(await check(stop("sunday", "10:00", "11:00", place("a"), { startDate: "2030-01-06", endDate: "2030-01-06" })), ["CLOSED_ALL_DAY"]);
  assert.deepEqual(codes(await verifyPlan({ schedules: schedule([stop("gone", "10:00", "11:00", place("a"))]), research: maps({ status: "CLOSED_PERMANENTLY" }) })), ["CLOSED_PERMANENTLY"]);
});

test("bars open past midnight, places open all day and holiday hours", () => {
  const at = { date: "2030-01-07", timezone, checkedAt: "2030-01-06T00:00:00Z" };
  const bar = [0, 1].map((day) => ({ open: { day, minute: 1080 }, close: { day: day + 1, minute: 120 } }));
  assert.deepEqual(openIntervals({ openingPeriods: { regular: bar, current: null } }, at), [{ start: -360, end: 120 }, { start: 1080, end: 1560 }]);
  assert.deepEqual(openIntervals({ openingPeriods: { regular: [{ open: { day: 0, minute: 0 }, close: null }], current: null } }, at), [{ start: -Infinity, end: Infinity }]);
  // This week's hours say closed on the 7th; they apply only within a week of the lookup.
  const current = [{ open: { day: 2, minute: 600, date: "2030-01-08" }, close: { day: 2, minute: 900, date: "2030-01-08" } }];
  const holiday = { openingPeriods: { regular: nineToFive, current } };
  assert.ok(!openIntervals(holiday, at).some(({ start }) => start >= 0 && start < 1440));
  assert.ok(openIntervals(holiday, { ...at, checkedAt: "2029-12-01T00:00:00Z" }).some(({ start }) => start === 540));
  assert.equal(openIntervals({ openingPeriods: { regular: null, current: null } }, at), null);
});

test("journeys that do not fit are reported, and stops in between use up the gap", async () => {
  const a = stop("A", "09:00", "10:00", place("a")), b = stop("B", "10:30", "11:00", place("b"));
  const check = async (items, options) => codes(await verifyPlan({ schedules: schedule(items), research: maps(options) }));
  assert.deepEqual(await check([a, b]), []);
  assert.deepEqual(await check([a, b], { minutes: 45 }), ["TRAVEL_SHORT"]);
  const rest = { ...stop("Rest", "10:00", "10:20", null), type: "Rest" }, train = { ...rest, title: "Train", type: "Transit" };
  assert.deepEqual(await check([a, rest, b]), ["TRAVEL_SHORT"]);
  assert.deepEqual(await check([a, train, b]), []);
  assert.deepEqual(await check([a, { ...b, fixedTime: true }], { minutes: 25 }), ["TRAVEL_TIGHT"]);
  assert.deepEqual(await check([{ ...a, changed: false }, { ...b, changed: false }], { minutes: 45 }), []);
  assert.deepEqual(await check([a, { ...b, place: a.place }], { minutes: 45 }), []);
});

test("a day that splits is checked through each option, not across it", async () => {
  const a = stop("A", "09:00", "10:00", place("a")), option = stop("Option", "10:30", "11:00", place("o"), { branchId: "9" }), b = stop("B", "11:30", "12:00", place("b"));
  const research = maps();
  await verifyPlan({ schedules: schedule([a, option, b], [{ anchorActivityId: "A", branches: [{ id: "9" }] }]), research });
  const legs = research.calls.filter((item) => item.origin).map((item) => `${item.origin.placeId}${item.destination.placeId}`).sort();
  assert.deepEqual(legs, ["ao", "ob"]);
});

test("driving stands in for missing transit only on short trips, and is labelled", async () => {
  const items = [stop("A", "09:00", "10:00", place("a")), stop("B", "10:30", "11:00", place("b"))];
  const near = await verifyPlan({ schedules: schedule(items), research: maps({ transit: false, minutes: 45 }) });
  assert.equal(near.warnings[0].mode, "drive");
  assert.deepEqual(codes(await verifyPlan({ schedules: schedule(items), research: maps({ transit: false, minutes: 45, meters: 90_000 }) })), ["TRAVEL_UNCHECKED"]);
});

test("failures and slow lookups are reported as unchecked; a cancelled turn stops", async () => {
  const items = [stop("A", "09:00", "10:00", place("a")), stop("B", "10:30", "11:00", place("b", { googlePlaceId: null, address: "" }))];
  const fail = async () => { throw new Error("down"); };
  const down = await verifyPlan({ schedules: schedule(items), research: { getPlaceDetails: fail, computeRoute: fail } });
  assert.deepEqual(codes(down), ["HOURS_UNCHECKED", "TRAVEL_UNCHECKED"]);
  assert.deepEqual(down.checks, { hours: 0, travel: 0 });
  const hang = (_args, { signal }) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  const keepAlive = setTimeout(() => {}, 5000);
  assert.deepEqual(codes(await verifyPlan({ schedules: schedule(items), research: { getPlaceDetails: hang, computeRoute: hang }, timeoutMs: 20 })), ["HOURS_UNCHECKED", "TRAVEL_UNCHECKED"]);
  const controller = new AbortController();
  const cancelled = verifyPlan({ schedules: schedule(items), research: { getPlaceDetails: hang, computeRoute: hang }, signal: controller.signal });
  controller.abort(new Error("cancelled"));
  await assert.rejects(cancelled, /cancelled/);
  clearTimeout(keepAlive);
});

const placed = { ...snapshot, places: [{ id: "5", ...place("museum") }] };
const change = { operations: [{ kind: "activity.update", trip: { id: "1" }, target: { id: "1" }, set: { place: { id: "5" }, start: "07:00" } }] };

test("a batch carries its warnings in the preview and keeps the schedule out of storage", async () => {
  const contextService = { targetSnapshot: async () => placed };
  const compiled = await prepareBatch({ args: change, contextService, research: maps() });
  assert.deepEqual(codes(compiled.preview), ["CLOSED_AT_TIME"]);
  assert.equal(compiled.schedules, undefined);
  const offline = await prepareBatch({ args: change, contextService });
  assert.deepEqual(offline.preview.warnings, []);
  assert.equal(offline.preview.checks, undefined);
});

test("a proposal is checked and the check is recorded in the trace", async () => {
  const audit = [];
  const result = await createGeminiModelAdapter({ client: scriptedClient([{ steps: [call("apply_changes", change)] }]), model: "test", research: maps() })
    .run({ message: "Move it", actor: { email: "test@example.com", isAdmin: true }, contextService: { targetSnapshot: async () => placed },
      onToolStart: ({ name }) => name, onToolFinish: (id, info) => audit.push([id, info.status]) });
  assert.deepEqual(codes(result.pendingAction.compiled.preview), ["CLOSED_AT_TIME"]);
  assert.deepEqual(audit.at(-1), ["verify_plan", "completed"]);
});

test("the model is offered only activity types the app knows", () => {
  const operations = toolDefinitions.find(({ name }) => name === "apply_changes").parameters.properties.operations.items.oneOf;
  for (const kind of ["activity.create", "activity.update"]) {
    const { value, set } = operations.find(({ properties }) => properties.kind.const === kind).properties;
    assert.ok((value || set).properties.type.enum.includes("Transit"));
  }
});

test("a cached answer keeps the time Google was asked", async () => {
  const checkedAt = "2029-12-01T00:00:00.000Z";
  const sql = async () => [{ response: { place: {}, checkedAt } }];
  const cached = await createCachedResearch({ research: { searchWeb() {} }, sql }).getPlaceDetails({ placeId: "a" });
  assert.equal(cached.checkedAt, checkedAt);
});
