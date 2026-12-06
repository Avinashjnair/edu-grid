// @ts-check
/** §2.1 Authentication: login, 401, rate limit (429), Bearer tokens, CSRF, password change guard. */
const { test, expect } = require('@playwright/test');
const { USERS, IDS, PASSWORD, uniq, apiAs, mobileToken } = require('../support/helpers');

test.describe('Auth API', () => {
  test('valid login sets a session; me.php returns School A institution_id', async ({ request }) => {
    const res = await request.post('/api/auth/login.php', { data: { email: USERS.adminA, password: PASSWORD } });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.redirect).toBe('/dashboard/admin.html');
    expect(body.data.user.role).toBe('ADMIN');
    expect(body.data.user).not.toHaveProperty('password_hash');
    expect(res.headers()['set-cookie'] || '').toMatch(/HttpOnly/i);

    const me = await request.get('/api/auth/me.php');
    expect(me.status()).toBe(200);
    const meBody = await me.json();
    expect(meBody.data.institution_id).toBe(IDS.schoolA);
    expect(meBody.data.csrf_token).toBeTruthy();
    expect(meBody.data.dashboard).toBe('/dashboard/admin.html');
  });

  test('wrong password → 401 JSON envelope without internals', async ({ request }) => {
    const res = await request.post('/api/auth/login.php', { data: { email: USERS.facultyB, password: 'Wrong@Pass1' } });
    expect(res.status()).toBe(401);
    expect(res.headers()['content-type']).toContain('application/json');
    const text = await res.text();
    const body = JSON.parse(text);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('INVALID_CREDENTIALS');
    expect(text).not.toMatch(/Stack trace|\.php|PDOException|SQLSTATE/i);
  });

  test('unknown email gets the same generic 401 (no account enumeration)', async ({ request }) => {
    const res = await request.post('/api/auth/login.php', { data: { email: `nobody.${uniq()}@edugrid.test`, password: 'Wrong@Pass1' } });
    expect(res.status()).toBe(401);
    expect((await res.json()).error.code).toBe('INVALID_CREDENTIALS');
  });

  test('malformed login body → 400 validation error', async ({ request }) => {
    const res = await request.post('/api/auth/login.php', { data: { email: 'not-an-email' } });
    expect(res.status()).toBe(400);
    expect((await res.json()).success).toBe(false);
  });

  test('6th failed login within 15 minutes → 429 Too Many Requests', async ({ request }) => {
    // A throwaway address so the lockout never affects the seeded accounts.
    const email = `bruteforce.${uniq()}@edugrid.test`;
    for (let i = 1; i <= 5; i++) {
      const r = await request.post('/api/auth/login.php', { data: { email, password: `Wrong@${i}xyz` } });
      expect(r.status(), `attempt ${i}`).toBe(401);
    }
    const sixth = await request.post('/api/auth/login.php', { data: { email, password: 'Wrong@6xyz' } });
    expect(sixth.status()).toBe(429);
    const body = await sixth.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  test('unauthenticated API calls → 401 JSON', async ({ request }) => {
    for (const url of ['/api/auth/me.php', '/api/student/overview.php', '/api/admin/users.php', '/api/common/birthdays.php']) {
      const res = await request.get(url);
      expect(res.status(), url).toBe(401);
      expect((await res.json()).success).toBe(false);
    }
  });

  test('mobile login returns a Bearer token that works without cookies; no token → 401', async ({ playwright, baseURL }) => {
    const anon = await playwright.request.newContext({ baseURL });
    const { status, body } = await mobileToken(anon, USERS.studentA);
    expect(status).toBe(200);
    expect(body.data.token).toMatch(/^[A-Za-z0-9_-]{32,}$/);
    expect(body.data.token_type).toBe('Bearer');
    await anon.dispose();

    // A fresh context with no cookie jar proves the token alone authenticates.
    const fresh = await playwright.request.newContext({ baseURL });
    const ok = await fresh.get('/api/student/overview.php', { headers: { Authorization: `Bearer ${body.data.token}` } });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).data.student.id).toBe(IDS.studentA);

    const none = await fresh.get('/api/student/overview.php');
    expect(none.status()).toBe(401);
    const bad = await fresh.get('/api/student/overview.php', { headers: { Authorization: 'Bearer not-a-real-token' } });
    expect(bad.status()).toBe(401);

    // Token-authenticated writes don't need CSRF; logout revokes the token.
    const out = await fresh.post('/api/auth/logout.php', { headers: { Authorization: `Bearer ${body.data.token}` } });
    expect(out.status()).toBe(200);
    const after = await fresh.get('/api/student/overview.php', { headers: { Authorization: `Bearer ${body.data.token}` } });
    expect(after.status()).toBe(401);
    await fresh.dispose();
  });

  test('mobile app login is Enterprise-only (School B is Starter → 403)', async ({ request }) => {
    const { status, body } = await mobileToken(request, USERS.studentB);
    expect(status).toBe(403);
    expect(body.success).toBe(false);
  });

  test('session writes require X-CSRF-Token', async () => {
    const admin = await apiAs(USERS.adminA);
    const noCsrf = await admin.ctx.post('/api/common/notices.php', { data: { title: 'csrf', body: 'x', target_role: 'ALL' } });
    expect(noCsrf.status()).toBe(403);
    expect((await noCsrf.json()).error.code).toBe('CSRF_INVALID');
    await admin.dispose();
  });

  test('logout destroys the session (idempotent)', async ({ playwright, baseURL }) => {
    const ctx = await playwright.request.newContext({ baseURL });
    await ctx.post('/api/auth/login.php', { data: { email: USERS.facultyA, password: PASSWORD } });
    const me = await ctx.get('/api/auth/me.php');
    expect(me.status()).toBe(200);
    const csrf = (await me.json()).data.csrf_token;
    // Session logout is CSRF-protected (prevents forced-logout via cross-site POST).
    expect((await ctx.post('/api/auth/logout.php')).status()).toBe(403);
    expect((await ctx.post('/api/auth/logout.php', { headers: { 'X-CSRF-Token': csrf } })).status()).toBe(200);
    expect((await ctx.get('/api/auth/me.php')).status()).toBe(401);
    expect((await ctx.post('/api/auth/logout.php')).status()).toBe(200);
    await ctx.dispose();
  });

  test('role guards: student cannot call admin or faculty endpoints', async () => {
    const student = await apiAs(USERS.studentA);
    expect((await student.get('/api/admin/users.php')).status).toBe(403);
    expect((await student.get('/api/faculty/classes.php')).status).toBe(403);
    expect((await student.get('/api/superadmin/institutions.php')).status).toBe(403);
    await student.dispose();
  });

  test('unknown API route → JSON 404', async ({ request }) => {
    const res = await request.get('/api/does-not-exist');
    expect(res.status()).toBe(404);
    expect((await res.json()).success).toBe(false);
  });
});
