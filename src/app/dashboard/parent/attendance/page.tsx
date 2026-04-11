import { getServerSession } from 'next-auth';
import { redirect, notFound } from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import AttendanceClient     from '../../student/attendance/AttendanceClient';

export default async function ParentAttendancePage(props: { searchParams: Promise<{ studentId?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'PARENT') redirect('/login');

  const userId = (session.user as any).id;
  const parent = await db.parentProfile.findUnique({
    where: { userId },
    include: { 
      children: { 
        include: { 
          user: true,
          enrollments: { include: { class: { include: { subject: true } } } }
        } 
      } 
    }
  });

  if (!parent) redirect('/login');

  const studentId = searchParams.studentId || parent.children[0]?.id;
  const selectedChild = parent.children.find(c => c.id === studentId);

  if (!selectedChild) return notFound();

  const attendance = await db.attendance.findMany({
    where: { studentId },
    include: { class: { include: { subject: true } } },
    orderBy: { date: 'desc' },
  });

  // Get subjects specific to the selected child
  const subjects = Array.from(new Set(selectedChild.enrollments.map(e => e.class.subject.name)));

  const presentCount = attendance.filter(a => a.status === 'PRESENT').length;
  const total = attendance.length;
  const percentage = total > 0 ? Math.round((presentCount / total) * 100) : 0;

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Attendance Tracker</h1>
        <p>Monitoring attendance for: <strong>{selectedChild.user.name}</strong></p>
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
          <div className="stat-icon">✅</div>
          <div className="stat-value">{percentage}%</div>
          <div className="stat-label">Attendance Rate</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📅</div>
          <div className="stat-value">{presentCount} / {total}</div>
          <div className="stat-label">Present vs Total</div>
        </div>
      </div>

      <div className="animate-fade-up" style={{ marginTop: 'var(--space-8)' }}>
        <AttendanceClient 
          records={attendance} 
          subjects={subjects} 
        />
      </div>
    </div>
  );
}
