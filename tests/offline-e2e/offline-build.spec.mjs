import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const activity = (id, startDate, start, end, title, extra = {}) => ({
  id, startDate, endDate: startDate, start, end, displayEnd: null, type: "Visit", icon: "📍", title, detail: "", refs: [],
  branchId: null, placeId: null, skipped: false, fixedTime: null, reservationContacts: [], ...extra,
});
const plan = {
  trip: { slug: "sample", title: "Tōkyō mùa lá đỏ", startDate: "2032-04-01", endDate: "2032-04-02", timezone: "Asia/Tokyo", location: "Tokyo", currency: "JPY" },
  sources: [{ number: 1, kind: "route", routeStart: "Ueno", routeEnd: "Asakusa", title: "Route", host: "google.com", url: "https://www.google.com/maps/dir/Ueno/Asakusa" }],
  places: [{ id: "7", name: "Sensō-ji", address: "2-3-1 Asakusa, Taito City", latitude: null, longitude: null, website: null, googleMapsUrl: null, googlePlaceId: null, notes: "Đi cổng phía đông" }],
  backbone: [
    activity("1", "2032-04-01", "09:00", "10:00", "Chùa Sensō-ji", { placeId: "7", refs: [1] }),
    activity("2", "2032-04-01", "11:00", "12:30", "Ăn trưa", { type: "Reservation", reservationContacts: [{ name: "Nhà hàng", phone: "+81 3 1234 5678", dial: null, link: null }] }),
    activity("3", "2032-04-02", "08:00", "09:00", "Ra ga", { skipped: true }),
  ],
  branchGroups: [],
};
const suggestions = [{ id: 1, activityId: "2", kind: "comment", body: "Mang tiền mặt", status: "open", hidden: false, author: { name: "An" } }];
const library = readFileSync(new URL("../../lib/offline-trip.mjs", import.meta.url), "utf8");

for (const [locale, latest, mapName] of [["vi", "Mở lịch mới nhất", "Mở Sensō-ji trong Google Maps"], ["ja", "最新の予定を開く", "Sensō-jiをGoogleマップで開く"]]) {
  test(`the production build opens the saved trip without a connection (${locale})`, async ({ page, context }, testInfo) => {
    const problems = [];
    page.on("pageerror", (error) => problems.push(error.message));
    await page.clock.install({ time: new Date("2032-04-01T00:30:00Z") });
    // The saved copy itself is made by the tracker; offline.spec.mjs covers that against a database.
    await page.goto("/offline");
    await page.evaluate(async ([source, input]) => {
      const { saveOfflineTrip } = await import(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
      if (!await saveOfflineTrip(input)) throw new Error("Nothing was saved");
      await navigator.serviceWorker.ready;
    }, [library, { plan, suggestions, locale }]);

    // Loading took real time; hold the clock so the countdown is exact.
    await page.clock.pauseAt(new Date("2032-04-01T00:40:00Z"));
    await context.setOffline(true);
    // The tracker has already loaded the extra alphabets its trip needs. This page has not,
    // and the system font stands in for them.
    page.on("requestfailed", (failed) => { if (!/\/api\/activity|\.woff2/.test(failed.url())) problems.push(failed.url()); });
    await page.goto("/?trip=sample");
    await expect(page).toHaveURL(/\/offline$/);
    await expect(page.getByRole("heading", { level: 1, name: plan.trip.title })).toBeVisible();
    const now = page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Chùa Sensō-ji" }) });
    await expect(now.getByText("20:00")).toBeVisible();
    await page.clock.runFor(60_000);
    await expect(now.getByText("19:00")).toBeVisible();
    await expect(page.getByRole("link", { name: /\+81 3 1234 5678/ })).toHaveAttribute("href", "tel:+81312345678");
    await expect(page.getByText("Mang tiền mặt")).toBeVisible();
    await expect(page.getByRole("link", { name: mapName }).first()).toBeVisible();
    for (const [width, height] of [[320, 760], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: testInfo.outputPath(`offline-${width}.png`), fullPage: true });
    }
    await page.getByRole("link", { name: latest }).click();
    await expect(page.getByRole("heading", { level: 1, name: plan.trip.title })).toBeVisible();
    expect(problems).toEqual([]);

    await context.setOffline(false);
    await page.getByRole("link", { name: latest }).click();
    await expect(page).toHaveURL(/trip=sample/);
    // Signed out, so the copy is removed.
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([]);
  });
}
