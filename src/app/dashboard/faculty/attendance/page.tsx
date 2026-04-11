import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import FacultyAttendanceClient from './FacultyAttendanceClient';

export default async function FacultyAttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'FACULTY') redirect('/login');

  const userId = (session.user as any).id;
  const faculty = await db.facultyProfile.findUnique({
    where: { userId },
    include: {
      classes: {
        include: {
          subject: true,
          enrollments: {
            include: { student: { include: { user: { select: { name: true } } } } }
          }
        }
      }
    }
  });

  if (!faculty) redirect('/login');

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Attendance Management</h1>
        <p>Mark and review attendance for your assigned classes.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
        {faculty.classes.map((cls) => (
          <FacultyAttendanceClient key={cls.id} cls={cls as any} />
        ))}

        {faculty.classes.length === 0 && (
          <div className="card" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
            <p style={{ color: 'var(--color-text-3)' }}>You have no classes assigned for attendance.</p>
          </div>
        )}
      </div>
    </div>
  );
}
