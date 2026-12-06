// @ts-check
/** §2.1 Login UI: redirects per role, inline errors, server-side dashboard guard. */
const { test, expect } = require('@playwright/test');
const { USERS, DASHBOARDS, PASSWORD, uiLogin } = require('../support/helpers');

test.describe('Login page', () => {
  for (const [key, path] of Object.entries(DASHBOARDS)) {
    test(`${USERS[key]} lands on ${path}`, async ({ page }) => {
      await uiLogin(page, USERS[key], path);
      await expect(page.locator('#page-title')).not.toBeEmpty();
    });
  }

  test('wrong password shows an inline error and stays on /login.html', async ({ page }) => {
    await page.goto('/login.html');
    await page.fill('#email', USERS.facultyB);
    await page.fill('#password', 'Definitely@Wrong1');
    await page.click('#login-btn');
    await expect(page.locator('#login-error')).toBeVisible();
    await expect(page.locator('#login-error')).toContainText(/invalid email or password/i);
    await expect(page).toHaveURL(/login\.html/);
    await expect(page.locator('body')).not.toContainText(/Stack trace|Fatal error|SQLSTATE/);
  });

  test('empty form shows a validation message', async ({ page }) => {
    await page.goto('/login.html');
    await page.click('#login-btn');
    await expect(page.locator('#login-error')).toBeVisible();
  });

  test('signed-out visit to a dashboard redirects to /login.html', async ({ page }) => {
    await page.goto('/dashboard/admin.html');
    await expect(page).toHaveURL(/\/login\.html/);
  });

  test('a student cannot open the admin dashboard (redirected to own dashboard)', async ({ page }) => {
    await uiLogin(page, USERS.studentA, DASHBOARDS.studentA);
    await page.goto('/dashboard/admin.html');
    await expect(page).toHaveURL(/dashboard\/student\.html/);
  });

  test('root URL routes a signed-in user to their dashboard', async ({ page }) => {
    await uiLogin(page, USERS.parentA, DASHBOARDS.parentA);
    await page.goto('/');
    await expect(page).toHaveURL(/dashboard\/parent\.html/);
  });

  test('already signed-in user visiting /login.html is sent to the dashboard', async ({ page }) => {
    await uiLogin(page, USERS.facultyA, DASHBOARDS.facultyA);
    await page.goto('/login.html');
    await expect(page).toHaveURL(/dashboard\/faculty\.html/);
  });

  test('password field toggles visibility', async ({ page }) => {
    await page.goto('/login.html');
    await page.fill('#password', PASSWORD);
    await page.click('#toggle-password');
    await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  });
});
