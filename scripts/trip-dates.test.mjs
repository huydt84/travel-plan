import assert from "node:assert/strict";
import test from "node:test";
import { DateTime } from "luxon";
import {
  activityInstants,
  currentDateInTimezone,
  enumerateTripDays,
  validateActivityInterval,
  zonedDateTime,
} from "../lib/trip-dates.mjs";

test("enumerates every day in an inclusive trip range", () => {
  assert.deepEqual(enumerateTripDays("2030-01-30", "2030-02-02"), [
    "2030-01-30", "2030-01-31", "2030-02-01", "2030-02-02",
  ]);
});

test("accepts same-day and next-day activity intervals", () => {
  assert.equal(validateActivityInterval({ startDate: "2030-01-01", start: "09:00", endDate: "2030-01-01", end: "10:00" }), true);
  assert.equal(validateActivityInterval({ startDate: "2030-01-01", start: "23:30", endDate: "2030-01-02", end: "01:00" }), true);
});

test("rejects backwards same-day and multi-day activity intervals", () => {
  assert.throws(() => validateActivityInterval({ startDate: "2030-01-01", start: "10:00", endDate: "2030-01-01", end: "09:00" }));
  assert.throws(() => validateActivityInterval({ startDate: "2030-01-01", start: "09:00", endDate: "2030-01-03", end: "10:00" }));
});

test("allows booking activities outside the trip while keeping ordinary activities in range", () => {
  const trip = { startDate: "2030-04-10", endDate: "2030-04-12" };
  const outside = { startDate: "2030-04-01", start: "09:00", endDate: "2030-04-01", end: "09:30" };
  assert.equal(validateActivityInterval({ ...outside, type: "Reservation" }, { trip }), true);
  assert.equal(validateActivityInterval({ ...outside, type: "FlightBooking" }, { trip }), true);
  assert.throws(() => validateActivityInterval({ ...outside, type: "Visit" }, { trip }), /trip date range/);
});

test("rejects nonexistent DST wall times", () => {
  assert.throws(() => zonedDateTime("2030-03-10", "02:30", "America/New_York"), /does not exist/);
});

test("chooses the earlier instant for repeated DST wall times", () => {
  assert.equal(zonedDateTime("2030-11-03", "01:30", "America/New_York").toISOString(), "2030-11-03T05:30:00.000Z");
});

test("builds zoned instants for an overnight activity", () => {
  const result = activityInstants({ startDate: "2030-01-01", start: "23:30", endDate: "2030-01-02", end: "01:00" }, "Asia/Tokyo");
  assert.equal(result.endAt.getTime() - result.startAt.getTime(), 90 * 60 * 1000);
});

test("Intl-based zone conversion agrees with Luxon, including transitions", () => {
  const zones = ["Asia/Tokyo", "Asia/Ho_Chi_Minh", "America/New_York", "Europe/London", "Australia/Lord_Howe", "Asia/Kathmandu", "Pacific/Apia", "UTC"];
  const times = ["00:00", "00:30", "01:30", "02:00", "02:30", "03:00", "12:00", "23:59"];
  for (const zone of zones) {
    for (let day = 0; day < 366 * 2; day += 1) {
      const date = DateTime.fromISO("2026-01-01", { zone: "UTC" }).plus({ days: day }).toISODate();
      for (const time of times) {
        const expected = DateTime.fromISO(`${date}T${time}`, { zone });
        if (expected.toFormat("yyyy-MM-dd'T'HH:mm") !== `${date}T${time}`) {
          assert.throws(() => zonedDateTime(date, time, zone), /does not exist/, `${zone} ${date} ${time}`);
          continue;
        }
        const earliest = Math.min(...expected.getPossibleOffsets().map((option) => option.toMillis()));
        assert.equal(zonedDateTime(date, time, zone).getTime(), earliest, `${zone} ${date} ${time}`);
        assert.equal(currentDateInTimezone(earliest, zone), date);
      }
    }
  }
  assert.throws(() => zonedDateTime("2026-01-01", "09:00", "Mars/Olympus"), /Invalid local date\/time/);
  assert.equal(currentDateInTimezone(Date.now(), "Mars/Olympus"), null);
});
