import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function FacultyExamsPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'FACULTY') redirect('/login');

  const userId = (session.user as any).id;
  const faculty = await db.facultyProfile.findUnique({
    where: { userId },
    include: {
      classes: {
        include: {
          subject: true,
          exams: { include: { marks: true } }
        }
      }
    }
  });

  if (!faculty) redirect('/login');

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Exams & Marks</h1>
        <p>Manage examinations and grading for your students.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        {faculty.classes.map((cls, i) => (
          <div key={cls.id} className={`card animate-fade-up delay-${i + 1}`}>
            <div className="card-header">
              <h3>{cls.name} &middot; {cls.subject.name}</h3>
              <button className="btn btn-primary btn-sm">Create New Exam</button>
            </div>
            
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Exam Name</th>
                    <th>Date</th>
                    <th>Max Marks</th>
                    <th>Submissions</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {cls.exams.map((exam) => (
                    <tr key={exam.id}>
                      <td><strong>{exam.name}</strong></td>
                      <td>{new Date(exam.date).toLocaleDateString()}</td>
                      <td>{exam.maxMarks}</td>
                      <td>{exam.marks.length} Graded</td>
                      <td><button className="btn btn-ghost btn-sm">Enter Marks</button></td>
                    </tr>
                  ))}
                  {cls.exams.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                        No exams scheduled for this class.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
