import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== 'STUDENT') {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const userId = (session.user as any).id;
    const student = await db.studentProfile.findUnique({ where: { userId } });
    if (!student) return new NextResponse('Student not found', { status: 404 });

    const { assignmentId, fileUrl } = await req.json();

    if (!assignmentId || !fileUrl) {
      return new NextResponse('Missing required fields', { status: 400 });
    }

    const submission = await db.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: student.id,
        },
      },
      update: {
        fileUrl,
        submittedAt: new Date(),
      },
      create: {
        assignmentId,
        studentId: student.id,
        fileUrl,
      },
    });

    return NextResponse.json(submission);
  } catch (error: any) {
    console.error('[SUBMISSION_POST]', error);
    return new NextResponse(error.message || 'Internal Server Error', { status: 500 });
  }
}
