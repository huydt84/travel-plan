import { notFound } from "next/navigation";
import { getViewer } from "../../lib/auth";
import { contentVersion } from "../../lib/conditional-json.mjs";
import { resolveAgenticV1Config } from "../../lib/v1/config.mjs";
import { getDefaultTravelAssistant } from "../../lib/v1/travel-assistant.mjs";
import { AssistantAccess, AssistantWorkspace } from "../../components/screens";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, normalizeLocale, translate } from "../../lib/i18n.mjs";

export async function generateMetadata() {
  const locale = normalizeLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return { title: translate(locale, "assistant.title") };
}
export const dynamic = "force-dynamic";

export default async function AgenticTravelPage({ searchParams }) {
  if (!resolveAgenticV1Config().enabled) notFound();
  const viewer = await getViewer();
  if (!viewer?.email || !(viewer.isAdmin || viewer.leadsTrips)) return <AssistantAccess viewer={viewer} />;

  const params = await searchParams;
  let workspace;
  try {
    workspace = await getDefaultTravelAssistant().loadWorkspace({ actor: viewer, tripSlug: typeof params.trip === "string" ? params.trip : null, conversationId: typeof params.conversation === "string" ? params.conversation : null });
  } catch (error) {
    if (error.status === 404) notFound();
    throw error;
  }
  // Matches the first API read, which is independent of the trip in the address.
  const version = contentVersion({ ...workspace, selectedTripSlug: null });
  return <AssistantWorkspace initialWorkspace={workspace} initialVersion={version} viewer={viewer} />;
}
