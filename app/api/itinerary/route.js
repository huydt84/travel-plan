import { NextResponse } from "next/server";
import { getCachedItinerary } from "../../../lib/trip-cache";
import { getViewer } from "../../../lib/auth";
import { listVisibleTrips, requireTripAccess } from "../../../lib/trip-access-repository";
import { apiError } from "../../../lib/api-response";
import { conditionalJson } from "../../../lib/conditional-json.mjs";
import { compactItinerary } from "../../../lib/itinerary-wire.mjs";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSlug = searchParams.get("slug");
  const viewer = await getViewer();

  try {
    const slug = requestedSlug || (await listVisibleTrips(viewer))[0]?.slug;
    if (!slug) return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    await requireTripAccess(viewer, slug, "view", { allowAdmin: false });
    const itinerary = await getCachedItinerary(slug);
    // The app asks for the compact form and expands it; other callers get the full plan.
    return conditionalJson(request, searchParams.has("compact") ? compactItinerary(itinerary) : itinerary);
  } catch (error) {
    return apiError(error);
  }
}
