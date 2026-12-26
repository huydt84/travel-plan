import { fileURLToPath } from "node:url";

// Everything the benchmark touches lives on loopback. The app runs its real
// production build and Neon HTTP driver, but `neon-loopback.mjs` answers those
// calls from a disposable local database and refuses any other outbound fetch.
export const ADMIN_URL = "postgresql://travel:travel@127.0.0.1:55432/postgres";
export const SOURCE_DATABASE = "travel_local";
export const DATASET_DATABASE = "travel_payload_dataset";
export const RUN_DATABASE = "travel_payload_run";
export const databaseUrl = (name) => ADMIN_URL.replace(/\/postgres$/, `/${name}`);

export const APP_PORT = 3190;
export const DIST_DIR = process.env.NEXT_DIST_DIR || ".next-payload-bench";

export const OWNER = { email: "local-admin@localhost.invalid", name: "Local Admin" };
export const LEADER = { email: "payload-leader@localhost.invalid", name: "Payload Leader" };
export const MEMBER = { email: "payload-member@localhost.invalid", name: "Payload Member" };
export const AUTH_SECRET = "payload-benchmark-only-secret-0123456789";
export const SHARE_TOKEN = "payload-benchmark-share-token-0123456789abc";

// Explicit values, including empty ones, take precedence over `.env`, so no
// production credential reaches the benchmarked process.
export const appEnvironment = () => ({
  ...process.env,
  NODE_ENV: "production",
  NEXT_DIST_DIR: DIST_DIR,
  NEXT_TELEMETRY_DISABLED: "1",
  POSTGRES_URI: "postgresql://bench:bench@db.payload-bench.invalid/bench",
  PAYLOAD_BENCH_DATABASE_URL: databaseUrl(RUN_DATABASE),
  AUTH_SECRET,
  AUTH_OWNER_EMAIL: OWNER.email,
  AUTH_GOOGLE_ID: "payload-bench",
  AUTH_GOOGLE_SECRET: "payload-bench",
  AUTH_URL: "",
  APP_URL: `http://127.0.0.1:${APP_PORT}`,
  AGENTIC_V1_ENABLED: "true",
  LOCAL_ADMIN_BYPASS: "",
  LOCAL_PERSONA_SWITCHER: "",
  LOCAL_POSTGRES_URI: "",
  RESEND_API_KEY: "",
  CRON_SECRET: "",
  GEMINI_API_KEY: "payload-bench-unused",
  GOOGLE_MAPS_PLATFORM_API_KEY: "payload-bench-unused",
  NODE_OPTIONS: `--import=${new URL("./neon-loopback.mjs", import.meta.url).href}`,
});

// The trip with the most activities, which most cases open.
export const largestTrip = async (sql) => (await sql`SELECT trip.slug FROM trips trip
  LEFT JOIN activities activity ON activity.trip_id=trip.id
  GROUP BY trip.id ORDER BY COUNT(activity.id) DESC, trip.slug LIMIT 1`)[0].slug;

export const projectDir = fileURLToPath(new URL("../..", import.meta.url));
