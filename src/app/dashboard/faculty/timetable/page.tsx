import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import TimetableDisplay      from '@/components/TimetableDisplay';

export default async function FacultyTimetablePage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'FACULTY') redirect('/login');

  const userId = (session.user as any).id;
  const faculty = await db.facultyProfile.findUnique({
    where: { userId },
    include: { classes: { select: { id: true } } }
  });

  if (!faculty) redirect('/login');

  const schedule = await db.schedule.findMany({
    where: { 
      classId: { in: faculty.classes.map(c => c.id) } 
    },
    include: {
      class: {
        include: { subject: true }
      }
    },
    orderBy: [
      { dayOfWeek: 'asc' },
      { startTime: 'asc' }
    ]
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Weekly Timetable</h1>
        <p>Your full schedule of assigned classes for the current semester.</p>
      </div>

      <TimetableDisplay schedule={schedule as any} />
    </div>
  );
}
