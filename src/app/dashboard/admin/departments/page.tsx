import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function AdminDepartmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'ADMIN') redirect('/login');

  const institutionId = (session.user as any).institutionId;
  const departments = await db.department.findMany({
    where: { institutionId },
    include: { _count: { select: { studentProfiles: true, facultyProfiles: true } } },
    orderBy: { name: 'asc' },
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Departments</h1>
        <p>Manage the different academic divisions of your college.</p>
      </div>

      <div className="card animate-fade-up delay-1">
        <div className="card-header">
          <h3>Active Departments</h3>
          <button className="btn btn-primary btn-sm">Add Department</button>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Total Students</th>
                <th>Total Faculty</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.name}</strong></td>
                  <td><code>{d.code}</code></td>
                  <td>{d._count.studentProfiles}</td>
                  <td>{d._count.facultyProfiles}</td>
                </tr>
              ))}
              {departments.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No departments found.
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
