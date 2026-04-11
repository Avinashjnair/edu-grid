import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import CSVImporter          from '@/components/Import/CSVImporter';

async function getUsers(institutionId: string) {
  return await db.user.findMany({
    where: { institutionId },
    include: {
      studentProfile: { include: { department: true } },
      facultyProfile: { include: { department: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export default async function AdminUsersPage() {
  const session = await getServerSession(authOptions);
  // Middleware handles protection; we just need the institutionId
  const institutionId = (session?.user as any).institutionId;
  const users = await getUsers(institutionId);

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>User Management</h1>
        <p>Manage all faculty and students within your institution.</p>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-6)', flexWrap: 'wrap' }}>
        <CSVImporter type="STUDENT" />
        <CSVImporter type="FACULTY" />
        <CSVImporter type="PARENT" />
      </div>

      <div className="card animate-fade-up delay-1">
        <div className="card-header">
          <h3>Faculty & Students</h3>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>ID / Roll</th>
                <th>Department</th>
                <th>Email</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const profile = u.role === 'STUDENT' ? u.studentProfile : u.facultyProfile;
                const idNum = u.role === 'STUDENT' ? u.studentProfile?.enrollmentNumber : u.facultyProfile?.employeeId;
                const deptName = profile?.department?.name || '—';

                if (u.role === 'ADMIN' || u.role === 'GLOBAL_ADMIN') return null;

                return (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td>
                      <span className={`badge ${u.role === 'STUDENT' ? 'badge-accent' : 'badge-neutral'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td><code>{idNum || '—'}</code></td>
                    <td>{deptName}</td>
                    <td>{u.email}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
