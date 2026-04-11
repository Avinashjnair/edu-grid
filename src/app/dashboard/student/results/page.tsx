import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function StudentResultsPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'STUDENT') redirect('/login');

  const userId = (session.user as any).id;
  const student = await db.studentProfile.findUnique({
    where: { userId },
    include: {
      marks: {
        include: { exam: { include: { class: { include: { subject: true } } } } },
        orderBy: { exam: { date: 'desc' } },
      }
    }
  });

  if (!student) redirect('/login');

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Academic Performance</h1>
        <p>Review your examination results and grading history.</p>
      </div>

      <div className="card animate-fade-up delay-1">
        <div className="card-header">
          <h3>Exam Transcript</h3>
          <button className="btn btn-ghost btn-sm">Download Marksheet</button>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Subject</th>
                <th>Exam Name</th>
                <th>Date</th>
                <th>Marks</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {student.marks.map((m) => {
                const percentage = Math.round((m.marksObtained / m.exam.maxMarks) * 100);
                let grade = 'F';
                if (percentage >= 90) grade = 'A+';
                else if (percentage >= 80) grade = 'A';
                else if (percentage >= 70) grade = 'B';
                else if (percentage >= 60) grade = 'C';
                else if (percentage >= 50) grade = 'D';

                return (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.exam.class.subject.name}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-3)' }}>{m.exam.class.name}</div>
                    </td>
                    <td>{m.exam.name}</td>
                    <td>{new Date(m.exam.date).toLocaleDateString()}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600 }}>{m.marksObtained} / {m.exam.maxMarks}</span>
                        <span className={`badge ${percentage >= 50 ? 'badge-accent' : 'badge-error'}`}>{grade}</span>
                      </div>
                    </td>
                    <td>{percentage >= 50 ? 'Passed' : 'Needs Improvement'}</td>
                  </tr>
                );
              })}
              {student.marks.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No examination marks found in the system.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
