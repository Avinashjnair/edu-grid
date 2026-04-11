import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import FacultyAssignmentsClient from './FacultyAssignmentsClient';

export default async function FacultyAssignmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'FACULTY') redirect('/login');

  const userId = (session.user as any).id;
  const faculty = await db.facultyProfile.findUnique({
    where: { userId },
    include: {
      classes: {
        include: { subject: true },
      },
    },
  });

  if (!faculty) redirect('/login');

  // Fetch existing assignments for faculty's classes
  const assignments = await db.assignment.findMany({
    where: { 
      classId: { in: faculty.classes.map(c => c.id) } 
    },
    include: { class: true },
    orderBy: { dueDate: 'asc' },
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Assignments</h1>
        <p>Create and track academic tasks for your students.</p>
      </div>

      <FacultyAssignmentsClient 
        classes={faculty.classes as any} 
        initialAssignments={assignments as any} 
      />
    </div>
  );
}
