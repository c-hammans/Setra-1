import { expect, test } from "@playwright/test";

test.use({viewport:{width:320,height:820}});

test("settings failure leaves the feed usable and retry restores saved settings",async({page})=>{
  await page.goto("/test-plan-adjustment?notificationCentre=settings");
  const notice=page.getByRole("button",{name:/^Coaching .*Your coach left feedback/});
  await expect(notice).toBeVisible();
  await expect(page.getByText(/Nothing was changed/)).toBeVisible();
  await expect(page.getByRole("button",{name:"Save notification settings"})).toHaveCount(0);
  const unread=page.getByRole("button",{name:/^Unread/});
  await unread.focus();
  await page.keyboard.press("Space");
  await expect(unread).toHaveAttribute("aria-pressed","true");
  const dismiss=page.getByRole("button",{name:/^Dismiss/});
  const target=(await dismiss.boundingBox())!;
  expect(Math.min(target.width,target.height)).toBeGreaterThanOrEqual(44);

  await page.getByRole("button",{name:"Restore fixture connection"}).click();
  await page.getByRole("button",{name:"Retry settings"}).click();
  const preference=page.getByRole("checkbox",{name:"Coaching in-app notifications"});
  await expect(preference).not.toBeChecked();
  await preference.focus();
  await page.keyboard.press("Space");
  await expect(preference).toBeChecked();

  // The fixture deliberately never answers markRead.
  await notice.click();
  await expect(page).toHaveURL(/\/profile$/);
});

test("feed failure can be retried without replacing loaded settings",async({page})=>{
  await page.goto("/test-plan-adjustment?notificationCentre=feed");
  const preference=page.getByRole("checkbox",{name:"Coaching in-app notifications"});
  await expect(preference).not.toBeChecked();
  await preference.focus();
  await page.keyboard.press("Space");
  await expect(preference).toBeChecked();
  await expect(page.getByText("Notifications could not be loaded.")).toBeVisible();

  await page.getByRole("button",{name:"Restore fixture connection"}).click();
  await page.getByRole("button",{name:"Retry notifications"}).click();
  await expect(page.getByRole("button",{name:/^Coaching .*Your coach left feedback/})).toBeVisible();
  await expect(preference).toBeChecked();
});
