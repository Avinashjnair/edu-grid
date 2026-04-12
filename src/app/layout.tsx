import type { Metadata } from 'next';
import './globals.css';

// Fixed deployment manifest sync

export const metadata: Metadata = {
  title: {
    default: 'Edu-Grid LMS',
    template: '%s | Edu-Grid',
  },
  description:
    'Edu-Grid — A next-generation, multi-tenant Learning Management System for schools and colleges.',
  keywords: ['LMS', 'Learning Management', 'Education', 'School', 'College', 'Attendance', 'Marks'],
  authors: [{ name: 'Edu-Grid' }],
  viewport: 'width=device-width, initial-scale=1',
  themeColor: '#09090f',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
