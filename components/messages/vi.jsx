"use client";

import dynamic from "next/dynamic";
import { ready, registerLocale } from "./areas";

// next/dynamic needs each import spelled out to announce its chunk in the HTML the
// server sends, so the gates cannot be built from the importers.
registerLocale("vi", {
  gates: {
    "core": dynamic(() => import("../../lib/messages/vi/core.mjs").then(ready("vi", "core"))),
    "trip": dynamic(() => import("../../lib/messages/vi/trip.mjs").then(ready("vi", "trip"))),
    "tracker": dynamic(() => import("../../lib/messages/vi/tracker.mjs").then(ready("vi", "tracker"))),
    "admin": dynamic(() => import("../../lib/messages/vi/admin.mjs").then(ready("vi", "admin"))),
    "editor": dynamic(() => import("../../lib/messages/vi/editor.mjs").then(ready("vi", "editor"))),
    "dialogs": dynamic(() => import("../../lib/messages/vi/dialogs.mjs").then(ready("vi", "dialogs"))),
    "access": dynamic(() => import("../../lib/messages/vi/access.mjs").then(ready("vi", "access"))),
    "collections": dynamic(() => import("../../lib/messages/vi/collections.mjs").then(ready("vi", "collections"))),
    "companion": dynamic(() => import("../../lib/messages/vi/companion.mjs").then(ready("vi", "companion"))),
    "assistant": dynamic(() => import("../../lib/messages/vi/assistant.mjs").then(ready("vi", "assistant"))),
    "assistant-admin": dynamic(() => import("../../lib/messages/vi/assistant-admin.mjs").then(ready("vi", "assistant-admin"))),
    "invitations": dynamic(() => import("../../lib/messages/vi/invitations.mjs").then(ready("vi", "invitations"))),
    "invitations-admin": dynamic(() => import("../../lib/messages/vi/invitations-admin.mjs").then(ready("vi", "invitations-admin"))),
    "requests": dynamic(() => import("../../lib/messages/vi/requests.mjs").then(ready("vi", "requests"))),
    "requests-admin": dynamic(() => import("../../lib/messages/vi/requests-admin.mjs").then(ready("vi", "requests-admin"))),
    "users": dynamic(() => import("../../lib/messages/vi/users.mjs").then(ready("vi", "users"))),
  },
  importers: {
    "core": () => import("../../lib/messages/vi/core.mjs"),
    "trip": () => import("../../lib/messages/vi/trip.mjs"),
    "tracker": () => import("../../lib/messages/vi/tracker.mjs"),
    "admin": () => import("../../lib/messages/vi/admin.mjs"),
    "editor": () => import("../../lib/messages/vi/editor.mjs"),
    "dialogs": () => import("../../lib/messages/vi/dialogs.mjs"),
    "access": () => import("../../lib/messages/vi/access.mjs"),
    "collections": () => import("../../lib/messages/vi/collections.mjs"),
    "companion": () => import("../../lib/messages/vi/companion.mjs"),
    "assistant": () => import("../../lib/messages/vi/assistant.mjs"),
    "assistant-admin": () => import("../../lib/messages/vi/assistant-admin.mjs"),
    "invitations": () => import("../../lib/messages/vi/invitations.mjs"),
    "invitations-admin": () => import("../../lib/messages/vi/invitations-admin.mjs"),
    "requests": () => import("../../lib/messages/vi/requests.mjs"),
    "requests-admin": () => import("../../lib/messages/vi/requests-admin.mjs"),
    "users": () => import("../../lib/messages/vi/users.mjs"),
  },
});

export default function LocaleReady({ children }) {
  return children;
}
