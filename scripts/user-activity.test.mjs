import assert from "node:assert/strict";
import test from "node:test";
import { USER_ACTIVITY_WRITE_INTERVAL_MS, userActivityIsDue } from "../lib/user-activity.mjs";

test("records activity again only after the write interval", () => {
  const now = Date.parse("2026-12-26T12:00:00.000Z");
  const ago = (ms) => new Date(now - ms).toISOString();
  assert.equal(userActivityIsDue(ago(USER_ACTIVITY_WRITE_INTERVAL_MS - 1), now), false);
  assert.equal(userActivityIsDue(ago(USER_ACTIVITY_WRITE_INTERVAL_MS), now), true);
});
