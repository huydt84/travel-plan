import { after } from "next/server";
import { conditionalJson } from "../../../../../lib/conditional-json.mjs";
import { createBackgroundStore } from "../../../../../lib/v1/background-store.mjs";
import { dispatchAssistantJobs } from "../../../../../lib/v1/dispatch.js";
import { assistantErrorResponse, requireV1Actor } from "../../../../../lib/v1/http.mjs";
import { getDefaultTravelAssistant } from "../../../../../lib/v1/travel-assistant.mjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request) {
  try {
    const actor = await requireV1Actor();
    const pending = await createBackgroundStore().pendingContinuations(actor.email);
    if (pending.length) after(() => Promise.all(pending.map((job) => dispatchAssistantJobs(job.id))));
    const url = new URL(request.url);
    const workspace = await getDefaultTravelAssistant().loadWorkspace({
      actor,
      clientTurnId: url.searchParams.get("request"),
      before: url.searchParams.get("before"),
      historyBefore: url.searchParams.get("historyBefore"),
      allTrips: url.searchParams.get("allTrips") === "1",
      tripSlug: url.searchParams.get("trip"),
      conversationId: url.searchParams.get("conversation"),
    });
    return conditionalJson(request, workspace);
  } catch (error) {
    return assistantErrorResponse(error);
  }
}
