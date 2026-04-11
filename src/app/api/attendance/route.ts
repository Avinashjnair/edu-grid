import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== 'FACULTY') {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const { classId, date, attendanceData } = await req.json();

    if (!classId || !date || !attendanceData) {
      return new NextResponse('Missing required fields', { status: 400 });
    }

    // Transform date to ISO string at start of day to avoid timezone issues
    const attendanceDate = new Date(date);
    attendanceDate.setHours(0, 0, 0, 0);

    // Upsert each record (update if exists, create if not)
    for (const data of attendanceData) {
      await db.attendance.upsert({
        where: {
          studentId_classId_date: {
            studentId: data.studentId,
            classId,
            date: attendanceDate,
          },
        },
        update: {
          status: data.status,
          note: data.note || null,
        },
        create: {
          studentId: data.studentId,
          classId,
          date: attendanceDate,
          status: data.status,
          note: data.note || null,
        },
      });
    }

    return NextResponse.json({ message: 'Attendance recorded successfully' });
  } catch (error: any) {
    console.error('[ATTENDANCE_POST]', error);
    return new NextResponse(error.message || 'Internal Server Error', { status: 500 });
  }
}
