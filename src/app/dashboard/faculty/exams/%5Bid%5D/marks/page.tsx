import { getServerSession } from 'next-auth';
import { redirect, notFound } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import MarkingClient from './MarkingClient';

export default async function ExamMarkingPage(props: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'FACULTY') redirect('/login');

  const { id } = await props.params;

  const exam = await db.exam.findUnique({
    where: { id },
    include: {
      class: {
        include: {
          subject: true,
          enrollments: {
            include: { student: { include: { user: true } } }
          }
        }
      },
      marks: true
    }
  });

  if (!exam) return notFound();

  // Ensure this faculty owns this class
  if (exam.class.facultyId !== (session.user as any).id && (session.user as any).role !== 'ADMIN') {
    redirect('/dashboard/faculty/exams');
  }

  const students = exam.class.enrollments.map(e => e.student);

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Exam Grading</h1>
        <p>
          Exam: <strong>{exam.name}</strong> &middot; 
          Class: <strong>{exam.class.name}</strong> ({exam.class.subject.name})
        </p>
      </div>

      <MarkingClient 
        exam={exam} 
        students={students} 
        initialMarks={exam.marks} 
      />
    </div>
  );
}
