import { NextResponse } from "next/server";
import { apiError } from "../../../../../../lib/api-response";
import { getViewer } from "../../../../../../lib/auth";
import { undoLatestDelay } from "../../../../../../lib/schedule-delay-repository";
import { requireTripAccess } from "../../../../../../lib/trip-access-repository";
import { expireTravelPlansCache } from "../../../../../../lib/trip-cache";
import { ValidationError } from "../../../../../../lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function DELETE(_request, context) {
  const { slug, delayId } = await context.params;
  const viewer = await getViewer();
  try {
    const { trip } = await requireTripAccess(viewer, slug, "adjustDelay");
    if (!/^\d{1,18}$/.test(delayId)) throw new ValidationError("delayId must be a positive integer");
    const plan = await undoLatestDelay(viewer, { slug, tripId: trip.id, delayId });
    expireTravelPlansCache();
    return NextResponse.json(plan);
  } catch (error) { return apiError(error); }
}
