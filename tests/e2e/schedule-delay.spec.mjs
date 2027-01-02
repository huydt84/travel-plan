import { expect, permissionTest as test } from "./permission-fixture.mjs";

test.use({ actionTimeout: 8_000 });

const TIMEZONE = "Asia/Tokyo";
// The server uses its own clock, so the schedule is built around the present. Close to
// midnight the day would end in the middle of it; another zone is then at midday.
const zoneWithRoom = () => [TIMEZONE, "Europe/London", "America/Los_Angeles"].find((zone) => {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  return hour >= 1 && hour < 17;
});
const local = (timezone, offsetMinutes) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(Date.now() + offsetMinutes * 60_000)).map(({ type, value }) => [type, value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};

const liveTrip = async (request, f, t) => {
  const timezone = zoneWithRoom();
  const slug = `delay-${f.marker}`;
  const { date } = local(timezone, 0);
  const trip = await request.post("/api/trips", { headers: f.headers.leader, data: { slug, title: "Delay lab", startDate: date, endDate: date, timezone, location: "Kyoto", memberEmails: [f.people.member.email] } });
  expect(trip.status(), await trip.text()).toBe(201);
  const ids = {};
  for (const [title, from, to, type] of t) {
    const start = local(timezone, from), end = local(timezone, to);
    const created = await request.post(`/api/trips/${slug}/schedule`, { headers: f.headers.leader, data: { startDate: start.date, start: start.time, endDate: end.date, end: end.time, title, type, icon: "📍", detail: "", refs: [], displayEnd: title === "Garden walk" ? "late" : null } });
    expect(created.status(), await created.text()).toBe(201);
    ids[title] = (await created.json()).id;
  }
  const plan = async () => (await request.get(`/api/itinerary?slug=${slug}`, { headers: f.headers.member })).json();
  return { slug, ids, plan };
};
const itemOf = (plan, title) => plan.itinerary.find((item) => item.title === title);

test("a member fits a delay into the day, sees it applied, and undoes it", async ({ browser, request, permissionFixture: f }, testInfo) => {
  const { slug, plan } = await liveTrip(request, f, [["Garden walk", -30, 60, "Walk"], ["Long tea ceremony with a title that wraps", 60, 120, "Cafe"], ["Express train", 130, 240, "Transit"]]);
  try {
    const original = await plan();
    for (const viewport of [{ width: 320, height: 760 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
      const context = await browser.newContext({ viewport, extraHTTPHeaders: f.headers.member });
      const page = await context.newPage();
      await page.goto(`/?trip=${slug}`);
      await page.getByRole("button", { name: "Đang trễ giờ?" }).filter({ visible: true }).click();
      const dialog = page.getByRole("dialog", { name: "Đang trễ giờ" });
      await expect(dialog.getByText("Rút ngắn 20 phút")).toBeVisible();
      await expect(dialog.getByText("Vẫn kịp mọi giờ cố định.")).toBeVisible();

      // Two hours cannot fit: saving waits until enough is skipped.
      await dialog.getByRole("radio", { name: "120 phút" }).check();
      await expect(dialog.getByText(/Không kịp “Express train”/)).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Cập nhật lịch" })).toBeDisabled();
      for (const control of await dialog.getByRole("button").all()) expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
      const box = await dialog.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      await page.screenshot({ path: testInfo.outputPath(`delay-conflict-${viewport.width}.png`) });

      await dialog.getByRole("radio", { name: "60 phút" }).check();
      await dialog.getByRole("button", { name: /^Bỏ qua Long tea/ }).click();
      await dialog.getByRole("button", { name: "Cập nhật lịch" }).click();
      await expect(dialog).toHaveCount(0);
      const changed = await plan();
      expect(itemOf(changed, "Long tea ceremony with a title that wraps").skipped).toBe(true);
      expect(itemOf(changed, "Garden walk").end).not.toBe(itemOf(original, "Garden walk").end);
      expect(itemOf(changed, "Garden walk").displayEnd).toBeNull();
      expect(itemOf(changed, "Express train")).toEqual(itemOf(original, "Express train"));
      await expect(page.getByText(`${f.people.member.name} đã dời lịch 60 phút.`)).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`delay-applied-${viewport.width}.png`) });

      await page.getByRole("button", { name: "Hoàn tác" }).click();
      await expect(page.getByRole("button", { name: "Hoàn tác" })).toHaveCount(0);
      expect((await plan()).itinerary).toEqual(original.itinerary);
      await context.close();
    }
    const audit = await (await request.get(`/api/admin/trips/${slug}/audit`, { headers: f.headers.admin })).json();
    expect(audit.events.map((event) => event.action)).toEqual(expect.arrayContaining(["schedule.delayed", "schedule.delay_undone"]));
  } finally { await request.delete(`/api/trips/${slug}`, { headers: f.headers.leader }); }
});

test("a delay that differs from its preview, or an undo after an edit, changes nothing", async ({ request, permissionFixture: f }) => {
  const { slug, ids, plan } = await liveTrip(request, f, [["Garden walk", -30, 60, "Walk"], ["Lunch", 60, 120, "Lunch"]]);
  try {
    const endpoint = `/api/trips/${slug}/delays`;
    const { planScheduleDelay, delayFingerprint } = await import("../../lib/schedule-delay.mjs");
    const before = await plan();
    const input = { minutes: 30, skipIds: [], preview: delayFingerprint(planScheduleDelay({ plan: before, now: new Date(), minutes: 30 })) };
    expect((await request.post(endpoint, { headers: f.headers.outsider, data: input })).status()).toBe(404);
    expect((await request.post(endpoint, { headers: f.headers.member, data: { ...input, minutes: 31 } })).status()).toBe(400);
    const stale = await request.post(endpoint, { headers: f.headers.member, data: { ...input, minutes: 45 } });
    expect([stale.status(), (await stale.json()).code]).toEqual([409, "SCHEDULE_DELAY_STALE"]);
    expect((await plan()).itinerary).toEqual(before.itinerary);

    // Two people reporting the same delay must not move the day twice.
    const both = await Promise.all([1, 2].map(() => request.post(endpoint, { headers: f.headers.member, data: input })));
    expect(both.map((response) => response.status()).sort()).toEqual([201, 409]);
    const { lastDelay } = await plan();
    expect((await request.patch(`/api/trips/${slug}/schedule/${ids.Lunch}`, { headers: f.headers.leader, data: { end: itemOf(before, "Lunch").end } })).status()).toBe(200);
    expect((await request.delete(`${endpoint}/${lastDelay.id}`, { headers: f.headers.member })).status()).toBe(409);
    expect((await plan()).lastDelay.id).toBe(lastDelay.id);
  } finally { await request.delete(`/api/trips/${slug}`, { headers: f.headers.leader }); }
});

test("the editor stores a fixed time only when it differs from the type's guess", async ({ page, request, permissionFixture: f }) => {
  await page.setExtraHTTPHeaders(f.headers.leader);
  await page.goto(`/?trip=${f.slug}`);
  const activity = f.plan.backbone[0];
  const card = page.locator(`.timeline-item[id="${activity.id}"]`);
  await card.getByRole("button", { name: "Sửa", exact: true }).click();
  await card.getByRole("checkbox", { name: /Giờ cố định/ }).check();
  await card.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(card.locator("form")).toHaveCount(0);
  const saved = await (await request.get(`/api/trips/${f.slug}/schedule/${activity.id}`, { headers: f.headers.leader })).json();
  expect(saved.fixedTime).toBe(true);
});
