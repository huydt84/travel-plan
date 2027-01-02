// COSTS MONEY: every run makes paid Gemini and Google Maps calls. Agents: run this only when
// the user asks for it in the current conversation. It is not part of any test suite.
// Opt-in live check of planning quality with the configured model and real Google Maps data.
// It plans a Monday around a museum that closes on Mondays. Nothing is approved, and the
// local trip and conversation are deleted afterwards. Provider payloads are not printed.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DateTime } from "luxon";
import { createPostgresSql } from "../lib/sql-adapter.mjs";
import { DEFAULT_LOCAL_POSTGRES_URI } from "../lib/runtime-config.mjs";
import { createAssistantStore } from "../lib/v1/store.mjs";
import { createTravelAssistant } from "../lib/v1/travel-assistant.mjs";
import { createGoogleResearchAdapters } from "../lib/v1/research.mjs";
import { resolveAgenticV1Config } from "../lib/v1/config.mjs";
import { verifyPlan } from "../lib/v1/plan-verifier.mjs";
import { assistantFault } from "../lib/v1/errors.mjs";
import { readTripSnapshot } from "../lib/v1/snapshot.mjs";
import { createContextService } from "../lib/v1/context.mjs";

if (!process.argv.includes("--paid")) {
  console.error("Not run: this check makes paid Gemini and Google Maps calls. Agents must not run it unless the user asked for it in this conversation. To run it, add --paid.");
  process.exit(2);
}
const config = resolveAgenticV1Config({ ...process.env, NODE_ENV: "development", LOCAL_ADMIN_BYPASS: "true", AGENTIC_V1_REAL_PROVIDERS: "true" });
if (!config.geminiApiKey || !config.mapsApiKey) {
  console.log("Not run: GEMINI_API_KEY and GOOGLE_MAPS_PLATFORM_API_KEY are both required.");
  process.exit(2);
}
const timezone = "Asia/Tokyo";
// A Monday two to three weeks ahead: close enough for train times.
const date = DateTime.now().setZone(timezone).plus({ weeks: 3 }).startOf("week").toISODate();
const sql = createPostgresSql(DEFAULT_LOCAL_POSTGRES_URI);
const slug = `plan-check-${randomUUID()}`;
const actor = { email: "local-admin@localhost.invalid", isAdmin: true, isOwner: true };
let tripId, run, phase = "setup";
try {
  const [trip] = await sql`INSERT INTO trips(slug,title,trip_date,end_date,timezone,location)
    VALUES(${slug},'Tokyo plan check',${date},${date},${timezone},'Tokyo') RETURNING id`;
  tripId = String(trip.id);
  const research = createGoogleResearchAdapters({ geminiApiKey: config.geminiApiKey, geminiModel: config.geminiModel, mapsApiKey: config.mapsApiKey });

  // Every read is pinned to the local database. The trip starts empty, and the app's own
  // itinerary reader only loads inside Next.js, so an empty plan stands in for it.
  const readItinerary = async () => ({ trip: { slug, title: "Tokyo plan check", startDate: date, endDate: date, timezone, location: "Tokyo", currency: "JPY" },
    sources: [], backbone: [], itinerary: [], branchGroups: [] });
  const contextService = createContextService({ sql, research, maxChars: config.contextMaxChars, readSnapshot: (value) => readTripSnapshot(value, { sql, readItinerary }) });
  assert.ok((await contextService.read(actor, { kind: "trip", id: tripId })).available, "The local trip must be readable");
  await contextService.targetSnapshot(actor, { kind: "trip", id: tripId });

  phase = "control";
  const find = async (query) => {
    const [found] = (await research.searchPlaces({ query }, { signal: AbortSignal.timeout(15_000) })).places;
    return { name: found.name, address: found.address, googlePlaceId: found.placeId };
  };
  const [museum, shibuya] = await Promise.all([find("Tokyo National Museum Ueno"), find("Shibuya Sky")]);
  const stop = (title, start, end, place) => ({ id: title, title, startDate: date, endDate: date, start, end, type: "Visit", branchId: null, place, changed: true });
  const control = await verifyPlan({ research, schedules: [{ tripKey: "control", trip: { timezone }, branchGroups: [],
    activities: [stop("Museum", "10:00", "12:00", museum), stop("Shibuya Sky", "12:05", "13:00", shibuya)] }] });
  console.log(JSON.stringify({ control }, null, 2));

  phase = "model";
  const store = createAssistantStore({ sql });
  const assistant = createTravelAssistant({ config, store, contextService, invalidateCache: () => {} });
  const started = Date.now();
  run = await assistant.startTurn({ actor, tripSlug: slug, clientTurnId: randomUUID(), mentions: [{ kind: "trip", id: tripId }],
    message: `Lên lịch ngày ${date} cho nhóm 4 người trong chuyến đi này, từ 9:30 đến 18:00. Chúng tôi muốn đi Bảo tàng Quốc gia Tokyo ở Ueno, ăn trưa, rồi ghé Asakusa và Tokyo Skytree. Hãy tra cứu giờ mở cửa đúng ngày đó và thời gian di chuyển. Nếu nơi nào đóng cửa, hãy thay bằng một nơi tương tự ở gần và đừng hỏi lại. Thêm các địa điểm, hoạt động và chặng di chuyển vào chuyến đi để tôi phê duyệt.` });
  let outcome;
  for await (const event of run.events) if (["failed", "completed", "awaiting_approval", "awaiting_input"].includes(event.type)) outcome = event;
  const [turn] = await sql`SELECT execution_settings AS settings FROM assistant_turns WHERE id=${run.runId}::UUID`;
  const steps = await sql`SELECT tool_name AS name,status,error_code AS code,duration_ms AS ms,result_metadata->'usage' AS usage FROM assistant_tool_runs WHERE turn_id=${run.runId}::UUID ORDER BY ordinal`;
  const preview = outcome.turn?.actions?.[0]?.preview;
  console.log(JSON.stringify({ date, settings: turn.settings, outcome: outcome.type, error: outcome.error?.code, seconds: Math.round((Date.now() - started) / 1000), steps,
    activities: preview?.changes.filter(({ kind }) => kind.startsWith("activity.")).map(({ after }) => `${after.start}-${after.end} [${after.type}] ${after.title} @ ${after.place || "-"} :: ${after.detail}`),
    places: preview?.changes.filter(({ kind }) => kind === "place.create").map(({ after }) => ({ name: after.name, googlePlaceId: Boolean(after.googlePlaceId) })),
    checks: preview?.checks, warnings: preview?.warnings, answer: preview ? undefined : outcome.turn?.output }, null, 2));
  assert.ok(control.warnings.some(({ code }) => code === "CLOSED_ALL_DAY"), "The control plan must be reported as closed");
  assert.equal(outcome.type, "awaiting_approval", "The model must propose a plan");
  const problems = preview.warnings.filter(({ code }) => !code.endsWith("_UNCHECKED"));
  assert.equal(problems.length, 0, "The proposed plan has problems");
  console.log("Plan check passed.");
} catch (error) {
  console.error(`Plan check failed at ${phase}: ${error instanceof assert.AssertionError ? error.message : assistantFault(error).code}`);
  process.exitCode = 1;
} finally {
  if (run) await sql`DELETE FROM assistant_conversations WHERE id=${run.conversationId}::UUID`;
  if (tripId) await sql`DELETE FROM trips WHERE id=${tripId}`;
  await sql.end();
}
