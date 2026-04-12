import { getServerSession } from 'next-auth';
import { redirect, notFound } from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function ParentResultsPage(props: { searchParams: Promise<{ studentId?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'PARENT') redirect('/login');

  const userId = (session.user as any).id;
  const parent = await db.parentProfile.findUnique({
    where: { userId },
    include: { children: { include: { user: true } } }
  });

  if (!parent) redirect('/login');

  const studentId = searchParams.studentId || parent.children[0]?.id;
  const selectedChild = parent.children.find(c => c.id === studentId);

  if (!selectedChild) return notFound();

  const marks = await db.mark.findMany({
    where: { studentId },
    include: {
      exam: {
        include: { class: { include: { subject: true } } }
      }
    },
    orderBy: { exam: { date: 'desc' } }
  });

  const upcomingExams = await db.exam.findMany({
    where: {
      date: { gte: new Date() },
      class: { enrollments: { some: { studentId } } }
    },
    include: { class: { include: { subject: true } } },
    orderBy: { date: 'asc' }
  });

  // Calculate stats
  const totalObtained = marks.reduce((acc, m) => acc + m.marksObtained, 0);
  const totalMax      = marks.reduce((acc, m) => acc + m.exam.maxMarks, 0);
  const avgPercentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 0;

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Grade Reports</h1>
        <p>Viewing academic results for: <strong>{selectedChild.user.name}</strong></p>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-8)' }} className="animate-fade-up">
        {parent.children.map(child => (
          <a key={child.id} href={`?studentId=${child.id}`} 
             className={`btn btn-sm ${child.id === studentId ? 'btn-primary' : 'btn-ghost'}`}>
            {child.user.name}
          </a>
        ))}
      </div>

      <div className="stats-grid animate-fade-up">
        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-value">{avgPercentage}%</div>
          <div className="stat-label">Average Performance</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🏆</div>
          <div className="stat-value">{marks.length}</div>
          <div className="stat-label">Exams Taken</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Exam Timetable */}
        <div className="card animate-fade-up">
          <div className="card-header">
            <h3>📝 Exam Timetable</h3>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Exam / Subject</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {upcomingExams.map((exam: any) => (
                  <tr key={exam.id}>
                    <td>
                      <div><strong>{exam.name}</strong></div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-3)' }}>{exam.class.subject.name}</div>
                    </td>
                    <td>{new Date(exam.date).toLocaleDateString()}</td>
                  </tr>
                ))}
                {upcomingExams.length === 0 && (
                  <tr>
                    <td colSpan={2} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                      No upcoming exams.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Marks */}
        <div className="lg:col-span-2 card animate-fade-up">
          <div className="card-header">
            <h3>📊 Recent Exam Marks</h3>
          </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Exam Name</th>
                <th>Subject</th>
                <th>Obtained</th>
                <th>Max Marks</th>
                <th>Percentage</th>
              </tr>
            </thead>
            <tbody>
              {marks.map((m) => {
                const percent = Math.round((m.marksObtained / m.exam.maxMarks) * 100);
                return (
                  <tr key={m.id}>
                    <td><strong>{m.exam.name}</strong></td>
                    <td>{m.exam.class.subject.name}</td>
                    <td><span style={{ fontWeight: 700, color: 'var(--color-accent-2)' }}>{m.marksObtained}</span></td>
                    <td>{m.exam.maxMarks}</td>
                    <td>
                      <span className={`badge ${percent >= 40 ? 'badge-success' : 'badge-danger'}`}>
                        {percent}%
                      </span>
                    </td>
                  </tr>
                );
              })}
              {marks.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No exam results found for this student.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      </div>
    </div>
  );
}
