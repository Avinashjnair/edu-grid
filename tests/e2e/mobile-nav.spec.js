// @ts-check
/** §2.6 Mobile (375px): navbar shows institution name; hamburger opens sidebar; backdrop closes it. */
const { test, expect } = require('@playwright/test');
const { USERS, DASHBOARDS, uiLogin } = require('../support/helpers');

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

test.describe('Mobile navigation', () => {
  test.beforeEach(async ({ page }) => { await uiLogin(page, USERS.studentA, DASHBOARDS.studentA); });

  test('navbar shows the institution name and the sidebar starts hidden', async ({ page }) => {
    await expect(page.locator('#mobile-navbar')).toBeVisible();
    await expect(page.locator('#institution-name')).toHaveText(/Greenwood International School/);
    await expect(page.locator('#sidebar')).not.toBeInViewport();
    await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'false');
  });

  test('hamburger opens the slide-in sidebar; backdrop click closes it', async ({ page }) => {
    await page.click('#menu-toggle');
    await expect(page.locator('#sidebar')).toBeInViewport();
    await expect(page.locator('#sidebar-backdrop')).toBeVisible();
    await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#sidebar-institution-name')).toContainText(/Greenwood/);

    // The sidebar covers the left part of the screen; tap the exposed backdrop on the right.
    await page.locator('#sidebar-backdrop').click({ position: { x: 350, y: 400 } });
    await expect(page.locator('#sidebar')).not.toBeInViewport();
    await expect(page.locator('#sidebar-backdrop')).toBeHidden();
  });

  test('choosing a nav item navigates and closes the sidebar', async ({ page }) => {
    await page.click('#menu-toggle');
    await page.click('#nav-results');
    await expect(page).toHaveURL(/#\/results/);
    await expect(page.locator('#sidebar')).not.toBeInViewport();
    await expect(page.locator('#results-table')).toBeVisible();
  });

  test('Escape closes the sidebar', async ({ page }) => {
    await page.click('#menu-toggle');
    await expect(page.locator('#sidebar')).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sidebar')).not.toBeInViewport();
  });

  test('no horizontal overflow at 375px', async ({ page }) => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
