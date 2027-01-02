import { expect, permissionTest } from "./permission-fixture.mjs";

const test = permissionTest;
const saved = (page) => page.evaluate(async () => {
  const cache = await caches.open("travel-plan-offline");
  return Boolean(await cache.match("/offline") && await cache.match("/offline/trip.json"));
});

test("opening a trip saves it for offline use and signing out removes it", async ({ browser, request, permissionFixture: f }) => {
  test.setTimeout(90_000);
  const note = `Meet at the gate ${f.marker}`;
  expect((await request.post(`/api/trips/${f.slug}/suggestions`, { headers: f.headers.leader, data: { activityId: null, kind: "comment", body: note } })).status()).toBe(201);
  const context = await browser.newContext({ serviceWorkers: "allow", viewport: { width: 320, height: 760 }, extraHTTPHeaders: f.headers.member });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`/?trip=${f.slug}`);
  await expect(page.getByRole("button", { name: "Thêm khoản chi cho Matrix start" })).toBeVisible();
  await expect.poll(() => saved(page), { timeout: 40_000 }).toBe(true);
  const copy = await page.evaluate(async () => (await (await caches.open("travel-plan-offline")).match("/offline/trip.json")).text());
  expect(copy).toContain(note);
  expect(copy).not.toMatch(/@example\.com|expense/i);

  // tests/offline-e2e opens the copy itself: development pages cannot start offline.
  await context.setOffline(true);
  await page.goto("/");
  await expect(page).toHaveURL(/\/offline$/);
  await context.setOffline(false);
  await page.goto("/offline");
  await expect(page.getByRole("heading", { level: 1, name: f.plan.trip.title })).toBeVisible();
  await expect(page.getByText(note)).toBeVisible();
  await page.getByRole("link", { name: "Mở lịch mới nhất" }).click();
  await expect(page.getByRole("button", { name: "Thêm khoản chi cho Matrix start" })).toBeVisible();
  await page.goto("/admin/trips");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect.poll(() => page.evaluate(() => caches.keys()).catch(() => null)).toEqual([]);
  await context.setOffline(true);
  await expect(page.goto("/")).rejects.toThrow(/ERR_INTERNET_DISCONNECTED|ERR_FAILED/);
  await context.close();
  expect(errors).toEqual([]);
});
