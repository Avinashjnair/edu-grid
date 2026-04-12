'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Session } from 'next-auth';
import Sidebar from '@/components/Sidebar/Sidebar';
import MobileNavbar from '@/components/Navigation/MobileNavbar';

interface DashboardShellProps {
  children: React.ReactNode;
  session: Session;
}

export default function DashboardShell({ children, session }: DashboardShellProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = usePathname();

  // Close sidebar automatically when route changes on mobile
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  return (
    <div className="dashboard-layout">
      {/* Backdrop for mobile */}
      {isSidebarOpen && (
        <div 
          className="dashboard-backdrop" 
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar with toggle state */}
      <Sidebar 
        initialSession={session} 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
      />

      <main className="dashboard-main">
        {/* Mobile-only header */}
        <MobileNavbar 
          session={session} 
          onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} 
        />
        
        <div className="dashboard-content">
          {children}
        </div>
      </main>
    </div>
  );
}
