import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import AttendanceClient     from './AttendanceClient';

export default async function StudentAttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'STUDENT') redirect('/login');

  const userId = (session.user as any).id;
  const student = await db.studentProfile.findUnique({
    where: { userId },
    include: {
      enrollments: { include: { class: { include: { subject: true } } } },
      attendance: {
        include: { class: { include: { subject: true } } },
        orderBy: { date: 'desc' },
      }
    }
  });

  if (!student) redirect('/login');

  // Get only the subjects student is enrolled in
  const subjects = Array.from(new Set(student.enrollments.map(e => e.class.subject.name)));

  const presentCount = student.attendance.filter(a => a.status === 'PRESENT').length;
  const total = student.attendance.length;
  const percentage = total > 0 ? Math.round((presentCount / total) * 100) : 0;

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>My Attendance</h1>
        <p>Track your presence across all enrolled class sections.</p>
      </div>

      <div className="stats-grid animate-fade-up">
        <div className="stat-card">
          <div className="stat-icon">📅</div>
          <div className="stat-value">{total}</div>
          <div className="stat-label">Total Days</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div className="stat-value">{presentCount}</div>
          <div className="stat-label">Days Present</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-value">{percentage}%</div>
          <div className="stat-label">Attendance Rate</div>
        </div>
      </div>

      <div className="animate-fade-up" style={{ marginTop: 'var(--space-8)' }}>
        <AttendanceClient 
          records={student.attendance} 
          subjects={subjects} 
        />
      </div>
    </div>
  );
}
