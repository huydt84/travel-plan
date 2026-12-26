// Builds the immutable benchmark dataset from the local development database
// plus real itinerary files. The source database is only read.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import { applyTripImport } from "../../scripts/trip-import-store.mjs";
import { normalizeTripImport } from "../../scripts/trip-import-utils.mjs";
import { createPostgresSql } from "../../lib/sql-adapter.mjs";
import { ADMIN_URL, databaseUrl, DATASET_DATABASE, LEADER, MEMBER, OWNER, largestTrip, projectDir, SHARE_TOKEN, SOURCE_DATABASE } from "./env.mjs";

// Real itineraries stay out of the repository: list their paths, relative to the
// project, as a JSON array in the untracked `imports/payload-bench.json`.
const listFile = join(projectDir, "imports/payload-bench.json");
const REAL_TRIPS = existsSync(listFile)
  ? JSON.parse(await readFile(listFile, "utf8"))
  : ["examples/odaiba-2026-08-29.json"];
const KEPT_TRIPS = ["kamakura-2026-08-09", "kyoto-local-assistant"];

const admin = new pg.Client({ connectionString: ADMIN_URL });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${DATASET_DATABASE} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${DATASET_DATABASE} TEMPLATE ${SOURCE_DATABASE}`);
await admin.end();

const sql = createPostgresSql(databaseUrl(DATASET_DATABASE));
// The development database accumulates rows from the E2E suite. Drop them so the
// benchmark measures itineraries people actually wrote, not test residue.
await sql`DELETE FROM trips WHERE NOT (slug = ANY(${KEPT_TRIPS}))`;
await sql`DELETE FROM trip_participants participant USING trips trip
  WHERE trip.id = participant.trip_id AND participant.role <> 'leader'`;
for (const person of [OWNER, LEADER, MEMBER]) {
  await sql`INSERT INTO users(email,name,first_login,last_login,last_active_at) VALUES(${person.email},${person.name},NOW(),NOW(),NOW()) ON CONFLICT (email) DO NOTHING`;
}
for (const file of REAL_TRIPS) {
  const path = join(projectDir, file);
  if (!existsSync(path)) { console.warn(`Skipping missing itinerary ${file}`); continue; }
  const payload = normalizeTripImport(JSON.parse(await readFile(path, "utf8")));
  await applyTripImport(sql, payload, { ownerEmail: LEADER.email });
}
await sql`INSERT INTO trip_participants(trip_id,user_email,role,added_by_email,joined_at,last_participated_at)
  SELECT trip.id,person.email,'member',${OWNER.email},NOW(),NOW()
  FROM trips trip CROSS JOIN UNNEST(${[OWNER.email, LEADER.email, MEMBER.email]}::TEXT[]) AS person(email)
  ON CONFLICT (trip_id,user_email) DO NOTHING`;
await sql`DELETE FROM trip_share_links`;
await sql`INSERT INTO trip_share_links(token_hash,trip_id,created_by_email,expires_at)
  SELECT ${createHash("sha256").update(SHARE_TOKEN).digest("hex")},id,${LEADER.email},NOW()+INTERVAL '10 minutes'
  FROM trips WHERE slug=${await largestTrip(sql)}`;
const rows = await sql`SELECT trip.slug,
    (SELECT COUNT(*)::INTEGER FROM activities a WHERE a.trip_id=trip.id) AS activities,
    (SELECT COUNT(*)::INTEGER FROM sources s WHERE s.trip_id=trip.id) AS sources,
    (SELECT COUNT(*)::INTEGER FROM saved_places p WHERE p.trip_id=trip.id) AS places,
    (SELECT COUNT(*)::INTEGER FROM trip_participants p WHERE p.trip_id=trip.id) AS people
  FROM trips trip ORDER BY trip.trip_date`;
console.table(rows);
await sql.end();
