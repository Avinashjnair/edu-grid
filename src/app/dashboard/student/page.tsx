import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function StudentDashboard() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'STUDENT') redirect('/login');

  const userId = (session.user as any).id as string;

  const student = await db.studentProfile.findUnique({
    where: { userId },
    include: {
      enrollments: { include: { class: { include: { subject: true } } } },
    },
  });

  if (!student) redirect('/login');

  const totalAttendance = await db.attendance.count({ where: { studentId: student.id } });
  const presentCount    = await db.attendance.count({ where: { studentId: student.id, status: 'PRESENT' } });
  const percentage      = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Student Dashboard</h1>
        <p>Welcome back, {session.user?.name?.split(' ')[0]}! Here&apos;s your academic overview.</p>
      </div>

      <div className="stats-grid">
        {[
          { icon: '🏫', value: student.enrollments.length, label: 'Enrolled Classes' },
          { icon: '✅', value: `${percentage}%`,           label: 'Attendance Rate' },
          { icon: '📊', value: '—',                        label: 'Avg. Score' },
          { icon: '📎', value: '—',                        label: 'Pending Assignments' },
        ].map((s, i) => (
          <div key={s.label} className={`stat-card animate-fade-up delay-${i + 1}`}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="card animate-fade-up delay-3">
        <div className="card-header">
          <h3>My Enrolled Classes</h3>
          <a href="/dashboard/student/timetable" className="btn btn-ghost btn-sm">
            View Timetable
          </a>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Subject</th>
                <th>Class</th>
                <th>Credits</th>
              </tr>
            </thead>
            <tbody>
              {student.enrollments.map((enr) => (
                <tr key={enr.id}>
                  <td><strong>{enr.class.subject.name}</strong></td>
                  <td>{enr.class.name}</td>
                  <td><span className="badge badge-accent">{enr.class.subject.credits} cr</span></td>
                </tr>
              ))}
              {student.enrollments.length === 0 && (
                <tr>
                  <td colSpan={3} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    You are not enrolled in any classes yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
