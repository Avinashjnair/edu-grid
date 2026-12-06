// @ts-check
/** §2.5 Attendance: faculty marks Student A ABSENT → student & parent dashboards reflect it immediately. */
const { test, expect } = require('@playwright/test');
const { USERS, IDS, apiAs, isoDate } = require('../support/helpers');

test.describe('Attendance', () => {
  let faculty;
  test.beforeAll(async () => { faculty = await apiAs(USERS.facultyA); });
  test.afterAll(async () => { await faculty.dispose(); });

  const pct = async (email) => {
    const c = await apiAs(email);
    let v;
    if (email === USERS.parentA) {
      v = (await c.get('/api/parent/children.php')).body.data.items.find((k) => k.student.id === IDS.studentA).attendance;
    } else {
      v = (await c.get('/api/student/overview.php')).body.data.attendance;
    }
    await c.dispose();
    return v;
  };

  test('roster lists enrolled students with current attendance %', async () => {
    const r = await faculty.get('/api/faculty/attendance.php', { class_id: IDS.mathClassA, date: isoDate() });
    expect(r.status).toBe(200);
    expect(r.body.data.students.map((s) => s.student_id)).toEqual(expect.arrayContaining([IDS.studentA, IDS.student2A]));
  });

  test('marking ABSENT lowers the percentage for Student A and Parent A', async () => {
    const date = isoDate();
    // Start from a known state for today (makes the test safe to re-run on a persistent STG DB).
    expect((await faculty.post('/api/faculty/attendance.php', { class_id: IDS.mathClassA, date, records: [{ student_id: IDS.studentA, status: 'PRESENT' }] })).status).toBe(200);
    const before = await pct(USERS.studentA);
    const r = await faculty.post('/api/faculty/attendance.php', { class_id: IDS.mathClassA, date, records: [{ student_id: IDS.studentA, status: 'ABSENT' }] });
    expect(r.status).toBe(200);
    expect(r.body.data.saved).toBe(1);

    const after = await pct(USERS.studentA);
    expect(after.absent).toBe(before.absent + 1);
    expect(after.percentage).toBeLessThan(before.percentage);
    const expected = Math.round(((after.present + after.late) / (after.present + after.absent + after.late)) * 1000) / 10;
    expect(after.percentage).toBeCloseTo(expected, 1);

    const parentView = await pct(USERS.parentA);
    expect(parentView.percentage).toBe(after.percentage);
    expect(parentView.absent).toBe(after.absent);
  });

  test('re-marking the same day updates instead of duplicating', async () => {
    const before = await pct(USERS.studentA);
    const r = await faculty.post('/api/faculty/attendance.php', { class_id: IDS.mathClassA, date: isoDate(), records: [{ student_id: IDS.studentA, status: 'ABSENT' }] });
    expect(r.status).toBe(200);
    const after = await pct(USERS.studentA);
    expect(after.total).toBe(before.total);
  });

  test('invalid status, future date and foreign class are rejected', async () => {
    expect((await faculty.post('/api/faculty/attendance.php', { class_id: IDS.mathClassA, date: isoDate(), records: [{ student_id: IDS.studentA, status: 'MAYBE' }] })).status).toBe(400);
    expect((await faculty.post('/api/faculty/attendance.php', { class_id: IDS.mathClassA, date: isoDate(3), records: [{ student_id: IDS.studentA, status: 'PRESENT' }] })).status).toBe(400);
    expect((await faculty.post('/api/faculty/attendance.php', { class_id: IDS.physicsClassA, date: isoDate(), records: [{ student_id: IDS.studentA, status: 'PRESENT' }] })).status).toBe(403);
    expect((await faculty.post('/api/faculty/attendance.php', { class_id: IDS.mathClassA, date: isoDate(), records: [{ student_id: IDS.studentB, status: 'PRESENT' }] })).status).toBe(400);
  });

  test('Student 2 (seeded low attendance) triggers the < 75% alert', async () => {
    const s2 = await apiAs(USERS.student2A);
    const a = (await s2.get('/api/student/overview.php')).body.data.attendance;
    expect(a.percentage).toBeLessThan(75);
    expect(a.is_low).toBe(true);
    expect(a.low_attendance_alert).toBe(true);
    await s2.dispose();

    const fc = await faculty.get('/api/faculty/classes.php');
    expect(fc.body.data.low_attendance.map((r) => r.student_id)).toContain(IDS.student2A);
  });
});
