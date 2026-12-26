import { expect, gotoHealthy, test } from "./fixtures.mjs";
import { permissionTest } from "./permission-fixture.mjs";

for (const viewport of [{ width: 320, height: 760 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  permissionTest(`tracker separates administration from trip management at ${viewport.width}px`, async ({ browser, request, permissionFixture: f }, testInfo) => {
    for (const role of ["owner", "admin"]) {
      expect((await request.get("/api/trips", { headers: f.headers[role] })).status()).toBe(200);
      await f.sql`INSERT INTO trip_participants(trip_id,user_email,role,added_by_email)
        SELECT id,${f.people[role].email},'member',${f.people.leader.email} FROM trips WHERE slug=${f.slug}`;
    }
    for (const role of ["owner", "admin", "leader", "member"]) {
      const context = await browser.newContext({ viewport, extraHTTPHeaders: f.headers[role] });
      try {
        const page = await context.newPage();
        await gotoHealthy(page, `/?trip=${f.slug}`);
        const header = page.locator("header#top");
        const adminLink = header.getByRole("link", { name: "Quản trị", exact: true });
        const personalLink = header.getByRole("link", { name: "Quản lý", exact: true });
        if (role === "owner" || role === "admin") {
          await expect(adminLink).toBeVisible();
          await expect(adminLink).toHaveAttribute("href", `/admin/trips?trip=${f.slug}`);
          await expect(personalLink).toHaveCount(0);
          const box = await adminLink.boundingBox();
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
          await page.screenshot({ path: testInfo.outputPath(`${role}-admin-link.png`) });
          await adminLink.click();
          await expect(page).toHaveURL(`/admin/trips?trip=${f.slug}`);
          await expect(page.getByRole("navigation", { name: "Khu vực quản lý" })).toBeVisible();
        } else {
          await expect(adminLink).toHaveCount(0);
          if (role === "leader") {
            await expect(personalLink).toBeVisible();
            await expect(personalLink).toHaveAttribute("href", `/trips/manage?trip=${f.slug}`);
          } else {
            await expect(personalLink).toHaveCount(0);
          }
        }
      } finally {
        await context.close();
      }
    }
  });
}

test("owner can navigate all admin responsibilities without a full-page failure", async ({ page }) => {
  await gotoHealthy(page, "/admin/trips");
  const adminNav = page.getByRole("navigation", { name: "Khu vực quản lý" });

  await adminNav.getByRole("link", { name: /Yêu cầu/ }).click();
  await expect(page).toHaveURL(/\/admin\/requests$/);
  await expect(page.getByRole("heading", { level: 1, name: "Yêu cầu chuyến đi" })).toBeVisible();

  await adminNav.getByRole("link", { name: /Lời rủ/ }).click();
  await expect(page).toHaveURL(/\/admin\/invitations$/);
  await expect(page.getByRole("heading", { level: 2, name: "Quyền gửi lời rủ" })).toBeVisible();

  await page.getByRole("link", { name: /Lịch sử gửi/ }).click();
  await expect(page).toHaveURL(/\/admin\/invitations\?view=history$/);
  await expect(page.getByRole("heading", { level: 2, name: "Lịch sử gửi" })).toBeVisible();

  await adminNav.getByRole("link", { name: "Người dùng" }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
  await expect(page.getByRole("heading", { level: 1, name: "Người dùng" })).toBeVisible();

  await page.getByRole("link", { name: "Lịch trình" }).click();
  await expect(page).toHaveURL(/\/admin\/trips$/);
  await expect(page.getByRole("heading", { level: 1, name: "Quản lý lịch" })).toBeVisible();
});

test("invitation admin tabs preserve URL-backed state after reload", async ({ page }) => {
  await gotoHealthy(page, "/admin/invitations?view=history");

  await expect(page.getByRole("link", { name: /Lịch sử gửi/ })).toHaveAttribute("aria-current", "page");
  await page.reload();
  await expect(page.getByRole("link", { name: /Lịch sử gửi/ })).toHaveAttribute("aria-current", "page");

  await page.getByRole("link", { name: /Yêu cầu quyền/ }).click();
  await expect(page).toHaveURL(/\/admin\/invitations$/);
  await expect(page.getByRole("link", { name: /Yêu cầu quyền/ })).toHaveAttribute("aria-current", "page");
});
