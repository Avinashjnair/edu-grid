import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import TimetableDisplay      from '@/components/TimetableDisplay';

export default async function StudentTimetablePage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'STUDENT') redirect('/login');

  const userId = (session.user as any).id;
  const student = await db.studentProfile.findUnique({
    where: { userId },
    include: { enrollments: { select: { classId: true } } }
  });

  if (!student) redirect('/login');

  const schedule = await db.schedule.findMany({
    where: { 
      classId: { in: student.enrollments.map(e => e.classId) } 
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
        <h1>My Schedule</h1>
        <p>Your weekly academic timetable according to your enrolled classes.</p>
      </div>

      <TimetableDisplay schedule={schedule as any} />
    </div>
  );
}
