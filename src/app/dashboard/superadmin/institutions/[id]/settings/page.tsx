import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';
import Link                 from 'next/link';

export default async function InstitutionSettingsPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'GLOBAL_ADMIN') redirect('/login');

  const { id } = await params;

  const inst = await db.institution.findUnique({
    where: { id }
  });

  if (!inst) redirect('/dashboard/superadmin/institutions');

  return (
    <div>
      <div className="page-header animate-fade-up">
        <Link href="/dashboard/superadmin/institutions" style={{ fontSize: '0.82rem', color: 'var(--color-text-3)', textDecoration: 'none', marginBottom: 'var(--space-2)', display: 'inline-block' }}>
          &larr; Back to Institutions
        </Link>
        <h1>{inst.name} Settings</h1>
        <p>Configure the college profile and enable/disable feature modules.</p>
      </div>

      <div className="card animate-fade-up delay-1">
        <div className="card-header">
          <h3>Module Configuration</h3>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 'var(--space-4)', padding: 'var(--space-4)' }}>
          {[
            { label: 'Assignments', flag: inst.isAssignmentsEnabled, desc: 'Allow faculty to post and grade assignments.' },
            { label: 'Library Management', flag: inst.isLibraryEnabled, desc: 'Track book inventory and student issues.' },
            { label: 'Fees & Finance', flag: inst.isFeesEnabled, desc: 'Manage invoices and payment tracking.' },
            { label: 'Transport', flag: inst.isTransportEnabled, desc: 'Mapping bus routes and tracking.' },
            { label: 'Notice Board', flag: inst.isNoticesEnabled, desc: 'Broadcast announcements to all users.' },
          ].map((m) => (
            <div key={m.label} style={{ background: 'rgba(255,255,255,0.03)', padding: 'var(--space-4)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h4 style={{ margin: 0 }}>{m.label}</h4>
                <span className={`badge ${m.flag ? 'badge-accent' : 'badge-neutral'}`}>
                  {m.flag ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--color-text-3)' }}>{m.desc}</p>
              <button className="btn btn-ghost btn-sm" style={{ marginTop: 'var(--space-3)', width: '100%' }}>
                {m.flag ? 'Disable' : 'Enable'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
