import { expect, gotoHealthy, itineraryTest as test } from "./fixtures.mjs";

// Phone browsers shrink only the visual viewport when the keyboard opens; fixed
// elements keep the full height. Desktop Chromium has no keyboard, so this reports
// one the same way: a smaller visible area, optionally scrolled down (iOS).
const openKeyboard = (page, height, offsetTop = 0) => page.evaluate(([keyboard, top]) => {
  const viewport = window.visualViewport;
  Object.defineProperty(viewport, "height", { configurable: true, get: () => window.innerHeight - keyboard });
  Object.defineProperty(viewport, "offsetTop", { configurable: true, get: () => top });
  viewport.dispatchEvent(new Event("resize"));
}, [height, offsetTop]);

const closeKeyboard = (page) => page.evaluate(() => {
  delete window.visualViewport.height;
  delete window.visualViewport.offsetTop;
  window.visualViewport.dispatchEvent(new Event("resize"));
});

const phones = [
  { name: "phone", width: 320, height: 760, keyboard: 300, scrolled: 0 },
  { name: "phone scrolled by the browser", width: 390, height: 760, keyboard: 336, scrolled: 120 },
  { name: "small phone", width: 320, height: 568, keyboard: 260, scrolled: 0 },
  { name: "phone on its side", width: 667, height: 375, keyboard: 200, scrolled: 0 },
];

const dialogs = {
  "display name": {
    path: () => "/requests",
    open: async (page) => {
      await page.getByRole("button", { name: /^Mở menu tài khoản của/ }).click();
      await page.getByRole("button", { name: "Đổi tên hiển thị", exact: true }).click();
      return page.getByRole("dialog", { name: "Đổi tên hiển thị" });
    },
  },
  "trip date shift": {
    path: (slug) => `/admin/trips?trip=${slug}`,
    open: async (page) => {
      await page.getByRole("button", { name: "Chọn ngày…" }).click();
      return page.getByRole("dialog", { name: "Dời ngày chuyến đi" });
    },
  },
};

for (const [name, { path, open }] of Object.entries(dialogs)) {
  test(`${name} dialog stays usable above the phone keyboard`, async ({ page, tripSlug }) => {
    for (const phone of phones) await test.step(phone.name, async () => {
      await page.setViewportSize({ width: phone.width, height: phone.height });
      await gotoHealthy(page, path(tripSlug));
      const dialog = await open(page);
      const input = dialog.locator("input");
      await expect(input).toBeFocused();
      const resting = await dialog.boundingBox();

      await openKeyboard(page, phone.keyboard, phone.scrolled);
      const top = phone.scrolled;
      const bottom = phone.scrolled + phone.height - phone.keyboard;
      const visible = async (locator) => {
        const box = await locator.boundingBox();
        return box.y >= top - 1 && box.y + box.height <= bottom + 1;
      };
      await expect.poll(() => visible(dialog), `${phone.name}: dialog within the visible area`).toBe(true);
      expect.soft(await visible(input), `${phone.name}: field visible while typing`).toBe(true);
      // Longer dialogs scroll inside themselves; every button has to be reachable.
      for (const button of await dialog.getByRole("button").all()) {
        await button.scrollIntoViewIfNeeded();
        expect.soft(await visible(button), `${phone.name}: ${await button.textContent()} reachable`).toBe(true);
      }

      await closeKeyboard(page);
      await expect.poll(async () => (await dialog.boundingBox()).y).toBe(resting.y);
    });
  });
}
