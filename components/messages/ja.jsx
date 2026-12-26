"use client";

import dynamic from "next/dynamic";
import { ready, registerLocale } from "./areas";

// next/dynamic needs each import spelled out to announce its chunk in the HTML the
// server sends, so the gates cannot be built from the importers.
registerLocale("ja", {
  gates: {
    "core": dynamic(() => import("../../lib/messages/ja/core.mjs").then(ready("ja", "core"))),
    "trip": dynamic(() => import("../../lib/messages/ja/trip.mjs").then(ready("ja", "trip"))),
    "tracker": dynamic(() => import("../../lib/messages/ja/tracker.mjs").then(ready("ja", "tracker"))),
    "admin": dynamic(() => import("../../lib/messages/ja/admin.mjs").then(ready("ja", "admin"))),
    "editor": dynamic(() => import("../../lib/messages/ja/editor.mjs").then(ready("ja", "editor"))),
    "dialogs": dynamic(() => import("../../lib/messages/ja/dialogs.mjs").then(ready("ja", "dialogs"))),
    "access": dynamic(() => import("../../lib/messages/ja/access.mjs").then(ready("ja", "access"))),
    "collections": dynamic(() => import("../../lib/messages/ja/collections.mjs").then(ready("ja", "collections"))),
    "companion": dynamic(() => import("../../lib/messages/ja/companion.mjs").then(ready("ja", "companion"))),
    "assistant": dynamic(() => import("../../lib/messages/ja/assistant.mjs").then(ready("ja", "assistant"))),
    "assistant-admin": dynamic(() => import("../../lib/messages/ja/assistant-admin.mjs").then(ready("ja", "assistant-admin"))),
    "invitations": dynamic(() => import("../../lib/messages/ja/invitations.mjs").then(ready("ja", "invitations"))),
    "invitations-admin": dynamic(() => import("../../lib/messages/ja/invitations-admin.mjs").then(ready("ja", "invitations-admin"))),
    "requests": dynamic(() => import("../../lib/messages/ja/requests.mjs").then(ready("ja", "requests"))),
    "requests-admin": dynamic(() => import("../../lib/messages/ja/requests-admin.mjs").then(ready("ja", "requests-admin"))),
    "users": dynamic(() => import("../../lib/messages/ja/users.mjs").then(ready("ja", "users"))),
  },
  importers: {
    "core": () => import("../../lib/messages/ja/core.mjs"),
    "trip": () => import("../../lib/messages/ja/trip.mjs"),
    "tracker": () => import("../../lib/messages/ja/tracker.mjs"),
    "admin": () => import("../../lib/messages/ja/admin.mjs"),
    "editor": () => import("../../lib/messages/ja/editor.mjs"),
    "dialogs": () => import("../../lib/messages/ja/dialogs.mjs"),
    "access": () => import("../../lib/messages/ja/access.mjs"),
    "collections": () => import("../../lib/messages/ja/collections.mjs"),
    "companion": () => import("../../lib/messages/ja/companion.mjs"),
    "assistant": () => import("../../lib/messages/ja/assistant.mjs"),
    "assistant-admin": () => import("../../lib/messages/ja/assistant-admin.mjs"),
    "invitations": () => import("../../lib/messages/ja/invitations.mjs"),
    "invitations-admin": () => import("../../lib/messages/ja/invitations-admin.mjs"),
    "requests": () => import("../../lib/messages/ja/requests.mjs"),
    "requests-admin": () => import("../../lib/messages/ja/requests-admin.mjs"),
    "users": () => import("../../lib/messages/ja/users.mjs"),
  },
});

export default function LocaleReady({ children }) {
  return children;
}
