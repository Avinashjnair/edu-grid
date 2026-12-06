// @ts-check
/** §2.5 Marks validation: 0 ≤ marks ≤ max_marks; whole batch rejected on any invalid value. */
const { test, expect } = require('@playwright/test');
const { USERS, IDS, apiAs } = require('../support/helpers');

test.describe('Marks validation', () => {
  let faculty;
  test.beforeAll(async () => { faculty = await apiAs(USERS.facultyA); });
  test.afterAll(async () => { await faculty.dispose(); });

  const submit = (marks) => faculty.post('/api/faculty/marks.php', { exam_id: IDS.midTermExam, marks });

  test('exam roster reports max_marks = 100', async () => {
    const r = await faculty.get('/api/faculty/marks.php', { exam_id: IDS.midTermExam });
    expect(r.status).toBe(200);
    expect(r.body.data.exam.max_marks).toBe(100);
    expect(r.body.data.students.map((s) => s.student_id)).toContain(IDS.studentA);
  });

  for (const bad of [105, -5, 100.5, 'abc', null]) {
    test(`marks_obtained = ${JSON.stringify(bad)} → 400`, async () => {
      const r = await submit([{ student_id: IDS.studentA, marks_obtained: bad }]);
      expect(r.status).toBe(400);
      expect(r.body.success).toBe(false);
      expect(r.body.error.code).toBe('VALIDATION_ERROR');
    });
  }

  test('one invalid row rejects the whole batch (nothing saved)', async () => {
    const markOf2 = async () => (await faculty.get('/api/faculty/marks.php', { exam_id: IDS.midTermExam })).body.data.students.find((s) => s.student_id === IDS.student2A).marks_obtained;
    const before = await markOf2();
    const r = await submit([{ student_id: IDS.student2A, marks_obtained: before === 71 ? 72 : 71 }, { student_id: IDS.studentA, marks_obtained: 105 }]);
    expect(r.status).toBe(400);
    expect(await markOf2()).toBe(before);
  });

  test('student not enrolled in the exam class → 400', async () => {
    const r = await submit([{ student_id: IDS.studentB, marks_obtained: 50 }]);
    expect(r.status).toBe(400);
  });

  test('another faculty cannot enter marks for a class they do not teach → 403', async () => {
    const other = await apiAs(USERS.faculty2A);
    const r = await other.post('/api/faculty/marks.php', { exam_id: IDS.midTermExam, marks: [{ student_id: IDS.studentA, marks_obtained: 50 }] });
    expect(r.status).toBe(403);
    await other.dispose();
  });

  test('cross-school faculty gets 404 for a School A exam', async () => {
    const fb = await apiAs(USERS.facultyB);
    const r = await fb.post('/api/faculty/marks.php', { exam_id: IDS.midTermExam, marks: [{ student_id: IDS.studentA, marks_obtained: 50 }] });
    expect([403, 404]).toContain(r.status);
    await fb.dispose();
  });

  test('88 saves and shows as 88% for Student A and Parent A', async () => {
    const r = await submit([{ student_id: IDS.studentA, marks_obtained: 88 }]);
    expect(r.status).toBe(200);
    expect(r.body.data.saved).toBe(1);

    const student = await apiAs(USERS.studentA);
    const s = (await student.get('/api/student/overview.php')).body.data.results.find((x) => x.exam_id === IDS.midTermExam);
    expect(s.marks_obtained).toBe(88);
    expect(s.percentage).toBe(88);
    await student.dispose();

    const parent = await apiAs(USERS.parentA);
    const kids = (await parent.get('/api/parent/children.php')).body.data.items;
    const child = kids.find((k) => k.student.id === IDS.studentA);
    expect(child.results.find((x) => x.exam_id === IDS.midTermExam).percentage).toBe(88);
    await parent.dispose();
  });

  test('re-submitting updates the existing mark (upsert, no duplicates)', async () => {
    expect((await submit([{ student_id: IDS.studentA, marks_obtained: 88 }])).status).toBe(200);
    const roster = await faculty.get('/api/faculty/marks.php', { exam_id: IDS.midTermExam });
    expect(roster.body.data.students.filter((s) => s.student_id === IDS.studentA)).toHaveLength(1);
    expect(roster.body.data.students.find((s) => s.student_id === IDS.studentA).marks_obtained).toBe(88);
  });

  test('exam route alias /api/exams/{id}/marks serves the same handler', async () => {
    const r = await faculty.get(`/api/exams/${IDS.midTermExam}/marks`);
    expect(r.status).toBe(200);
    expect(r.body.data.exam.id).toBe(IDS.midTermExam);
  });
});
