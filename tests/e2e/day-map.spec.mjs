import { expect, permissionTest as test } from "./permission-fixture.mjs";

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkqAcAAIUAgUW0RjgAAAAASUVORK5CYII=", "base64");

test("the day map numbers located stops, lists the rest and links to Google Maps", async ({ browser, request, permissionFixture: f }, testInfo) => {
  const source = async (data) => {
    const response = await request.post(`/api/trips/${f.slug}/sources`, { headers: f.headers.leader, data });
    expect(response.status()).toBe(201);
    return (await response.json()).number;
  };
  const numbers = [
    await source({ title: "To the tower", kind: "route", routeStart: "Station", routeEnd: "Tower", url: "https://www.google.com/maps/dir/?api=1&origin=35.6812,139.7671&destination=35.6586,139.7454" }),
    await source({ title: "To the park", kind: "route", routeStart: "Tower", routeEnd: "Park", url: "https://www.google.com/maps/dir/?api=1&origin=35.6586,139.7454&destination=35.6720,139.7560" }),
  ];
  for (const [index, number] of numbers.entries()) {
    expect((await request.patch(`/api/trips/${f.slug}/schedule/${f.plan.backbone[index].id}`, { headers: f.headers.leader, data: { refs: [number] } })).status()).toBe(200);
  }

  const context = await browser.newContext({ extraHTTPHeaders: f.headers.member });
  let online = true;
  await context.route("https://tile.openstreetmap.org/**", (route) => online ? route.fulfill({ contentType: "image/png", body: PIXEL }) : route.abort());
  const page = await context.newPage();
  for (const viewport of [{ width: 320, height: 760 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport);
    await page.goto(`/?trip=${f.slug}`);
    await page.getByRole("button", { name: "Bản đồ", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Bản đồ trong ngày" });
    const pins = dialog.locator(".leaflet-marker-icon");
    await expect(pins).toHaveText(["1", "2"]);
    await expect(dialog.getByText("OpenStreetMap")).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Chưa có vị trí" }).locator("+ ul")).toContainText("Matrix rejoin");
    await expect(dialog.getByRole("link", { name: "Mở Matrix start trong Google Maps" })).toHaveAttribute("href", /query=35\.6586,139\.7454$/);
    const map = await dialog.getByRole("region").boundingBox();
    for (const pin of await pins.all()) {
      const box = await pin.locator("span").boundingBox();
      expect(box.x >= map.x && box.y >= map.y && box.x + box.width <= map.x + map.width && box.y + box.height <= map.y + map.height).toBe(true);
    }
    const frame = await dialog.boundingBox();
    expect(frame.x >= 0 && frame.y >= 0 && frame.x + frame.width <= viewport.width && frame.y + frame.height <= viewport.height).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`day-map-${viewport.width}.png`) });
    await dialog.getByRole("button", { name: /Matrix segment/ }).click();
    await expect(dialog.locator(".leaflet-popup")).toContainText("2. Matrix segment");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Bản đồ", exact: true })).toBeFocused();
  }
  online = false;
  await page.reload();
  await page.getByRole("button", { name: "Bản đồ", exact: true }).click();
  await expect(page.getByText("Không tải được ảnh bản đồ. Kiểm tra kết nối mạng.")).toBeVisible();
  await context.close();
});
