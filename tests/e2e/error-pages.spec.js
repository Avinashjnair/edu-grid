// @ts-check
/** §2.6 Error pages & protected paths. */
const { test, expect } = require('@playwright/test');

test.describe('Error pages & blocked paths', () => {
  test('unknown page renders the custom 404 page', async ({ page }) => {
    const res = await page.goto('/non-existent-page');
    expect(res.status()).toBe(404);
    await expect(page.locator('[data-error-page="404"]')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.locator('#back-to-dashboard')).toHaveAttribute('href', '/');
  });

  test('uploads/test.pdf direct URL → 403', async ({ request }) => {
    expect((await request.get('/uploads/test.pdf')).status()).toBe(403);
  });

  for (const path of ['/config/database.php', '/includes/auth.php', '/database/seed_stg.sql', '/database/schema.sql', '/.env', '/docs/LLD.md', '/public/dashboard/admin.html']) {
    test(`sensitive path ${path} is not served`, async ({ request }) => {
      const r = await request.get(path);
      expect([403, 404]).toContain(r.status());
      expect(await r.text()).not.toMatch(/<\?php|CREATE TABLE|password_hash/);
    });
  }

  for (const code of ['403', '404', '500']) {
    test(`errors/${code}.html is a styled page with a way back`, async ({ page }) => {
      await page.goto(`/errors/${code}.html`);
      await expect(page.locator(`[data-error-page="${code}"]`)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Back to Dashboard' })).toBeVisible();
    });
  }

  test('security headers are present', async ({ request }) => {
    const r = await request.get('/login.html');
    const h = r.headers();
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toMatch(/DENY|SAMEORIGIN/i);
  });
});
