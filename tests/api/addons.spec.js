// @ts-check
/** §2.5 Add-ons: library countdown & returns, transport, hostel, fees (admin/accountant). */
const { test, expect } = require('@playwright/test');
const { USERS, IDS, apiAs, isoDate, uniq } = require('../support/helpers');

test.describe('Library', () => {
  test('issue Book X due in 3 days → Student A sees "3 days left"; return increments available_copies', async () => {
    const lib = await apiAs(USERS.libA);
    const book = async () => (await lib.get('/api/admin/library.php', { view: 'books', q: 'Wings of Fire' })).body.data.items.find((b) => b.id === IDS.wingsOfFire);
    const before = await book();
    expect(before.available_copies).toBeGreaterThan(0);

    const issue = await lib.post('/api/admin/library.php', { action: 'issue', book_id: IDS.wingsOfFire, student_id: IDS.studentA, due_date: isoDate(3) });
    expect(issue.status).toBe(201);
    expect(issue.body.data.issue.days_left).toBe(3);
    expect(issue.body.data.book.available_copies).toBe(before.available_copies - 1);

    const student = await apiAs(USERS.studentA);
    const loan = (await student.get('/api/student/overview.php')).body.data.library.find((b) => b.issue_id === issue.body.data.issue.id);
    expect(loan.title).toBe('Wings of Fire');
    expect(loan.days_left).toBe(3);
    expect(loan.is_overdue).toBe(false);
    await student.dispose();

    const ret = await lib.post('/api/admin/library.php', { action: 'return', issue_id: issue.body.data.issue.id });
    expect(ret.status).toBe(200);
    expect(ret.body.data.book.available_copies).toBe(before.available_copies);
    // Returning twice is a clean 409, not a double increment.
    expect((await lib.post('/api/admin/library.php', { action: 'return', issue_id: issue.body.data.issue.id })).status).toBe(409);
    expect((await book()).available_copies).toBe(before.available_copies);
    await lib.dispose();
  });

  test('cannot issue when no copies are left (409) and copies never go negative', async () => {
    const lib = await apiAs(USERS.libA);
    const added = await lib.post('/api/admin/library.php', { action: 'add_book', title: `Single Copy ${uniq()}`, author: 'E2E', total_copies: 1 });
    expect(added.status).toBe(201);
    const id = added.body.data.book.id;
    const first = await lib.post('/api/admin/library.php', { action: 'issue', book_id: id, student_id: IDS.student2A });
    expect(first.status).toBe(201);
    expect(first.body.data.book.available_copies).toBe(0);
    expect((await lib.post('/api/admin/library.php', { action: 'issue', book_id: id, student_id: IDS.studentA })).status).toBe(409);
    expect((await lib.post('/api/admin/library.php', { action: 'issue', book_id: id, student_id: IDS.studentA, due_date: isoDate(-1) })).status).toBe(400);
    await lib.post('/api/admin/library.php', { action: 'return', issue_id: first.body.data.issue.id });
    await lib.dispose();
  });

  test('cannot issue a book to a student from another school', async () => {
    const lib = await apiAs(USERS.libA);
    const r = await lib.post('/api/admin/library.php', { action: 'issue', book_id: IDS.wingsOfFire, student_id: IDS.studentB });
    expect([400, 404]).toContain(r.status);
    await lib.dispose();
  });
});

test.describe('Transport & Hostel', () => {
  test('Student A sees bus number, route, pickup time, room number and today’s mess menu', async () => {
    const s = await apiAs(USERS.studentA);
    const d = (await s.get('/api/student/overview.php')).body.data;
    expect(d.transport.bus_number).toBe('KA-01-F-7788');
    expect(d.transport.route_name).toBeTruthy();
    expect(d.transport.stop_name).toBe('Lakeview Circle');
    expect(d.transport.pickup_time).toMatch(/07:15/);
    expect(d.hostel.room.room_number).toBe('T-204');
    expect(d.hostel.today).toMatch(/^(MON|TUE|WED|THU|FRI|SAT|SUN)/);
    expect(d.hostel.mess_menu.length).toBeGreaterThan(0);
    await s.dispose();
  });

  test('transport admin can add a route and allocate a student', async () => {
    const t = await apiAs(USERS.transportA);
    const route = await t.post('/api/admin/transport.php', { action: 'add_route', bus_number: `KA-${uniq().slice(-4)}`, route_name: 'E2E Route', driver_name: 'Ravi', driver_phone: '+91 90000 11111' });
    expect(route.status).toBe(201);
    const alloc = await t.post('/api/admin/transport.php', { action: 'allocate', route_id: route.body.data.route.id, student_id: IDS.student2A, stop_name: 'Main Gate', pickup_time: '07:40' });
    expect(alloc.status).toBe(201);
    const s2 = await apiAs(USERS.student2A);
    expect((await s2.get('/api/student/overview.php')).body.data.transport.route_name).toBe('E2E Route');
    await s2.dispose();
    expect((await t.del('/api/admin/transport.php', { route_id: route.body.data.route.id })).status).toBe(200);
    await t.dispose();
  });

  test('warden sees rooms and the weekly mess menu', async () => {
    const w = await apiAs(USERS.wardenA);
    const r = await w.get('/api/admin/hostel.php');
    expect(r.status).toBe(200);
    expect(r.body.data.rooms.map((x) => x.room_number)).toContain('T-204');
    expect(r.body.data.mess_menu.length).toBeGreaterThanOrEqual(28);
    await w.dispose();
  });
});

test.describe('Fees', () => {
  test('accountant creates an invoice, parent sees it, marking PAID updates the parent view', async () => {
    const acc = await apiAs(USERS.accountantA);
    const title = `E2E Lab Fee ${uniq()}`;
    const created = await acc.post('/api/admin/fees.php', { student_id: IDS.studentA, title, amount: 1500, due_date: isoDate(30) });
    expect(created.status).toBe(201);
    const id = created.body.data.ids[0];

    const parent = await apiAs(USERS.parentA);
    const find = async () => (await parent.get('/api/parent/fees.php')).body.data.items.find((i) => i.id === id);
    expect((await find()).status).toBe('PENDING');
    expect((await acc.patch('/api/admin/fees.php', { id, status: 'PAID' })).status).toBe(200);
    const paid = await find();
    expect(paid.status).toBe('PAID');
    expect(paid.paid_at).toBeTruthy();
    await parent.dispose();

    expect((await acc.post('/api/admin/fees.php', { student_id: IDS.studentA, title: 'Bad', amount: -5, due_date: isoDate(1) })).status).toBe(400);
    expect((await acc.del('/api/admin/fees.php', { id })).status).toBe(200);
    await acc.dispose();
  });
});
