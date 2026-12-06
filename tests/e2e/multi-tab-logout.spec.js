// @ts-check
/** §2.1 Multi-tab session sync: logout in tab 1 → refreshing tab 2 cleanly redirects to /login.html. */
const { test, expect } = require('@playwright/test');

test('Multi-tab logout redirects second tab cleanly', async ({ context }) => {
  const page1 = await context.newPage();
  const page2 = await context.newPage();

  await page1.goto('/login.html');
  await page1.fill('#email', 'admin.a@edugrid.test');
  await page1.fill('#password', 'TestPass@123');
  await page1.click('#login-btn');
  await expect(page1).toHaveURL(/dashboard\/admin/);

  await page2.goto('/dashboard/admin.html');
  await expect(page2).toHaveURL(/dashboard\/admin/);
  await expect(page2.locator('#logout-btn')).toBeAttached();

  // Logout in Tab 1, then refresh Tab 2
  await page1.click('#logout-btn');
  await expect(page1).toHaveURL(/login\.html/);

  const responses = [];
  page2.on('response', (r) => responses.push(r.status()));
  await page2.reload();
  await expect(page2).toHaveURL(/login\.html/);
  await expect(page2.locator('#login-btn')).toBeVisible();
  expect(responses.filter((s) => s >= 500)).toEqual([]);
});

test('API calls from a stale tab redirect to login instead of erroring', async ({ context }) => {
  const page1 = await context.newPage();
  await page1.goto('/login.html');
  await page1.fill('#email', 'faculty.a@edugrid.test');
  await page1.fill('#password', 'TestPass@123');
  await page1.click('#login-btn');
  await expect(page1).toHaveURL(/dashboard\/faculty/);

  const page2 = await context.newPage();
  await page2.goto('/dashboard/faculty.html#/overview');
  await expect(page2.locator('#logout-btn')).toBeAttached();

  await page1.click('#logout-btn');
  await expect(page1).toHaveURL(/login\.html/);

  // Navigating within the SPA in tab 2 triggers an API call → 401 → login page.
  await page2.click('#nav-marks');
  await expect(page2).toHaveURL(/login\.html/);
});
