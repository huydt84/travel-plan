import { randomUUID } from "node:crypto";
import { compileBatch } from "../../lib/v1/batch-proposal.mjs";
import { createBatchStore } from "../../lib/v1/batch-store.mjs";
import { readAssistantActor } from "../../lib/v1/background.mjs";
import { createContextService } from "../../lib/v1/context.mjs";
import { createAssistantStore } from "../../lib/v1/store.mjs";
import { expect, permissionTest } from "./permission-fixture.mjs";

const test = permissionTest.extend({
  // A second trip that the Leader belongs to but does not lead.
  otherTrip: async ({ request, permissionFixture: f }, provide) => {
    const slug = `other-${f.marker}`;
    expect((await request.post("/api/trips", { headers: f.headers.admin, data: {
      slug, title: `Hidden ${f.marker}`, startDate: "2032-05-01", endDate: "2032-05-01", timezone: "Asia/Tokyo", location: "Osaka", memberEmails: [f.people.leader.email],
    } })).status()).toBe(201);
    const [trip] = await f.sql`SELECT id::TEXT FROM trips WHERE slug=${slug}`;
    await provide({ slug, id: trip.id });
    await f.sql`DELETE FROM assistant_conversations WHERE owner_email=${f.people.leader.email}`;
    await f.sql`DELETE FROM assistant_policy_overrides WHERE email=${f.people.leader.email}`;
    await request.delete(`/api/trips/${slug}`, { headers: f.headers.owner });
  },
});

test("a Leader reaches only the trips they lead, and a Member has no assistant", async ({ request, baseURL, permissionFixture: f, otherTrip }) => {
  const get = (path, person = "leader") => request.get(`/api/v1/assistant/${path}`, { headers: f.headers[person] });
  expect(await (await get("access")).json()).toMatchObject({ enabled: true, daily: 10, weekly: 40, isOwner: false });
  for (const person of ["member", "outsider"]) expect((await get("access", person)).status()).toBe(403);
  expect((await get("access", "anonymous")).status()).toBe(401);

  const trips = (await (await get("context?kind=trip")).json()).items;
  expect(trips.map((trip) => trip.parent.slug)).toEqual([f.slug]);
  expect((await (await get(`context?q=${f.marker}`)).json()).items.every((item) => item.parent.slug === f.slug)).toBe(true);
  expect((await (await get("context?kind=collection")).json()).items).toEqual([]);
  expect((await get(`context?slug=${otherTrip.slug}`)).status()).toBe(404);
  const hidden = await (await get(`context?kind=trip&id=${otherTrip.id}`)).json();
  expect(hidden.available).toBe(false);
  expect(JSON.stringify(hidden)).not.toContain("Hidden");
  expect((await (await get(`context?kind=trip&id=${otherTrip.id}`, "admin")).json()).available).toBe(true);

  const turn = await request.post(`/api/v1/trips/${otherTrip.slug}/assistant/turns`, {
    headers: { ...f.headers.leader, origin: baseURL }, data: { clientTurnId: randomUUID(), conversationId: null, message: "Read this trip" },
  });
  expect(turn.status()).toBe(404);
  const actor = await readAssistantActor(f.sql, f.people.leader.email);
  expect(actor).toMatchObject({ isAdmin: false, isOwner: false, leadsTrips: true });
  await expect(createContextService({ sql: f.sql }).targetSnapshot(actor, { kind: "trip", id: otherTrip.id })).rejects.toMatchObject({ code: "TRIP_NOT_FOUND" });
});

test("a Leader's lower limit holds in the database until the owner changes it", async ({ request, baseURL, permissionFixture: f, otherTrip }) => {
  expect(otherTrip.id).toBeTruthy();
  const store = createAssistantStore({ sql: f.sql }), email = f.people.leader.email;
  const ask = async () => {
    const accepted = await store.acceptRequest({ ownerEmail: email, clientTurnId: randomUUID(), conversationId: null, input: "Question", title: "Limit", leaseMs: 60_000, maxTurnsPerHour: 100 });
    await store.publishTurn({ turnId: accepted.turn.id, output: "Done", citations: [] });
  };
  for (let count = 0; count < 10; count += 1) await ask();
  await expect(ask()).rejects.toMatchObject({ code: "PA002" });

  const endpoint = `/api/admin/assistant/admins/${encodeURIComponent(email)}`;
  const policy = { enabled: true, daily: 11, weekly: "inherit", model: "inherit", effort: "default", version: 0 };
  expect((await request.patch(endpoint, { headers: { ...f.headers.admin, origin: baseURL }, data: policy })).status()).toBe(403);
  const saved = await request.patch(endpoint, { headers: { ...f.headers.owner, origin: baseURL }, data: policy });
  expect(saved.status()).toBe(200);
  expect((await saved.json()).admins.find((person) => person.email === email)).toMatchObject({ role: "leader", access: { daily: 11, weekly: 40 } });
  await ask();
  await expect(ask()).rejects.toMatchObject({ code: "PA002" });
});

test("a proposal is refused when its author no longer leads the trip", async ({ request, permissionFixture: f, otherTrip }) => {
  expect(otherTrip.id).toBeTruthy();
  const email = f.people.leader.email, store = createAssistantStore({ sql: f.sql }), batches = createBatchStore(f.sql, "local-agentic-v1-secret");
  const actor = await readAssistantActor(f.sql, email);
  const [trip] = await f.sql`SELECT id::TEXT FROM trips WHERE slug=${f.slug}`;
  const propose = async (title) => {
    const [row] = await f.sql`SELECT plan_revision FROM trips WHERE id=${trip.id}`;
    const snapshot = { tripId: trip.id, revision: Number(row.plan_revision), trip: f.plan.trip, sources: [], places: [], backbone: [], branchGroups: [] };
    const args = { operations: [{ kind: "place.create", draftId: "place", trip: { id: trip.id }, value: { name: title, address: "Tokyo" } }] };
    const accepted = await store.acceptRequest({ ownerEmail: actor.email, clientTurnId: randomUUID(), conversationId: null, input: title, title, leaseMs: 60_000, maxTurnsPerHour: 100 });
    return batches.stage({ turnId: accepted.turn.id, call: { id: randomUUID(), arguments: args }, compiled: compileBatch(args, [snapshot]), citations: [], usedContext: [], email });
  };
  const allowed = await propose("Saved by Leader");
  await batches.approve(allowed.id, email, allowed.confirmationToken);
  expect(await f.sql`SELECT actor_role FROM trip_audit_events WHERE trip_id=${trip.id} AND action='assistant.batch_applied'`).toEqual([{ actor_role: "member" }]);

  const stale = await propose("Never saved");
  // They still lead another trip, so only the check at approval can stop this.
  const own = `still-leads-${f.marker}`;
  expect((await request.post("/api/trips", { headers: f.headers.leader, data: { slug: own, title: "Still leads", startDate: "2032-06-01", endDate: "2032-06-01", timezone: "Asia/Tokyo", location: "Tokyo", memberEmails: [] } })).status()).toBe(201);
  try {
    expect((await request.put(`/api/trips/${f.slug}/members/${encodeURIComponent(f.people.member.email)}/leader`, { headers: f.headers.leader })).ok()).toBe(true);
    await expect(batches.approve(stale.id, email, stale.confirmationToken)).rejects.toMatchObject({ code: "PA003" });
    expect((await f.sql`SELECT name FROM saved_places WHERE trip_id=${trip.id}`).map((place) => place.name)).toEqual(["Saved by Leader"]);
  } finally {
    await request.delete(`/api/trips/${own}`, { headers: f.headers.owner });
  }
});

test("Leaders open the assistant from their trip; Members see no button", async ({ browser, permissionFixture: f, otherTrip }, testInfo) => {
  expect(otherTrip.id).toBeTruthy();
  for (const person of ["leader", "member"]) {
    const context = await browser.newContext({ viewport: { width: 320, height: 760 }, extraHTTPHeaders: f.headers[person] });
    const page = await context.newPage();
    await page.goto(`/?trip=${f.slug}`);
    await expect(page.getByRole("button", { name: "Thêm khoản chi cho Matrix start" })).toBeVisible();
    const launcher = page.getByRole("button", { name: /^Trợ lý/ });
    if (person === "member") await expect(launcher).toHaveCount(0);
    else {
      await launcher.first().click();
      await expect(page.getByRole("textbox").last()).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("leader-assistant-320.png") });
    }
    await context.close();
  }
});
