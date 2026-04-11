import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);
  if (!session || !['ADMIN', 'GLOBAL_ADMIN'].includes((session.user as any).role)) redirect('/login');

  const institutionId = (session.user as any).institutionId as string;

  const [studentCount, facultyCount, classCount, subjectCount] = await Promise.all([
    db.studentProfile.count({ where: { user: { institutionId } } }),
    db.facultyProfile.count({ where: { user: { institutionId } } }),
    db.classSection.count({ where: { institutionId } }),
    db.subject.count({ where: { institutionId } }),
  ]);

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Admin Dashboard</h1>
        <p>Manage your institution's users, subjects, and classes.</p>
      </div>

      <div className="stats-grid">
        {[
          { icon: '🎓', value: studentCount, label: 'Students' },
          { icon: '👨‍🏫', value: facultyCount, label: 'Faculty Members' },
          { icon: '🏫', value: classCount,   label: 'Class Sections' },
          { icon: '📚', value: subjectCount, label: 'Subjects' },
        ].map((s, i) => (
          <div key={s.label} className={`stat-card animate-fade-up delay-${i + 1}`}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
        <a href="/dashboard/admin/users" className="card animate-fade-up delay-3" style={{ display: 'block', textDecoration: 'none', cursor: 'pointer' }}>
          <div className="card-header">
            <h3>👥 Manage Users</h3>
          </div>
          <p>Add students, faculty, and parents. Manage account access and roles.</p>
        </a>
        <a href="/dashboard/admin/settings" className="card animate-fade-up delay-4" style={{ display: 'block', textDecoration: 'none', cursor: 'pointer' }}>
          <div className="card-header">
            <h3>⚙️ Feature Settings</h3>
          </div>
          <p>Enable or disable optional modules like Library, Transport, and Fees.</p>
        </a>
      </div>
    </div>
  );
}
