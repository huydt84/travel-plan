import { isActivityDateRangeExempt } from "./activity-types.mjs";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const ISO_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

// These helpers ship to the browser with every itinerary. Intl already carries
// the time zone data, so they do without a date library.
const utcTime = (date, time = "00:00") => Date.parse(`${date}T${time}:00.000Z`);
const isoDate = (milliseconds) => Number.isFinite(milliseconds) ? new Date(milliseconds).toISOString().slice(0, 10) : null;

const zoneFormatters = new Map();
const wallClock = (milliseconds, timezone) => {
  if (!zoneFormatters.has(timezone)) {
    zoneFormatters.set(timezone, new Intl.DateTimeFormat("en-US", {
      timeZone: timezone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }));
  }
  const parts = Object.fromEntries(zoneFormatters.get(timezone).formatToParts(milliseconds).map(({ type, value }) => [type, value]));
  return Date.parse(`${parts.year.padStart(4, "0")}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}.000Z`);
};

export const isIsoDate = (value) => {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  return isoDate(utcTime(value)) === value;
};

export const isIsoTime = (value) => typeof value === "string" && ISO_TIME.test(value);

const plainDate = (value) => {
  if (!isIsoDate(value)) throw new TypeError(`Invalid ISO date: ${value}`);
  return utcTime(value);
};

export const addCalendarDays = (date, days) => isoDate(plainDate(date) + days * DAY_MS);

export const calendarDayDifference = (startDate, endDate) => (
  Math.round((plainDate(endDate) - plainDate(startDate)) / DAY_MS)
);

export const enumerateTripDays = (startDate, endDate) => {
  const difference = calendarDayDifference(startDate, endDate);
  if (difference < 0) throw new RangeError("Trip end date must not be before its start date");
  return Array.from({ length: difference + 1 }, (_, index) => addCalendarDays(startDate, index));
};

export const compareActivityDateTime = (left, right) => (
  left.startDate.localeCompare(right.startDate)
  || left.start.localeCompare(right.start)
  || left.endDate.localeCompare(right.endDate)
  || left.end.localeCompare(right.end)
  || String(left.key || left.id || "").localeCompare(String(right.key || right.id || ""))
);

export const validateActivityInterval = ({ startDate, start, endDate, end, type }, { trip = null } = {}) => {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) throw new RangeError("Activity dates must use YYYY-MM-DD");
  if (!isIsoTime(start) || !isIsoTime(end)) throw new RangeError("Activity times must use HH:MM");
  const daySpan = calendarDayDifference(startDate, endDate);
  if (daySpan < 0 || daySpan > 1) throw new RangeError("Activity must end on its start date or the following date");
  if (daySpan === 0 && end <= start) throw new RangeError("Same-day activity end must be later than its start");
  if (trip && !isActivityDateRangeExempt(type) && (startDate < trip.startDate || endDate > trip.endDate)) {
    throw new RangeError("Activity must stay within the trip date range");
  }
  return true;
};

export const zonedDateTime = (date, time, timezone) => {
  if (!isIsoDate(date) || !isIsoTime(time)) throw new RangeError("Date and time must use YYYY-MM-DD and HH:MM");
  const wall = utcTime(date, time);
  let candidates;
  try {
    // The offsets in force a day either side cover both sides of any transition.
    const offsets = new Set([wall - DAY_MS, wall + DAY_MS].map((instant) => wallClock(instant, timezone) - instant));
    candidates = [...offsets].map((offset) => wall - offset).filter((instant) => wallClock(instant, timezone) === wall);
  } catch {
    throw new RangeError(`Invalid local date/time for ${timezone}`);
  }
  if (!candidates.length) throw new RangeError(`Local time ${date}T${time} does not exist in ${timezone}`);
  // A repeated local time means its first occurrence.
  return new Date(Math.min(...candidates));
};

export const activityInstants = (activity, timezone) => ({
  startAt: zonedDateTime(activity.startDate, activity.start, timezone),
  endAt: zonedDateTime(activity.endDate, activity.end, timezone),
});

export const localDateTime = (now, timezone) => {
  try {
    const local = new Date(wallClock(new Date(now).getTime(), timezone)).toISOString();
    return { date: local.slice(0, 10), time: local.slice(11, 16) };
  } catch {
    return null;
  }
};

export const currentDateInTimezone = (now, timezone) => {
  try {
    return isoDate(wallClock(new Date(now).getTime(), timezone));
  } catch {
    return null;
  }
};

export const formatDateLabel = (date, timezone, options = {}, locale = "vi-VN") => new Intl.DateTimeFormat(locale, options.dateStyle ? {
  timeZone: timezone,
  ...options,
} : {
  timeZone: timezone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  ...options,
}).format(zonedDateTime(date, "12:00", timezone));

export const formatTripDateRange = (trip, options = {}, locale = "vi-VN") => {
  const start = formatDateLabel(trip.startDate, trip.timezone, options, locale);
  if (trip.startDate === trip.endDate) return start;
  return `${start} – ${formatDateLabel(trip.endDate, trip.timezone, options, locale)}`;
};
