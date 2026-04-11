import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function InstitutionsManagement() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'GLOBAL_ADMIN') redirect('/login');

  const institutions = await db.institution.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Institution Management</h1>
        <p>Manage all tenants and regulate platform-wide feature modules.</p>
      </div>

      <div className="card animate-fade-up delay-1">
        <div className="card-header">
          <h3>All Institutions</h3>
          <button className="btn btn-primary btn-sm">Add New Institution</button>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Institution Name</th>
                <th>Subdomain</th>
                <th>Modules</th>
                <th>Created</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {institutions.map((inst) => (
                <tr key={inst.id}>
                  <td><strong>{inst.name}</strong></td>
                  <td><code style={{ background: 'rgba(255,255,255,0.05)', padding: '2px 4px', borderRadius: 4 }}>{inst.subdomain}</code></td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {inst.isNoticesEnabled && <span className="badge badge-accent">Notices</span>}
                      {inst.isAssignmentsEnabled && <span className="badge badge-accent">Assignments</span>}
                      {inst.isLibraryEnabled && <span className="badge badge-accent">Library</span>}
                      {inst.isFeesEnabled && <span className="badge badge-accent">Fees</span>}
                    </div>
                  </td>
                  <td>{new Date(inst.createdAt).toLocaleDateString()}</td>
                  <td><span className="badge badge-neutral">Active</span></td>
                  <td>
                    <a href={`/dashboard/superadmin/institutions/${inst.id}/settings`} className="btn btn-ghost btn-sm">
                      Configure
                    </a>
                  </td>
                </tr>
              ))}
              {institutions.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No institutions registered yet.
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
