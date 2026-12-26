// Every catalog, for the server and tests. Client code must not import this file:
// it loads one locale and the areas on screen through components/messages.
import viCore from "./vi/core.mjs";
import viTrip from "./vi/trip.mjs";
import viTracker from "./vi/tracker.mjs";
import viAdmin from "./vi/admin.mjs";
import viEditor from "./vi/editor.mjs";
import viDialogs from "./vi/dialogs.mjs";
import viAccess from "./vi/access.mjs";
import viCollections from "./vi/collections.mjs";
import viCompanion from "./vi/companion.mjs";
import viAssistant from "./vi/assistant.mjs";
import viAssistantAdmin from "./vi/assistant-admin.mjs";
import viInvitations from "./vi/invitations.mjs";
import viInvitationsAdmin from "./vi/invitations-admin.mjs";
import viRequests from "./vi/requests.mjs";
import viRequestsAdmin from "./vi/requests-admin.mjs";
import viUsers from "./vi/users.mjs";
import viServer from "./vi/server.mjs";
import enCore from "./en/core.mjs";
import enTrip from "./en/trip.mjs";
import enTracker from "./en/tracker.mjs";
import enAdmin from "./en/admin.mjs";
import enEditor from "./en/editor.mjs";
import enDialogs from "./en/dialogs.mjs";
import enAccess from "./en/access.mjs";
import enCollections from "./en/collections.mjs";
import enCompanion from "./en/companion.mjs";
import enAssistant from "./en/assistant.mjs";
import enAssistantAdmin from "./en/assistant-admin.mjs";
import enInvitations from "./en/invitations.mjs";
import enInvitationsAdmin from "./en/invitations-admin.mjs";
import enRequests from "./en/requests.mjs";
import enRequestsAdmin from "./en/requests-admin.mjs";
import enUsers from "./en/users.mjs";
import enServer from "./en/server.mjs";
import jaCore from "./ja/core.mjs";
import jaTrip from "./ja/trip.mjs";
import jaTracker from "./ja/tracker.mjs";
import jaAdmin from "./ja/admin.mjs";
import jaEditor from "./ja/editor.mjs";
import jaDialogs from "./ja/dialogs.mjs";
import jaAccess from "./ja/access.mjs";
import jaCollections from "./ja/collections.mjs";
import jaCompanion from "./ja/companion.mjs";
import jaAssistant from "./ja/assistant.mjs";
import jaAssistantAdmin from "./ja/assistant-admin.mjs";
import jaInvitations from "./ja/invitations.mjs";
import jaInvitationsAdmin from "./ja/invitations-admin.mjs";
import jaRequests from "./ja/requests.mjs";
import jaRequestsAdmin from "./ja/requests-admin.mjs";
import jaUsers from "./ja/users.mjs";
import jaServer from "./ja/server.mjs";

export const catalogs = {
  vi: {
    "core": viCore,
    "trip": viTrip,
    "tracker": viTracker,
    "admin": viAdmin,
    "editor": viEditor,
    "dialogs": viDialogs,
    "access": viAccess,
    "collections": viCollections,
    "companion": viCompanion,
    "assistant": viAssistant,
    "assistant-admin": viAssistantAdmin,
    "invitations": viInvitations,
    "invitations-admin": viInvitationsAdmin,
    "requests": viRequests,
    "requests-admin": viRequestsAdmin,
    "users": viUsers,
    "server": viServer,
  },
  en: {
    "core": enCore,
    "trip": enTrip,
    "tracker": enTracker,
    "admin": enAdmin,
    "editor": enEditor,
    "dialogs": enDialogs,
    "access": enAccess,
    "collections": enCollections,
    "companion": enCompanion,
    "assistant": enAssistant,
    "assistant-admin": enAssistantAdmin,
    "invitations": enInvitations,
    "invitations-admin": enInvitationsAdmin,
    "requests": enRequests,
    "requests-admin": enRequestsAdmin,
    "users": enUsers,
    "server": enServer,
  },
  ja: {
    "core": jaCore,
    "trip": jaTrip,
    "tracker": jaTracker,
    "admin": jaAdmin,
    "editor": jaEditor,
    "dialogs": jaDialogs,
    "access": jaAccess,
    "collections": jaCollections,
    "companion": jaCompanion,
    "assistant": jaAssistant,
    "assistant-admin": jaAssistantAdmin,
    "invitations": jaInvitations,
    "invitations-admin": jaInvitationsAdmin,
    "requests": jaRequests,
    "requests-admin": jaRequestsAdmin,
    "users": jaUsers,
    "server": jaServer,
  },
};
