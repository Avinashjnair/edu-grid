import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

/**
 * API: /api/exams/[id]/marks
 * Method: POST
 * Body: { marks: { studentId: value } }
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !['FACULTY', 'ADMIN'].includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await props.params;
    const { marks } = await req.json();

    if (!marks || typeof marks !== 'object') {
      return NextResponse.json({ error: 'Valid marks data required' }, { status: 400 });
    }

    const exam = await db.exam.findUnique({
      where: { id },
      include: { class: true }
    });

    if (!exam) return NextResponse.json({ error: 'Exam not found' }, { status: 404 });

    // Verify ownership
    if (session.user.role === 'FACULTY' && exam.class.facultyId !== session.user.id) {
      return NextResponse.json({ error: 'Unauthorized class access' }, { status: 403 });
    }

    // Validate each mark
    const studentIds = Object.keys(marks);
    for (const studentId of studentIds) {
      const score = marks[studentId];
      if (typeof score !== 'number' || score < 0 || score > exam.maxMarks) {
        return NextResponse.json({ 
          error: `Invalid mark ${score} for student ${studentId}. Must be between 0 and ${exam.maxMarks}.` 
        }, { status: 400 });
      }
    }

    // Bulk upsert marks
    const operations = Object.entries(marks).map(([studentId, marksObtained]) => {
      return db.mark.upsert({
        where: { examId_studentId: { examId: id, studentId } },
        update: { marksObtained: marksObtained as number },
        create: { 
          examId: id, 
          studentId, 
          marksObtained: marksObtained as number 
        }
      });
    });

    await db.$transaction(operations);

    return NextResponse.json({ message: 'Marks saved successfully' });

  } catch (error: unknown) {
    console.error('Save marks error:', error);
    return NextResponse.json({ error: 'Failed to save marks' }, { status: 500 });
  }
}
