// @ts-check
/** Global SuperAdmin: institution onboarding and per-school feature flags. */
const { test, expect } = require('@playwright/test');
const { USERS, IDS, uniq, apiAs, PASSWORD } = require('../support/helpers');

test.describe('SuperAdmin', () => {
  let sa;
  test.beforeAll(async () => { sa = await apiAs(USERS.super); });
  test.afterAll(async () => { await sa.dispose(); });

  test('lists every institution with tier and flags', async () => {
    const r = await sa.get('/api/superadmin/institutions.php');
    expect(r.status).toBe(200);
    const ids = r.body.data.items.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([IDS.schoolA, IDS.schoolB]));
    const b = r.body.data.items.find((i) => i.id === IDS.schoolB);
    expect(b.plan_tier).toBe('STARTER');
    expect(b.is_library_enabled).toBe(false);
  });

  test('toggling a flag turns the module on/off for that school immediately', async () => {
    const adminB = await apiAs(USERS.adminB);
    expect((await adminB.get('/api/admin/library.php')).status).toBe(403);
    try {
      expect((await sa.patch('/api/superadmin/institutions.php', { id: IDS.schoolB, is_library_enabled: true })).status).toBe(200);
      expect((await adminB.get('/api/admin/library.php')).status).toBe(200);
    } finally {
      expect((await sa.patch('/api/superadmin/institutions.php', { id: IDS.schoolB, is_library_enabled: false })).status).toBe(200);
    }
    expect((await adminB.get('/api/admin/library.php')).status).toBe(403);
    await adminB.dispose();
  });

  test('onboards a new institution with its admin (must change password)', async ({ playwright, baseURL }) => {
    const sub = `e2e-${uniq()}`.toLowerCase();
    const adminEmail = `admin.${sub}@edugrid.test`;
    const r = await sa.post('/api/superadmin/institutions.php', {
      name: `E2E School ${sub}`, subdomain: sub, plan_tier: 'GROWTH', admin_name: 'E2E Admin', admin_email: adminEmail, admin_password: PASSWORD,
    });
    expect(r.status).toBe(201);
    expect(r.body.data.institution.plan_tier).toBe('GROWTH');

    const ctx = await playwright.request.newContext({ baseURL });
    const login = await ctx.post('/api/auth/login.php', { data: { email: adminEmail, password: PASSWORD } });
    expect(login.status()).toBe(200);
    const body = await login.json();
    expect(body.data.must_change_password).toBe(true);
    expect(body.data.redirect).toBe('/dashboard/admin.html');
    // The new admin sees an empty school (no leakage from A or B).
    const users = await (await ctx.get('/api/admin/users.php?limit=100')).json();
    expect(users.data.items.map((u) => u.email)).toEqual([adminEmail]);
    await ctx.dispose();
  });

  test('duplicate subdomain is rejected', async () => {
    const r = await sa.post('/api/superadmin/institutions.php', { name: 'Dup', subdomain: 'greenwood', plan_tier: 'STARTER', admin_name: 'X', admin_email: `dup.${uniq()}@edugrid.test` });
    expect([400, 409]).toContain(r.status);
  });

  test('institution admins cannot use SuperAdmin APIs', async () => {
    const adminA = await apiAs(USERS.adminA);
    expect((await adminA.get('/api/superadmin/institutions.php')).status).toBe(403);
    expect((await adminA.patch('/api/superadmin/institutions.php', { id: IDS.schoolA, is_fees_enabled: false })).status).toBe(403);
    await adminA.dispose();
  });
});
