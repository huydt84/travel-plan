import "server-only";

import { getSql } from "./db";
import { getItinerary } from "./itinerary-repository";
import { delayFingerprint, planScheduleDelay } from "./schedule-delay.mjs";
import { saveScheduleDelay, undoScheduleDelay } from "./schedule-delay-store.mjs";
import { activityInstants } from "./trip-dates.mjs";
import { ValidationError } from "./validation";

const delayError = (code, message) => Object.assign(new Error(message), { code });
const stale = () => delayError("SCHEDULE_DELAY_STALE", "Lịch vừa thay đổi. Hãy xem lại bản xem trước rồi lưu lần nữa.");

const actorOf = (viewer) => ({
  email: viewer.email.trim().toLowerCase(),
  name: viewer.displayName || viewer.name || viewer.email,
  role: viewer.isOwner ? "owner" : viewer.isAdmin ? "admin" : "member",
});

export async function applyScheduleDelay(viewer, { slug, tripId, minutes, skipIds, preview }) {
  const plan = await getItinerary(slug);
  const result = planScheduleDelay({ plan, now: new Date(), minutes, skipIds });
  // The preview is what people agreed to, so anything else must be shown again first.
  if (!result || delayFingerprint(result) !== preview) throw stale();
  if (result.conflicts.length) throw delayError("SCHEDULE_DELAY_CONFLICT", "Vẫn còn hoạt động không thể đến kịp. Hãy bỏ bớt một điểm dừng.");

  const activities = new Map([...plan.backbone, ...plan.branchGroups.flatMap((group) => group.branches.flatMap((branch) => branch.itinerary))]
    .map((item) => [item.id, item]));
  const snapshot = ({ id, startDate, start, endDate, end, displayEnd, skipped }) => ({ id, startDate, start, endDate, end, displayEnd, skipped });
  const after = [
    ...result.changes.map((change) => {
      const item = activities.get(change.id);
      // A written end such as "until late" described the old end.
      const sameEnd = item.end === change.end && item.endDate === change.endDate;
      return snapshot({ ...item, ...change, displayEnd: sameEnd ? item.displayEnd : null });
    }),
    ...result.skipIds.map((id) => snapshot({ ...activities.get(id), skipped: true })),
  ];
  try { for (const item of after) activityInstants(item, plan.trip.timezone); }
  catch (error) { throw new ValidationError(error.message); }
  const before = after.map(({ id }) => snapshot(activities.get(id)));
  const id = await saveScheduleDelay(getSql(), { tripId, actor: actorOf(viewer), minutes, before, after });
  if (!id) throw stale();
  return getItinerary(slug);
}

export async function undoLatestDelay(viewer, { slug, tripId, delayId }) {
  if (!await undoScheduleDelay(getSql(), { tripId, delayId, actor: actorOf(viewer) })) {
    throw delayError("SCHEDULE_DELAY_STALE", "Không thể hoàn tác vì lịch đã được sửa sau đó.");
  }
  return getItinerary(slug);
}
