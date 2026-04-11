import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import StudentAssignmentsClient from './StudentAssignmentsClient';

export default async function StudentAssignmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'STUDENT') redirect('/login');

  const userId = (session.user as any).id;
  const student = await db.studentProfile.findUnique({
    where: { userId },
    include: { enrollments: { select: { classId: true } } }
  });

  if (!student) redirect('/login');

  const assignments = await db.assignment.findMany({
    where: {
      classId: { in: student.enrollments.map(e => e.classId) }
    },
    include: {
      class: { include: { subject: true } },
      submissions: {
        where: { studentId: student.id }
      }
    },
    orderBy: { dueDate: 'asc' }
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>My Assignments</h1>
        <p>Stay on top of your coursework and submit your assignments here.</p>
      </div>

      <StudentAssignmentsClient initialAssignments={assignments as any} />
    </div>
  );
}
