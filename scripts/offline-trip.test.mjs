import test from "node:test";
import assert from "node:assert/strict";
import { assetUrls, offlineTripRecord } from "../lib/offline-trip.mjs";

test("the saved trip leaves out expenses, emails and hidden notes", () => {
  const note = { id: 1, activityId: null, kind: "comment", body: "Bring cash", status: "open", hidden: false, author: { name: "An", email: "an@example.com" } };
  const record = offlineTripRecord({
    plan: { trip: { slug: "a" }, sources: [], places: [], backbone: [], branchGroups: [], expenses: [1], lastDelay: { actorEmail: "an@example.com" } },
    suggestions: [note, { ...note, id: 2, hidden: true }, { ...note, id: 3, status: "rejected" }],
    savedAt: "2030-01-01T00:00:00.000Z",
  });
  assert.deepEqual(Object.keys(record.plan), ["trip", "sources", "places", "backbone", "branchGroups"]);
  assert.deepEqual(record.notes, [{ id: 1, activityId: null, kind: "comment", body: "Bring cash", author: "An" }]);
  assert.ok(!JSON.stringify(record).includes("@"));
});

test("page files are found in tags and in the embedded page data", () => {
  const html = String.raw`<link href="/_next/static/chunks/a.css?dpl=1"><script src="/_next/static/chunks/b.js"></script>
    <script>push([1,"I[1,[\"/_next/static/chunks/b.js\",\"static/chunks/c.js\"]]"])</script><link href="/_next/static/media/f.woff2">`;
  assert.deepEqual(assetUrls(html), ["/_next/static/chunks/a.css?dpl=1", "/_next/static/chunks/b.js", "/_next/static/chunks/c.js", "/_next/static/media/f.woff2"]);
});
