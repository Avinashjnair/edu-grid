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

    const { classId, title, description, dueDate, fileUrl } = await req.json();

    if (!classId || !title || !dueDate) {
      return new NextResponse('Missing required fields', { status: 400 });
    }

    const assignment = await db.assignment.create({
      data: {
        classId,
        title,
        description,
        dueDate: new Date(dueDate),
        fileUrl,
      },
    });

    return NextResponse.json(assignment);
  } catch (error: any) {
    console.error('[ASSIGNMENTS_POST]', error);
    return new NextResponse(error.message || 'Internal Server Error', { status: 500 });
  }
}
