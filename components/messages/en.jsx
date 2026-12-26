"use client";

import dynamic from "next/dynamic";
import { ready, registerLocale } from "./areas";

// next/dynamic needs each import spelled out to announce its chunk in the HTML the
// server sends, so the gates cannot be built from the importers.
registerLocale("en", {
  gates: {
    "core": dynamic(() => import("../../lib/messages/en/core.mjs").then(ready("en", "core"))),
    "trip": dynamic(() => import("../../lib/messages/en/trip.mjs").then(ready("en", "trip"))),
    "tracker": dynamic(() => import("../../lib/messages/en/tracker.mjs").then(ready("en", "tracker"))),
    "admin": dynamic(() => import("../../lib/messages/en/admin.mjs").then(ready("en", "admin"))),
    "editor": dynamic(() => import("../../lib/messages/en/editor.mjs").then(ready("en", "editor"))),
    "dialogs": dynamic(() => import("../../lib/messages/en/dialogs.mjs").then(ready("en", "dialogs"))),
    "access": dynamic(() => import("../../lib/messages/en/access.mjs").then(ready("en", "access"))),
    "collections": dynamic(() => import("../../lib/messages/en/collections.mjs").then(ready("en", "collections"))),
    "companion": dynamic(() => import("../../lib/messages/en/companion.mjs").then(ready("en", "companion"))),
    "assistant": dynamic(() => import("../../lib/messages/en/assistant.mjs").then(ready("en", "assistant"))),
    "assistant-admin": dynamic(() => import("../../lib/messages/en/assistant-admin.mjs").then(ready("en", "assistant-admin"))),
    "invitations": dynamic(() => import("../../lib/messages/en/invitations.mjs").then(ready("en", "invitations"))),
    "invitations-admin": dynamic(() => import("../../lib/messages/en/invitations-admin.mjs").then(ready("en", "invitations-admin"))),
    "requests": dynamic(() => import("../../lib/messages/en/requests.mjs").then(ready("en", "requests"))),
    "requests-admin": dynamic(() => import("../../lib/messages/en/requests-admin.mjs").then(ready("en", "requests-admin"))),
    "users": dynamic(() => import("../../lib/messages/en/users.mjs").then(ready("en", "users"))),
  },
  importers: {
    "core": () => import("../../lib/messages/en/core.mjs"),
    "trip": () => import("../../lib/messages/en/trip.mjs"),
    "tracker": () => import("../../lib/messages/en/tracker.mjs"),
    "admin": () => import("../../lib/messages/en/admin.mjs"),
    "editor": () => import("../../lib/messages/en/editor.mjs"),
    "dialogs": () => import("../../lib/messages/en/dialogs.mjs"),
    "access": () => import("../../lib/messages/en/access.mjs"),
    "collections": () => import("../../lib/messages/en/collections.mjs"),
    "companion": () => import("../../lib/messages/en/companion.mjs"),
    "assistant": () => import("../../lib/messages/en/assistant.mjs"),
    "assistant-admin": () => import("../../lib/messages/en/assistant-admin.mjs"),
    "invitations": () => import("../../lib/messages/en/invitations.mjs"),
    "invitations-admin": () => import("../../lib/messages/en/invitations-admin.mjs"),
    "requests": () => import("../../lib/messages/en/requests.mjs"),
    "requests-admin": () => import("../../lib/messages/en/requests-admin.mjs"),
    "users": () => import("../../lib/messages/en/users.mjs"),
  },
});

export default function LocaleReady({ children }) {
  return children;
}
