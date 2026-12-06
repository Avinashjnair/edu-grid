// @ts-check
/** §2.3 Feature tier & role gating. */
const { test, expect } = require('@playwright/test');
const { USERS, apiAs } = require('../support/helpers');

const MODULE_APIS = {
  fees: '/api/admin/fees.php',
  library: '/api/admin/library.php',
  transport: '/api/admin/transport.php',
  hostel: '/api/admin/hostel.php',
};

test.describe('Tier & module gating', () => {
  test('School B (Starter): disabled modules return 403', async () => {
    const adminB = await apiAs(USERS.adminB);
    for (const [mod, url] of Object.entries(MODULE_APIS)) {
      const r = await adminB.get(url);
      expect(r.status, mod).toBe(403);
      expect(r.body.error.code, mod).toBe('MODULE_DISABLED');
    }
    expect(adminB.me.institution.modules.fees).toBe(false);
    expect(adminB.me.institution.modules.library).toBe(false);
    await adminB.dispose();
  });

  test('School B (Starter): Growth features (CSV import, rollover wizard) are blocked', async () => {
    const adminB = await apiAs(USERS.adminB);
    const csv = await adminB.post('/api/admin/import-csv.php', { type: 'students', csv_text: 'student_name,email\n' });
    expect(csv.status).toBe(403);
    expect(csv.body.error.code).toBe('PLAN_UPGRADE_REQUIRED');
    const promote = await adminB.patch('/api/admin/academic-years.php', { action: 'promote', from_class_id: 'x', to_class_id: 'y', student_ids: ['z'] });
    expect(promote.status).toBe(403);
    // Specialist logins are Enterprise-only.
    const lib = await adminB.post('/api/admin/users.php', { role: 'LIBRARIAN', name: 'No Way', email: 'noway.lib@edugrid.test' });
    expect(lib.status).toBe(403);
    await adminB.dispose();
  });

  test('School A ADMIN can access Library, Fees, Transport and Hostel', async () => {
    const adminA = await apiAs(USERS.adminA);
    for (const [mod, url] of Object.entries(MODULE_APIS)) expect((await adminA.get(url)).status, mod).toBe(200);
    await adminA.dispose();
  });

  test('LIBRARIAN: Library 200, Fees/Transport/Hostel 403', async () => {
    const lib = await apiAs(USERS.libA);
    expect((await lib.get(MODULE_APIS.library)).status).toBe(200);
    for (const mod of ['fees', 'transport', 'hostel']) {
      const r = await lib.get(MODULE_APIS[mod]);
      expect(r.status, mod).toBe(403);
      expect(r.body.error.code).toBe('FORBIDDEN');
    }
    expect((await lib.get('/api/admin/users.php')).status).toBe(403);
    await lib.dispose();
  });

  for (const [who, mod] of [['accountantA', 'fees'], ['transportA', 'transport'], ['wardenA', 'hostel']]) {
    test(`${who} can only reach the ${mod} module`, async () => {
      const c = await apiAs(USERS[who]);
      for (const [m, url] of Object.entries(MODULE_APIS)) {
        expect((await c.get(url)).status, `${who} → ${m}`).toBe(m === mod ? 200 : 403);
      }
      await c.dispose();
    });
  }

  test('Faculty cannot reach admin or module APIs', async () => {
    const f = await apiAs(USERS.facultyA);
    expect((await f.get('/api/admin/users.php')).status).toBe(403);
    expect((await f.get(MODULE_APIS.fees)).status).toBe(403);
    await f.dispose();
  });

  test('Student: no fees; Starter school gets no exam countdown or low-attendance alert', async () => {
    const sb = await apiAs(USERS.studentB);
    const ov = (await sb.get('/api/student/overview.php')).body.data;
    expect(ov.upcoming_exams).toEqual([]);
    expect(ov.attendance.low_attendance_alert).toBe(false);
    expect(ov.modules.library).toBe(false);
    expect(ov).not.toHaveProperty('library');
    expect(ov).not.toHaveProperty('transport');
    expect((await sb.get('/api/parent/fees.php')).status).toBe(403);
    await sb.dispose();
  });
});
