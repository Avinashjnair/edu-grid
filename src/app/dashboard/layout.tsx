import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AuthProvider from '@/components/AuthProvider';
import Sidebar from '@/components/Sidebar/Sidebar';
import styles from './dashboard.module.css';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login');
  }

  return (
    <AuthProvider session={session}>
      <div className={styles.layout}>
        <Sidebar initialSession={session} />
        <main className={styles.main}>
          <div className={styles.content}>
            {children}
          </div>
        </main>
      </div>
    </AuthProvider>
  );
}
