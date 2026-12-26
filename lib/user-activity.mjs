export const USER_ACTIVITY_WRITE_INTERVAL_MS = 5 * 60 * 1000;

export const userActivityIsDue = (lastActiveAt, now = Date.now()) =>
  now - new Date(lastActiveAt).getTime() >= USER_ACTIVITY_WRITE_INTERVAL_MS;
