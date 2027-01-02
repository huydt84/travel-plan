export const latestDelayQuery = (sql, tripId) => sql`
  SELECT id, minutes, actor_name, created_at FROM schedule_delays
  WHERE trip_id = ${tripId} AND undone_at IS NULL ORDER BY id DESC LIMIT 1
`;

export const delayRecord = (row) => row ? {
  id: String(row.id),
  minutes: row.minutes,
  actorName: row.actor_name,
  createdAt: new Date(row.created_at).toISOString(),
} : null;

// Each statement checks every activity it is about to change and then writes either
// all of them, the delay record and the audit entry, or nothing.
export async function saveScheduleDelay(sql, { tripId, actor, minutes, before, after }) {
  const rows = await sql`
    WITH previous AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(before)}::JSONB)
        AS item(id BIGINT, "startDate" DATE, start TIME, "endDate" DATE, "end" TIME)
    ), next AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(after)}::JSONB)
        AS item(id BIGINT, "startDate" DATE, start TIME, "endDate" DATE, "end" TIME, "displayEnd" TEXT, skipped BOOLEAN)
    ), locked AS (
      SELECT activity.id FROM activities activity JOIN previous ON previous.id = activity.id
      WHERE activity.trip_id = ${tripId} AND NOT activity.skipped
        AND activity.start_date = previous."startDate" AND activity.start_time = previous.start
        AND activity.end_date = previous."endDate" AND activity.end_time = previous."end"
      FOR UPDATE OF activity
    ), valid AS (
      SELECT 1 WHERE (SELECT COUNT(*) FROM locked) = (SELECT COUNT(*) FROM previous)
    ), changed AS (
      UPDATE activities activity SET start_date = next."startDate", start_time = next.start,
        end_date = next."endDate", end_time = next."end", display_end = next."displayEnd", skipped = next.skipped
      FROM next, valid WHERE activity.id = next.id AND activity.trip_id = ${tripId}
      RETURNING activity.id
    ), delay AS (
      INSERT INTO schedule_delays (trip_id, minutes, actor_email, actor_name, before_value, after_value)
      SELECT ${tripId}, ${minutes}, ${actor.email}, ${actor.name}, ${JSON.stringify(before)}::JSONB, ${JSON.stringify(after)}::JSONB
      FROM valid RETURNING id
    ), audit AS (
      INSERT INTO trip_audit_events (trip_id, trip_slug, trip_title, actor_email, actor_name, actor_role, source, action, entity_type, entity_id, before_value, after_value)
      SELECT trip.id, trip.slug, trip.title, ${actor.email}, ${actor.name}, ${actor.role}, 'web', 'schedule.delayed', 'schedule', delay.id::TEXT,
        ${JSON.stringify(before)}::JSONB, jsonb_build_object('minutes', ${minutes}::INTEGER, 'activities', ${JSON.stringify(after)}::JSONB)
      FROM delay, trips trip WHERE trip.id = ${tripId} RETURNING id
    )
    SELECT id FROM delay
  `;
  return rows[0]?.id ?? null;
}

/** Undoes the latest delay, unless someone has changed one of its activities since. */
export async function undoScheduleDelay(sql, { tripId, delayId, actor }) {
  const rows = await sql`
    WITH delay AS (
      SELECT id, trip_id, before_value, after_value FROM schedule_delays
      WHERE id = ${delayId} AND trip_id = ${tripId} AND undone_at IS NULL
        AND id = (SELECT MAX(id) FROM schedule_delays WHERE trip_id = ${tripId} AND undone_at IS NULL)
      FOR UPDATE
    ), applied AS (
      SELECT item.* FROM delay, jsonb_to_recordset(delay.after_value)
        AS item(id BIGINT, "startDate" DATE, start TIME, "endDate" DATE, "end" TIME, skipped BOOLEAN)
    ), original AS (
      SELECT item.* FROM delay, jsonb_to_recordset(delay.before_value)
        AS item(id BIGINT, "startDate" DATE, start TIME, "endDate" DATE, "end" TIME, "displayEnd" TEXT)
    ), locked AS (
      SELECT activity.id FROM activities activity JOIN applied ON applied.id = activity.id
      WHERE activity.trip_id = ${tripId} AND activity.skipped = applied.skipped
        AND activity.start_date = applied."startDate" AND activity.start_time = applied.start
        AND activity.end_date = applied."endDate" AND activity.end_time = applied."end"
      FOR UPDATE OF activity
    ), valid AS (
      SELECT delay.id FROM delay WHERE (SELECT COUNT(*) FROM locked) = (SELECT COUNT(*) FROM applied)
    ), changed AS (
      UPDATE activities activity SET start_date = original."startDate", start_time = original.start,
        end_date = original."endDate", end_time = original."end", display_end = original."displayEnd", skipped = FALSE
      FROM original, valid WHERE activity.id = original.id AND activity.trip_id = ${tripId}
      RETURNING activity.id
    ), undone AS (
      UPDATE schedule_delays SET undone_at = NOW(), undone_by_email = ${actor.email}
      FROM valid WHERE schedule_delays.id = valid.id RETURNING schedule_delays.id
    ), audit AS (
      INSERT INTO trip_audit_events (trip_id, trip_slug, trip_title, actor_email, actor_name, actor_role, source, action, entity_type, entity_id)
      SELECT trip.id, trip.slug, trip.title, ${actor.email}, ${actor.name}, ${actor.role}, 'web', 'schedule.delay_undone', 'schedule', undone.id::TEXT
      FROM undone, trips trip WHERE trip.id = ${tripId} RETURNING id
    )
    SELECT id FROM undone
  `;
  return Boolean(rows.length);
}
