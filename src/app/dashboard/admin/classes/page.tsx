import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function AdminClassesPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'ADMIN') redirect('/login');

  const institutionId = (session.user as any).institutionId;
  const classes = await db.classSection.findMany({
    where: { institutionId },
    include: { 
      subject: true, 
      faculty: { include: { user: { select: { name: true } } } },
      department: true,
      _count: { select: { enrollments: true } }
    },
    orderBy: { name: 'asc' },
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Class Sections</h1>
        <p>Manage the mapping between subjects, faculty, and student batches.</p>
      </div>

      <div className="card animate-fade-up delay-1">
        <div className="card-header">
          <h3>Active Sections</h3>
          <button className="btn btn-primary btn-sm">Create Section</button>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Section Name</th>
                <th>Subject</th>
                <th>Department</th>
                <th>Faculty</th>
                <th>Enrolled</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.subject.name} <code style={{ fontSize: '0.75rem' }}>({c.subject.code})</code></td>
                  <td>{c.department.name}</td>
                  <td>{c.faculty.user.name}</td>
                  <td><span className="badge badge-neutral">{c._count.enrollments} Students</span></td>
                </tr>
              ))}
              {classes.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No class sections found.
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
