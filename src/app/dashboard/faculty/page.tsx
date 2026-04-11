import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function FacultyDashboard() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'FACULTY') redirect('/login');

  const userId = (session.user as any).id as string;

  const faculty = await db.facultyProfile.findUnique({
    where: { userId },
    include: {
      classes: {
        include: { subject: true, _count: { select: { enrollments: true } } },
        take: 5,
      },
    },
  });

  if (!faculty) redirect('/login');

  const classCount = await db.classSection.count({ where: { facultyId: faculty.id } });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Faculty Dashboard</h1>
        <p>Your classes, attendance records, and exam marks are all here.</p>
      </div>

      <div className="stats-grid">
        {[
          { icon: '🏫', value: classCount,           label: 'My Classes' },
          { icon: '🎓', value: faculty.classes.reduce((a, c) => a + c._count.enrollments, 0), label: 'Total Students' },
          { icon: '📅', value: '—',                  label: 'Classes Today' },
          { icon: '📝', value: '—',                  label: 'Pending Marks' },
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
          <h3>My Classes</h3>
          <a href="/dashboard/faculty/attendance" className="btn btn-primary btn-sm">
            Take Attendance
          </a>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Class</th>
                <th>Subject</th>
                <th>Students</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {faculty.classes.map((cls) => (
                <tr key={cls.id}>
                  <td><strong>{cls.name}</strong></td>
                  <td>{cls.subject.name} <span className="badge badge-neutral">{cls.subject.code}</span></td>
                  <td>{cls._count.enrollments}</td>
                  <td>
                    <a href={`/dashboard/faculty/attendance?classId=${cls.id}`} className="btn btn-ghost btn-sm">
                      Attendance
                    </a>
                  </td>
                </tr>
              ))}
              {faculty.classes.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No classes assigned yet.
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
