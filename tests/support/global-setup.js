/**
 * Local runs: rebuild the e2e SQLite database from schema + seed_stg.sql so every run
 * starts from the same known state (birthdays and countdowns are relative to today).
 * Remote runs (BASE_URL set to STG) are left untouched.
 */
const { execFileSync } = require('child_process');
const path = require('path');

module.exports = async (config) => {
  const baseURL = config.projects[0].use.baseURL;
  if (!/^https?:\/\/(localhost|127\.0\.0\.1)/.test(baseURL) || process.env.SKIP_DB_RESET) return;
  const root = path.resolve(__dirname, '..', '..');
  execFileSync(process.env.PHP_BIN || 'php', ['database/install.php', '--fresh', '--seed=stg'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, EDUGRID_DB_PATH: process.env.EDUGRID_DB_PATH || 'database/e2e.sqlite' },
  });
};
