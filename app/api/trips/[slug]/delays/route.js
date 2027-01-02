import { NextResponse } from "next/server";
import { apiError } from "../../../../../lib/api-response";
import { getViewer } from "../../../../../lib/auth";
import { applyScheduleDelay } from "../../../../../lib/schedule-delay-repository";
import { requireTripAccess } from "../../../../../lib/trip-access-repository";
import { expireTravelPlansCache } from "../../../../../lib/trip-cache";
import { parseScheduleDelayInput, readJsonBody } from "../../../../../lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request, context) {
  const { slug } = await context.params;
  const viewer = await getViewer();
  try {
    const { trip } = await requireTripAccess(viewer, slug, "adjustDelay");
    const input = parseScheduleDelayInput(await readJsonBody(request));
    const plan = await applyScheduleDelay(viewer, { slug, tripId: trip.id, ...input });
    expireTravelPlansCache();
    return NextResponse.json(plan, { status: 201 });
  } catch (error) { return apiError(error); }
}
