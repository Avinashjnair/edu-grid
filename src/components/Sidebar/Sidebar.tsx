'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { Session } from 'next-auth';
import styles from './Sidebar.module.css';

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const navByRole: Record<string, NavItem[]> = {
  GLOBAL_ADMIN: [
    { href: '/dashboard/superadmin', label: 'Overview', icon: '⊞' },
    { href: '/dashboard/superadmin/institutions', label: 'Institutions', icon: '🏛' },
  ],
  ADMIN: [
    { href: '/dashboard/admin', label: 'Overview', icon: '⊞' },
    { href: '/dashboard/admin/departments', label: 'Departments', icon: '🏢' },
    { href: '/dashboard/admin/users', label: 'Users', icon: '👥' },
    { href: '/dashboard/admin/subjects', label: 'Subjects', icon: '📚' },
    { href: '/dashboard/admin/classes', label: 'Classes', icon: '🏫' },
    { href: '/dashboard/admin/exams', label: 'Exams', icon: '📝' },
  ],
  FACULTY: [
    { href: '/dashboard/faculty', label: 'Overview', icon: '⊞' },
    { href: '/dashboard/faculty/attendance', label: 'Attendance', icon: '✅' },
    { href: '/dashboard/faculty/exams', label: 'Exams & Marks', icon: '📝' },
    { href: '/dashboard/faculty/assignments', label: 'Assignments', icon: '📎' },
    { href: '/dashboard/faculty/timetable', label: 'Timetable', icon: '📅' },
  ],
  STUDENT: [
    { href: '/dashboard/student', label: 'Overview', icon: '⊞' },
    { href: '/dashboard/student/attendance', label: 'Attendance', icon: '✅' },
    { href: '/dashboard/student/results', label: 'Results', icon: '📊' },
    { href: '/dashboard/student/assignments', label: 'Assignments', icon: '📎' },
    { href: '/dashboard/student/timetable', label: 'Timetable', icon: '📅' },
  ],
  PARENT: [
    { href: '/dashboard/parent', label: 'Overview', icon: '⊞' },
    { href: '/dashboard/parent/attendance', label: 'Attendance', icon: '✅' },
    { href: '/dashboard/parent/results', label: 'Results', icon: '📊' },
  ],
};

export default function Sidebar({ 
  initialSession,
  isOpen,
  onClose
}: { 
  initialSession?: Session | null,
  isOpen?: boolean,
  onClose?: () => void
}) {
  const { data: sessionData, status } = useSession();
  const pathname = usePathname();
  
  // Use server session if available, otherwise fallback to hook
  const session = (initialSession || sessionData) as Session | null;
  const isLoading = !session && status === 'loading';
  
  const role = session?.user?.role;
  const name = session?.user?.name ?? '—';
  const navItems = role ? (navByRole[role] ?? []) : [];

  return (
    <aside className={`${styles.sidebar} ${isOpen ? styles.open : ''}`}>
      {/* Mobile Close Button */}
      <button type="button" className={styles.mobileClose} onClick={onClose} aria-label="Close sidebar">✕</button>

      {/* Logo */}
      <div className={styles.logo}>
        <div className={styles.logoIcon}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <span className={styles.logoText}>Edu-Grid</span>
      </div>

      {/* Navigation */}
      <nav className={styles.nav} aria-label="Main navigation">
        {isLoading ? (
          <ul className={styles.skeletonList}>
            {[1, 2, 3, 4].map((i) => (
              <li key={i} className={styles.skeletonItem}>
                <div className={styles.skeletonIcon}></div>
                <div className={styles.skeletonText}></div>
              </li>
            ))}
          </ul>
        ) : (
          <ul>
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navItem} ${isActive ? styles.active : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className={styles.navIcon}>{item.icon}</span>
                    <span className={styles.navLabel}>{item.label}</span>
                    {isActive && <span className={styles.activeDot} aria-hidden />}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      {/* User Footer */}
      <div className={styles.userSection}>
        {isLoading ? (
          <div className={styles.userInfo}>
            <div className={styles.skeletonAvatar}></div>
            <div className={styles.userText}>
              <div className={styles.skeletonUserName}></div>
              <div className={styles.skeletonUserRole}></div>
            </div>
          </div>
        ) : (
          <>
            <div className={styles.userInfo}>
              <div className={styles.avatar}>{name.charAt(0).toUpperCase()}</div>
              <div className={styles.userText}>
                <span className={styles.userName}>{name}</span>
                <span className={styles.userRole}>{role?.replace('_', ' ')}</span>
              </div>
            </div>
            <button
              className={styles.signOut}
              onClick={() => signOut({ callbackUrl: '/login' })}
              aria-label="Sign out"
              title="Sign out"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
