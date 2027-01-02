import { createAssistantStore } from "./store.mjs";
import { failureDiagnostic } from "./failure-diagnostics.mjs";
import { createBackgroundStore } from "./background-store.mjs";
import { getDefaultTravelAssistant } from "./travel-assistant.mjs";
import { resolveAgenticV1Config } from "./config.mjs";
import { assertPilotActor, assistantFault } from "./errors.mjs";
import { validateSchema, turnBodySchema, replaceTurnBodySchema } from "./schemas.mjs";
import { matchesAssistantHandoffTrigger } from "./assistant-handoff.mjs";
import { defaultContextService } from "./context-default.mjs";

const ownerEmail = () => process.env.AUTH_OWNER_EMAIL?.trim().toLowerCase() || "local-admin@localhost.invalid";

// The worker runs without a session, so the person's current role is read again.
export async function readAssistantActor(sql, email) {
  const [row] = await sql`SELECT COALESCE(NULLIF(u.display_name,''),u.name) AS name,u.role,
    EXISTS(SELECT 1 FROM trip_participants p WHERE p.user_email=u.email AND p.role='leader') AS leads_trips
    FROM users u WHERE u.email=${email}`;
  const isOwner = email === ownerEmail();
  return { email, name: row?.name, isOwner, isAdmin: isOwner || row?.role === "admin", leadsTrips: Boolean(row?.leads_trips) };
}

export async function acceptBackgroundTurn({ actor, tripSlug, ...body }) {
  const trusted = assertPilotActor(actor);
  validateSchema(turnBodySchema, body);
  if (tripSlug) await defaultContextService().tripRef(trusted, tripSlug);
  const config = resolveAgenticV1Config();
  return createAssistantStore().acceptMessage({ actor: trusted, tripSlug,
    mentions: body.mentions || [], initialPins: body.initialPins || [],
    conversationId: body.conversationId || null, clientTurnId: body.clientTurnId, input: body.message,
    title: body.message.replace(/\s+/g, " ").slice(0, 58), leaseMs: 60_000, retryOfTurnId: body.retryOfTurnId || null,
    allowedTools: body.allowedTools,
    maxTurnsPerHour: config.maxTurnsPerHour, background: true, locale: body.locale || null,
    triggerMatch: matchesAssistantHandoffTrigger(body.message),
    notificationRecipient: ownerEmail() });
}

export async function replaceBackgroundTurn({ actor, turnId, ...body }) {
  const trusted = assertPilotActor(actor);
  validateSchema(replaceTurnBodySchema, body);
  const config = resolveAgenticV1Config();
  return createAssistantStore().replaceLatestTurn({ turnId, ownerEmail: trusted.email,
    clientTurnId: body.clientTurnId, input: body.message.trim(), leaseMs: 60_000,
    maxTurnsPerHour: config.maxTurnsPerHour });
}

export async function executeBackgroundTurn(turnId, workflowId, segment = 0) {
  const store = createAssistantStore();
  const background = createBackgroundStore(store);
  const config = resolveAgenticV1Config();
  if (!await background.claim(turnId, config.turnDeadlineMs + 10_000, workflowId, segment)) return;
  const job = await background.job(turnId);
  const actor = await readAssistantActor(store.sql, job.owner_email);
  const controller = new AbortController();
  // Stop is persistent and publication checks the same row atomically.
  const timer = setInterval(async () => {
    try { if ((await store.getTurn(turnId, actor.email)).status !== "running") controller.abort(); }
    catch { controller.abort(); }
  }, 500);
  try {
    const run = await getDefaultTravelAssistant().startTurn({ actor,
      conversationId: job.conversation_id, clientTurnId: job.client_turn_id, message: job.input_text,
      allowedTools: job.allowed_tools,
      signal: controller.signal, accepted: { turn: await store.getTurn(turnId, actor.email),
        conversation: await store.getConversation(job.conversation_id, actor.email), replayed: false } });
    for await (const event of run.events) {
      if (event.type === "accepted") await background.append(turnId, { type: "progress", runId: turnId, phase: "running", label: "assistantExtra.progress.preparing" });
      else await background.append(turnId, { ...event, segment });
    }
  } catch (error) {
    controller.abort();
    await store.failTurn(turnId, assistantFault(error).code, segment, failureDiagnostic(error, "worker"));
  } finally { clearInterval(timer); }
}
