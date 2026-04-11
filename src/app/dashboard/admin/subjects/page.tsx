import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function AdminSubjectsPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'ADMIN') redirect('/login');

  const institutionId = (session.user as any).institutionId;
  const subjects = await db.subject.findMany({
    where: { institutionId },
    include: { department: true, _count: { select: { classes: true } } },
    orderBy: { code: 'asc' },
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Subjects</h1>
        <p>Define the academic subjects offered by your institution.</p>
      </div>

      <div className="card animate-fade-up delay-1">
        <div className="card-header">
          <h3>Subject List</h3>
          <button className="btn btn-primary btn-sm">Add Subject</button>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Subject Name</th>
                <th>Department</th>
                <th>Credits</th>
                <th>Sections</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td><code>{s.code}</code></td>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.department.name}</td>
                  <td><span className="badge badge-accent">{s.credits}</span></td>
                  <td>{s._count.classes}</td>
                </tr>
              ))}
              {subjects.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No subjects found.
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
