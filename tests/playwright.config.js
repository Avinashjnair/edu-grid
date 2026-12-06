// @ts-check
/**
 * Edu-Grid Playwright config — API + browser E2E in one suite.
 *
 *   npm test                                   # local: boots `php -S` on :8000 with a fresh SQLite e2e DB
 *   BASE_URL=https://stg.example npx playwright test -c tests/playwright.config.js
 *
 * When BASE_URL points at a remote STG server, no local server is started and the
 * database is NOT reset — STG must be seeded with database/seed_stg.sql beforehand.
 * Never point this suite at PROD: it creates, updates and deletes data.
 */
const { defineConfig, devices } = require('@playwright/test');
const path = require('path');

const BASE_URL = process.env.BASE_URL || 'http://localhost:8000';
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(BASE_URL);
const ROOT = path.resolve(__dirname, '..');
const PHP = process.env.PHP_BIN || 'php';
const DB_PATH = process.env.EDUGRID_DB_PATH || 'database/e2e.sqlite';
const port = new URL(BASE_URL).port || '8000';

module.exports = defineConfig({
  testDir: __dirname,
  // The suite shares one seeded database, so specs run serially.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: path.join(ROOT, 'playwright-report') }]],
  outputDir: path.join(ROOT, 'test-results'),
  globalSetup: require.resolve('./support/global-setup.js'),
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    extraHTTPHeaders: { Accept: 'application/json' },
  },
  projects: [
    { name: 'api', testMatch: /api\/.*\.spec\.js/ },
    { name: 'e2e', testMatch: /e2e\/(?!academic-rollover).*\.spec\.js/, use: { ...devices['Desktop Chrome'] } },
    // Rollover changes the active academic year, so it runs last.
    { name: 'rollover', testMatch: /e2e\/academic-rollover\.spec\.js/, dependencies: ['api', 'e2e'], use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: LOCAL ? {
    command: `"${PHP}" -S localhost:${port} router.php`,
    cwd: ROOT,
    url: `${BASE_URL.replace(/\/$/, '')}/login.html`,
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'ignore', // php -S logs every request to stderr
    timeout: 60_000,
    env: { EDUGRID_DB_PATH: DB_PATH, EDUGRID_APP_ENV: 'testing' },
  } : undefined,
});

module.exports.LOCAL = LOCAL;
