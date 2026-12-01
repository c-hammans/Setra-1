import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, timezoneId: "Australia/Melbourne" });

test("Today shows the installed build timestamp, unchanged by a reload", async ({ page }) => {
  test.skip(process.env.SETRA_E2E_LOCAL_ONLY !== "1", "Run against a preview without Supabase credentials");
  await page.goto("/");
  const stamp = page.locator(".home-build-stamp");
  const time = stamp.locator("time");
  await expect(stamp).toBeVisible();
  await expect(time).toHaveText(/(?:AEST|AEDT)/);
  const timestamp = await time.getAttribute("datetime");
  expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  const header = (await page.locator(".topbar").boundingBox())!;
  expect((await stamp.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);

  await page.reload();
  await expect(time).toHaveAttribute("datetime", timestamp!);
  await page.goto("/?tab=plan");
  await expect(stamp).toHaveCount(0);
});

test("Today hydrates using the device's day when it differs from the server", async ({ page }) => {
  test.skip(process.env.SETRA_E2E_LOCAL_ONLY !== "1", "Run against a preview without Supabase credentials");
  await page.clock.setFixedTime(new Date("2026-05-23T15:00:00Z"));
  const hydrationErrors: string[] = [];
  page.on("pageerror", error => {
    if (/hydration|didn't match|Minified React error #418/i.test(error.message)) hydrationErrors.push(error.message);
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Sunday 24 May 2026, selected/ })).toBeVisible();
  await page.getByRole("button", { name: "Weekly Preview", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Your week" })).toBeVisible();
  expect(hydrationErrors).toEqual([]);
});
