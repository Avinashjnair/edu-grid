import { getServerSession } from 'next-auth';
import { redirect }         from 'next/navigation';
import { authOptions }      from '@/lib/auth';
import { db }               from '@/lib/db';

export default async function ParentDashboard() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'PARENT') redirect('/login');

  const userId = (session.user as any).id as string;

  const parent = await db.parentProfile.findUnique({
    where: { userId },
    include: {
      children: {
        include: {
          user: { select: { name: true, email: true } },
          department: { select: { name: true } },
          enrollments: { select: { id: true } },
        },
      },
    },
  });

  if (!parent) redirect('/login');

  return (
    <div>
      <div className="page-header animate-fade-up">
        <h1>Parent Dashboard</h1>
        <p>Track your child&apos;s academic progress, attendance, and results.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {parent.children.map((child, i) => (
          <div key={child.id} className={`card animate-fade-up delay-${i + 1}`}>
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <div style={{
                  width: 42, height: 42, borderRadius: '50%', background: 'var(--gradient-accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, fontSize: '1rem', color: '#fff',
                }}>
                  {child.user.name.charAt(0)}
                </div>
                <div>
                  <h4>{child.user.name}</h4>
                  <p style={{ fontSize: '0.82rem', marginTop: 2 }}>
                    {child.department.name} &middot; Batch {child.batch} &middot;
                    <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                      {child.enrollmentNumber}
                    </span>
                  </p>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              <a href={`/dashboard/parent/attendance?studentId=${child.id}`} className="btn btn-ghost btn-sm">
                ✅ View Attendance
              </a>
              <a href={`/dashboard/parent/results?studentId=${child.id}`} className="btn btn-ghost btn-sm">
                📊 View Results
              </a>
            </div>
          </div>
        ))}

        {parent.children.length === 0 && (
          <div className="card" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
            <p>No students linked to your account yet. Please contact your institution&apos;s admin.</p>
          </div>
        )}
      </div>
    </div>
  );
}
