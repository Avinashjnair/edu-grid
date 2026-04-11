import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function SuperAdminDashboard() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'GLOBAL_ADMIN') redirect('/login');

  const [institutionCount, userCount] = await Promise.all([
    db.institution.count(),
    db.user.count(),
  ]);

  const recentInstitutions = await db.institution.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
  });

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Global Overview</h1>
        <p>Manage all institutions and platform-wide settings from here.</p>
      </div>

      <div className="stats-grid">
        {[
          { icon: '🏛', value: institutionCount, label: 'Total Institutions' },
          { icon: '👥', value: userCount,        label: 'Total Users' },
          { icon: '✅', value: '—',              label: 'Active Today' },
          { icon: '📈', value: '—',              label: 'Monthly Growth' },
        ].map((s, i) => (
          <div key={s.label} className={`stat-card animate-fade-up delay-${i + 1}`}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="card animate-fade-up delay-3">
        <div className="card-header">
          <h3>Recent Institutions</h3>
          <a href="/dashboard/superadmin/institutions" className="btn btn-ghost btn-sm">
            View all
          </a>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Subdomain</th>
                <th>Assignments</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {recentInstitutions.map((inst) => (
                <tr key={inst.id}>
                  <td><strong>{inst.name}</strong></td>
                  <td><span className="badge badge-neutral">{inst.subdomain}</span></td>
                  <td>
                    <span className={`badge ${inst.isAssignmentsEnabled ? 'badge-success' : 'badge-neutral'}`}>
                      {inst.isAssignmentsEnabled ? 'ON' : 'OFF'}
                    </span>
                  </td>
                  <td style={{ color: 'var(--color-text-2)', fontSize: '0.85rem' }}>
                    {new Date(inst.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {recentInstitutions.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: '2rem' }}>
                    No institutions yet. Create your first one.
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
