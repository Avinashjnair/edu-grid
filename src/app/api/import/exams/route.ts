import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

/**
 * API: /api/import/exams
 * Body: { data: any[] }
 * Expected CSV headers: className, name, date, maxMarks
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const institutionId = (session.user as any).institutionId;
    const { data } = await req.json();

    if (!Array.isArray(data)) {
      return NextResponse.json({ error: 'Data must be an array' }, { status: 400 });
    }

    const results = { success: 0, failed: 0, errors: [] as string[] };

    await db.$transaction(async (tx) => {
      for (const row of data) {
        try {
          const className = row.className || row.Class || row.Section;
          const examName = row.name || row.ExamName || row.Title;
          const date = row.date || row.Date;
          const maxMarks = parseInt(row.maxMarks || row.MaxMarks || '100');

          if (!className || !examName || !date) {
            throw new Error(`Missing fields for exam: ${examName || 'unknown'}`);
          }

          // Find class section
          const cls = await tx.classSection.findFirst({
            where: { 
              institutionId,
              name: { equals: className, mode: 'insensitive' }
            }
          });

          if (!cls) {
            throw new Error(`Class section '${className}' not found`);
          }

          // Create Exam
          await tx.exam.create({
            data: {
              classId: cls.id,
              name: examName,
              date: new Date(date),
              maxMarks,
            }
          });

          results.success++;
        } catch (err: any) {
          results.failed++;
          results.errors.push(err.message);
        }
      }
    });

    return NextResponse.json({
      message: `Import complete. ${results.success} exams scheduled, ${results.failed} failed.`,
      results
    });

  } catch (error: any) {
    console.error('Exam import error:', error);
    return NextResponse.json({ error: 'Failed to process import: ' + error.message }, { status: 500 });
  }
}
