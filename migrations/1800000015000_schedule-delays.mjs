import { migrationSql } from "./support.mjs";

export const down = false;

export async function up(pgm) {
  const sql = migrationSql(pgm);
  // NULL means nobody decided yet: the application guesses from the activity type.
  await sql`ALTER TABLE activities ADD COLUMN IF NOT EXISTS fixed_time BOOLEAN`;
  await sql`ALTER TABLE activities ADD COLUMN IF NOT EXISTS skipped BOOLEAN NOT NULL DEFAULT FALSE`;
  // Times before and after each delay, so the most recent one can be undone.
  await sql`CREATE TABLE IF NOT EXISTS schedule_delays (
    id BIGSERIAL PRIMARY KEY,
    trip_id BIGINT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    minutes INTEGER NOT NULL CHECK (minutes > 0),
    actor_email TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    before_value JSONB NOT NULL,
    after_value JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    undone_at TIMESTAMPTZ,
    undone_by_email TEXT
  )`;
  await sql`CREATE INDEX IF NOT EXISTS schedule_delays_trip_idx ON schedule_delays(trip_id, id DESC) WHERE undone_at IS NULL`;
}
