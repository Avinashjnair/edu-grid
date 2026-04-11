import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;

    // Optional: Add more granular role-based redirection here 
    // if a user manually tries to access another dashboard
    if (path.startsWith('/dashboard/admin') && token?.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    
    if (path.startsWith('/dashboard/superadmin') && token?.role !== 'GLOBAL_ADMIN') {
      return NextResponse.redirect(new URL('/login', req.url));
    }

    if (path.startsWith('/dashboard/faculty') && token?.role !== 'FACULTY') {
      return NextResponse.redirect(new URL('/login', req.url));
    }

    if (path.startsWith('/dashboard/student') && token?.role !== 'STUDENT') {
      return NextResponse.redirect(new URL('/login', req.url));
    }

    if (path.startsWith('/dashboard/parent') && token?.role !== 'PARENT') {
      return NextResponse.redirect(new URL('/login', req.url));
    }
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
);

export const config = {
  matcher: ['/dashboard/:path*'],
};
