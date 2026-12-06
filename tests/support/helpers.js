/** Shared helpers: seed constants, API sessions (cookie + CSRF), Bearer tokens, UI login. */
const { expect, request: pwRequest } = require('@playwright/test');

const PASSWORD = 'TestPass@123';

const USERS = {
  super: 'super@edugrid.test',
  adminA: 'admin.a@edugrid.test',
  facultyA: 'faculty.a@edugrid.test',
  faculty2A: 'faculty2.a@edugrid.test',
  libA: 'lib.a@edugrid.test',
  accountantA: 'accountant.a@edugrid.test',
  transportA: 'transport.a@edugrid.test',
  wardenA: 'warden.a@edugrid.test',
  studentA: 'student.a@edugrid.test',
  student2A: 'student2.a@edugrid.test',
  parentA: 'parent.a@edugrid.test',
  adminB: 'admin.b@edugrid.test',
  facultyB: 'faculty.b@edugrid.test',
  studentB: 'student.b@edugrid.test',
};

const IDS = {
  schoolA: '11111111-1111-4111-8111-111111111111',
  schoolB: '22222222-2222-4222-8222-222222222222',
  yearA: 'a5000000-0000-4000-8000-000000000001',
  mathClassA: 'a8000000-0000-4000-8000-000000000001',
  physicsClassA: 'a8000000-0000-4000-8000-000000000002',
  classB: 'b8000000-0000-4000-8000-000000000001',
  studentA: 'a4000000-0000-4000-8000-000000000001',
  student2A: 'a4000000-0000-4000-8000-000000000002',
  studentB: 'b4000000-0000-4000-8000-000000000001',
  midTermExam: 'a9000000-0000-4000-8000-000000000001', // max 100, no mark yet for Student A
  unitTestExam: 'a9000000-0000-4000-8000-000000000002', // max 50, Student A = 42
  wingsOfFire: 'a0b00000-0000-4000-8000-000000000001',
};

const DASHBOARDS = {
  super: '/dashboard/superadmin.html', adminA: '/dashboard/admin.html', facultyA: '/dashboard/faculty.html',
  studentA: '/dashboard/student.html', parentA: '/dashboard/parent.html', libA: '/dashboard/librarian.html',
  accountantA: '/dashboard/accountant.html', transportA: '/dashboard/transport.html', wardenA: '/dashboard/warden.html',
};

/** Unique suffix so re-runs against a persistent STG database don't collide. */
const uniq = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

/** Local date as YYYY-MM-DD (the server runs in the institution's timezone). */
function isoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * A logged-in API client with its own cookie jar. Non-GET calls send X-CSRF-Token
 * (fetched from /api/auth/me.php), exactly like the browser client.
 */
async function apiAs(email, { baseURL } = {}) {
  const ctx = await pwRequest.newContext({ baseURL: baseURL || process.env.BASE_URL || 'http://localhost:8000', extraHTTPHeaders: { Accept: 'application/json' } });
  const login = await ctx.post('/api/auth/login.php', { data: { email, password: PASSWORD } });
  expect(login.status(), `login ${email}: ${await login.text()}`).toBe(200);
  const me = await (await ctx.get('/api/auth/me.php')).json();
  const csrf = me.data.csrf_token;
  const call = async (method, url, opts = {}) => {
    const headers = { ...(opts.headers || {}) };
    if (method !== 'GET') headers['X-CSRF-Token'] = csrf;
    const res = await ctx.fetch(url, { method, headers, params: opts.params, data: opts.data, multipart: opts.multipart });
    let body = null;
    try { body = await res.json(); } catch { /* non-JSON */ }
    return { status: res.status(), body, res };
  };
  return {
    ctx, me: me.data, csrf,
    get: (url, params) => call('GET', url, { params }),
    post: (url, data) => call('POST', url, { data }),
    patch: (url, data) => call('PATCH', url, { data }),
    del: (url, params) => call('DELETE', url, { params }),
    multipart: (url, multipart) => call('POST', url, { multipart }),
    raw: call,
    dispose: () => ctx.dispose(),
  };
}

/** Mobile login (client=mobile) → Bearer token. */
async function mobileToken(request, email) {
  const res = await request.post('/api/auth/login.php', { data: { email, password: PASSWORD, client: 'mobile' } });
  return { status: res.status(), body: await res.json() };
}

/** UI login through /login.html. */
async function uiLogin(page, email, expectedPath) {
  await page.goto('/login.html');
  await page.fill('#email', email);
  await page.fill('#password', PASSWORD);
  await page.click('#login-btn');
  if (expectedPath) await expect(page).toHaveURL(new RegExp(expectedPath.replace(/[.]/g, '\\.')));
  await expect(page.locator('#logout-btn')).toBeAttached();
}

module.exports = { PASSWORD, USERS, IDS, DASHBOARDS, uniq, isoDate, apiAs, mobileToken, uiLogin };
