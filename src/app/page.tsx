import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  if (!session) redirect('/login');

  // Redirect to role-specific dashboard
  const role = (session.user as any).role;
  const dashboardMap: Record<string, string> = {
    GLOBAL_ADMIN: '/dashboard/superadmin',
    ADMIN:        '/dashboard/admin',
    FACULTY:      '/dashboard/faculty',
    STUDENT:      '/dashboard/student',
    PARENT:       '/dashboard/parent',
  };

  redirect(dashboardMap[role] ?? '/login');
}
