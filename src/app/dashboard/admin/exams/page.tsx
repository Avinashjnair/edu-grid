import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import CSVImporter from '@/components/Import/CSVImporter';

export default async function AdminExamsPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'ADMIN') redirect('/login');

  const institutionId = (session.user as any).institutionId;

  // Fetch all classes for manual creation form
  const classes = await db.classSection.findMany({
    where: { institutionId },
    include: { subject: true },
    orderBy: { name: 'asc' }
  });

  // Fetch upcoming exams
  const exams = await db.exam.findMany({
    where: { class: { institutionId } },
    include: { 
      class: { include: { subject: true } },
      marks: { select: { id: true } }
    },
    orderBy: { date: 'asc' }
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Exam Management</h1>
        <p>Schedule examinations and manage academic timetables.</p>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-4)', marginBottom: 'var(--space-8)', flexWrap: 'wrap' }}>
        <CSVImporter type="EXAM" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Manual Creation Form (Placeholder for complexity, keeping it simple for now) */}
        <div className="card animate-fade-up">
          <div className="card-header">
            <h3>Schedule New Exam</h3>
          </div>
          <form action="/api/exams/create" method="POST" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div className="form-group">
              <label>Select Class</label>
              <select name="classId" required className="form-control">
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({c.subject.name})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Exam Name</label>
              <input type="text" name="name" placeholder="e.g. Midterm 1" required className="form-control" />
            </div>
            <div className="form-group">
              <label>Exam Date</label>
              <input type="date" name="date" required className="form-control" />
            </div>
            <div className="form-group">
              <label>Maximum Marks</label>
              <input type="number" name="maxMarks" defaultValue="100" className="form-control" />
            </div>
            <button type="submit" className="btn btn-primary">Create Exam</button>
          </form>
        </div>

        {/* Exam Timetable List */}
        <div className="md:col-span-2 card animate-fade-up delay-1">
          <div className="card-header">
            <h3>Examination Timetable</h3>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Exam / Class</th>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Max Marks</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {exams.map(exam => (
                  <tr key={exam.id}>
                    <td>
                      <strong>{exam.name}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-3)' }}>{exam.class.name}</div>
                    </td>
                    <td>{exam.class.subject.name}</td>
                    <td>{new Date(exam.date).toLocaleDateString()}</td>
                    <td>{exam.maxMarks}</td>
                    <td>
                      <span className={`badge ${exam.marks.length > 0 ? 'badge-success' : 'badge-neutral'}`}>
                        {exam.marks.length > 0 ? 'Graded' : 'Scheduled'}
                      </span>
                    </td>
                  </tr>
                ))}
                {exams.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                      No exams scheduled yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
