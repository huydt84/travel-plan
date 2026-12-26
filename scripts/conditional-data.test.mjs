import assert from "node:assert/strict";
import test from "node:test";
import { conditionalJson, contentVersion } from "../lib/conditional-json.mjs";
import { fetchIfChanged, responseVersion } from "../lib/fetch-if-changed.mjs";
import { compactItinerary, expandItinerary } from "../lib/itinerary-wire.mjs";
import { resolveActiveItinerary } from "../lib/schedule-branching.mjs";

const activity = (id, branchId = null) => ({ id, branchId, title: `Activity ${id}` });
const plan = () => {
  const backbone = [activity("1"), activity("2")];
  const branchGroups = [{
    id: "7", anchorActivityId: "1", selectedBranchId: "71",
    branches: [
      { id: "70", label: "Sunny", isDefault: true, itinerary: [activity("3", "70")] },
      { id: "71", label: "Rain", isDefault: false, itinerary: [activity("4", "71")] },
    ],
  }];
  return { trip: { slug: "kamakura" }, sources: [], places: [], backbone, branchGroups,
    itinerary: resolveActiveItinerary(backbone, branchGroups) };
};

test("a compact plan expands to the plan the server resolved", () => {
  const received = JSON.parse(JSON.stringify(compactItinerary(plan())));
  assert.equal("itinerary" in received, false);
  assert.deepEqual(expandItinerary(received), plan());
  assert.equal(expandItinerary(null), null);
});

const withServer = async (bodies, run) => {
  const original = globalThis.fetch;
  globalThis.fetch = async (path, options) => conditionalJson(new Request(`http://localhost${path}`, options), bodies.current);
  try { await run(); } finally { globalThis.fetch = original; }
};

test("an unchanged body is not sent again, a changed one is", async () => {
  const bodies = { current: { items: [1] } };
  await withServer(bodies, async () => {
    const first = await fetchIfChanged("/data", null);
    assert.deepEqual(await first.json(), { items: [1] });
    assert.equal(first.headers.get("cache-control"), "private, no-store");
    const version = responseVersion(first);
    assert.equal(version, contentVersion(bodies.current));
    assert.equal(await fetchIfChanged("/data", version), null);
    bodies.current = { items: [1, 2] };
    assert.deepEqual(await (await fetchIfChanged("/data", version)).json(), { items: [1, 2] });
  });
});

test("a tag weakened by a compressing proxy still matches", () => {
  const version = contentVersion({ a: 1 });
  const request = new Request("http://localhost/data", { headers: { "if-none-match": `"other", W/"${version}"` } });
  assert.equal(conditionalJson(request, { a: 1 }).status, 304);
});
