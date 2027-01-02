import { cache } from "react";
import { after, NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { auth, ownerEmail } from "../auth";
import { resolveLocalAdminViewer, resolveLocalPersonaSwitcher } from "./runtime-config.mjs";
import { LOCAL_PERSONA_COOKIE, resolveLocalViewerSelection } from "./local-personas.mjs";
import { userActivityIsDue } from "./user-activity.mjs";
import { getStoredUser, recordUserActivity } from "./user-repository";

const recordActivity = (viewer) => recordUserActivity(viewer).catch(() => {
  console.error("Unable to record authenticated user activity");
  return null;
});

// Every page waits for this, so it costs one read. The activity timestamp is
// written after the response, except for a user without a row yet.
async function withRecordedActivity(viewer) {
  if (!viewer) return null;
  let stored = null;
  try {
    stored = await getStoredUser(viewer.email);
    if (!stored) stored = await recordActivity(viewer);
    else if (userActivityIsDue(stored.last_active_at)) after(() => recordActivity(viewer));
  } catch {
    console.error("Unable to resolve authenticated user");
  }
  const displayName = stored?.displayName || viewer.name;
  const role = viewer.isOwner ? "owner" : stored?.role === "admin" ? "admin" : "member";
  return { ...viewer, name: displayName, displayName, role, isAdmin: role !== "member", leadsTrips: Boolean(stored?.leadsTrips) };
}

// The layout and the page both need the viewer: resolve it once per render.
export const getViewer = cache(async function getViewer() {
  const localAdminViewer = resolveLocalAdminViewer();
  if (localAdminViewer) {
    const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
    const selection = resolveLocalViewerSelection({
      localAdminViewer,
      headerEmail: requestHeaders.get("x-local-viewer-email"),
      anonymousHeader: requestHeaders.get("x-local-viewer-anonymous"),
      personaCookie: cookieStore.get(LOCAL_PERSONA_COOKIE)?.value,
    });
    if (!selection) return null;
    const localEmail = selection.email;
    const localName = requestHeaders.get("x-local-viewer-name")?.trim() || selection.name;
    return withRecordedActivity({
      email: localEmail,
      name: localName,
      image: null,
      isOwner: localEmail === localAdminViewer.email,
      authMode: "local-dev",
      localPersonaSwitcher: resolveLocalPersonaSwitcher(),
    });
  }

  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) return null;
  return withRecordedActivity({
    email,
    name: session.user.name || email.split("@")[0],
    image: session.user.image || null,
    isOwner: email === ownerEmail(),
    authMode: "google",
  });
});

export async function requireAuthenticated() {
  const viewer = await getViewer();
  return viewer
    ? { viewer, response: null }
    : {
        viewer: null,
        response: NextResponse.json({ error: "Bạn cần đăng nhập bằng Google" }, { status: 401 }),
      };
}

export async function requireOwner() {
  const viewer = await getViewer();
  return viewer?.isOwner
    ? null
    : NextResponse.json({ error: "Chỉ chủ lịch mới có quyền chỉnh sửa" }, { status: 403 });
}

export async function requireAdmin() {
  const viewer = await getViewer();
  return viewer?.isAdmin
    ? null
    : NextResponse.json({ error: "Chỉ admin mới có quyền chỉnh sửa" }, { status: 403 });
}
