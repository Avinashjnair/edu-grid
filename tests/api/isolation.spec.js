// @ts-check
/** §2.2 Multi-tenancy & data isolation (CRITICAL) + §2.3 parent-only fees. */
const { test, expect } = require('@playwright/test');
const { USERS, IDS, uniq, apiAs } = require('../support/helpers');

test.describe('Tenant isolation', () => {
  let adminA; let adminB;
  test.beforeAll(async () => { adminA = await apiAs(USERS.adminA); adminB = await apiAs(USERS.adminB); });
  test.afterAll(async () => { await adminA.dispose(); await adminB.dispose(); });

  test('GET users ignores client institution_id (School B admin only sees School B)', async () => {
    const res = await adminB.get('/api/admin/users.php', { institution_id: IDS.schoolA, limit: 100 });
    expect(res.status).toBe(200);
    const emails = res.body.data.items.map((u) => u.email);
    expect(emails.length).toBeGreaterThan(0);
    expect(emails.some((e) => /\.a@edugrid\.test$/.test(e))).toBe(false);
    for (const u of res.body.data.items) expect(u.institution_id).toBe(IDS.schoolB);
  });

  test('POST users with School A institution_id is written to School B', async () => {
    const email = `tamper.${uniq()}@edugrid.test`;
    const res = await adminB.post('/api/admin/users.php', { institution_id: IDS.schoolA, role: 'PARENT', name: 'Tamper Test', email, phone_number: '+91 90000 00000' });
    expect(res.status).toBe(201);

    const inB = await adminB.get('/api/admin/users.php', { q: email });
    expect(inB.body.data.items.map((u) => u.email)).toContain(email);
    expect(inB.body.data.items[0].institution_id).toBe(IDS.schoolB);

    const inA = await adminA.get('/api/admin/users.php', { q: email });
    expect(inA.body.data.items).toHaveLength(0);
  });

  test('School B admin cannot read, edit or delete School A records by ID', async () => {
    const studentAUser = (await adminA.get('/api/admin/users.php', { q: USERS.studentA })).body.data.items[0];
    expect((await adminB.get('/api/admin/users.php', { id: studentAUser.id })).status).toBe(404);
    expect((await adminB.patch('/api/admin/users.php', { id: studentAUser.id, name: 'Hacked' })).status).toBe(404);
    expect((await adminB.del('/api/admin/users.php', { id: studentAUser.id })).status).toBe(404);
    expect((await adminB.get('/api/admin/enrollments.php', { class_id: IDS.mathClassA })).status).toBe(404);
    expect((await adminB.post('/api/admin/exams.php', { class_id: IDS.mathClassA, name: 'X', exam_date: '2026-12-31', max_marks: 10 })).status).toBeGreaterThanOrEqual(400);
    const still = (await adminA.get('/api/admin/users.php', { id: studentAUser.id })).body.data.user;
    expect(still.name).toBe(studentAUser.name);
  });

  test("Birthday isolation: Student B never sees School A's birthday (Student A)", async () => {
    const studentA = await apiAs(USERS.studentA);
    const a = await studentA.get('/api/common/birthdays.php');
    expect(a.body.data.is_my_birthday).toBe(true);
    expect(a.body.data.people.map((p) => p.name)).toContain('Aarav Patel');
    await studentA.dispose();

    const studentB = await apiAs(USERS.studentB);
    const b = await studentB.get('/api/common/birthdays.php');
    expect(b.status).toBe(200);
    expect(b.body.data.people.map((p) => p.name)).not.toContain('Aarav Patel');
    await studentB.dispose();
  });

  test('Notice isolation: a School A notice never appears for School B users', async () => {
    const title = `Isolation notice ${uniq()}`;
    const created = await adminA.post('/api/common/notices.php', { title, body: 'Only for School A', target_role: 'ALL' });
    expect(created.status).toBe(201);

    const studentA = await apiAs(USERS.studentA);
    expect((await studentA.get('/api/common/notices.php')).body.data.items.map((n) => n.title)).toContain(title);
    await studentA.dispose();

    const studentB = await apiAs(USERS.studentB);
    const nb = await studentB.get('/api/common/notices.php');
    expect(nb.status).toBe(200);
    expect(nb.body.data.items.map((n) => n.title)).not.toContain(title);
    await studentB.dispose();
    expect((await adminB.get('/api/common/notices.php')).body.data.items.map((n) => n.title)).not.toContain(title);

    // School B admin can't delete School A's notice either.
    expect((await adminB.del('/api/common/notices.php', { id: created.body.data.notice.id })).status).toBe(404);
    expect((await adminA.del('/api/common/notices.php', { id: created.body.data.notice.id })).status).toBe(200);
  });

  test('Notices respect target_role (PARENT notice hidden from students)', async () => {
    const studentA = await apiAs(USERS.studentA);
    const parentA = await apiAs(USERS.parentA);
    const sTitles = (await studentA.get('/api/common/notices.php')).body.data.items.map((n) => n.title);
    const pTitles = (await parentA.get('/api/common/notices.php')).body.data.items.map((n) => n.title);
    expect(pTitles.some((t) => /Parent-Teacher/i.test(t))).toBe(true);
    expect(sTitles.some((t) => /Parent-Teacher/i.test(t))).toBe(false);
    await studentA.dispose(); await parentA.dispose();
  });

  test('Parent-only fees: parent sees Student A invoices; student gets 403', async () => {
    const parentA = await apiAs(USERS.parentA);
    const fees = await parentA.get('/api/parent/fees.php');
    expect(fees.status).toBe(200);
    expect(fees.body.data.items.length).toBeGreaterThanOrEqual(2);
    for (const inv of fees.body.data.items) expect(inv.student_id).toBe(IDS.studentA);
    expect(fees.body.data.items.map((i) => i.status)).toEqual(expect.arrayContaining(['PAID']));
    await parentA.dispose();

    const studentA = await apiAs(USERS.studentA);
    expect((await studentA.get('/api/parent/fees.php')).status).toBe(403);
    const ov = await studentA.get('/api/student/overview.php');
    expect(ov.body.data).not.toHaveProperty('fees');
    expect(JSON.stringify(ov.body.data)).not.toMatch(/fee_invoices|"amount"/);
    await studentA.dispose();
  });

  test("Parents only see their own children", async () => {
    const parent2 = await apiAs('parent2.a@edugrid.test');
    const kids = await parent2.get('/api/parent/children.php');
    expect(kids.status).toBe(200);
    expect(kids.body.data.children.map((c) => c.id)).not.toContain(IDS.studentA);
    const fees = await parent2.get('/api/parent/fees.php');
    for (const inv of fees.body.data.items) expect(inv.student_id).not.toBe(IDS.studentA);
    await parent2.dispose();
  });

  test('Student B overview contains no School A data', async () => {
    const studentB = await apiAs(USERS.studentB);
    const ov = await studentB.get('/api/student/overview.php');
    expect(ov.status).toBe(200);
    const text = JSON.stringify(ov.body.data);
    expect(text).not.toContain(IDS.schoolA);
    expect(text).not.toMatch(/Greenwood|Aarav|Wings of Fire|KA-01-F-7788/);
    await studentB.dispose();
  });
});
