import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';

/**
 * API: /api/import/users
 * Method: POST
 * Body: { type: 'STUDENT' | 'FACULTY', data: any[] }
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const institutionId = (session.user as any).institutionId;
    const { type, data } = await req.json();

    if (!Array.isArray(data)) {
      return NextResponse.json({ error: 'Data must be an array' }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash('EduGrid@123', 12);
    const results = { success: 0, failed: 0, errors: [] as string[] };

    // Process in a transaction to ensure data integrity
    await db.$transaction(async (tx) => {
      for (const row of data) {
        try {
          const email = row.email || row.Email;
          const name = row.name || row.Name;
          const deptCode = row.departmentCode || row.Dept || row.Department;
          const idNum = row.id || row.RollNo || row.EmployeeID || row.studentEnrollmentNumber;

          if (!email || !name) {
            throw new Error(`Missing required fields for: ${email || 'unknown row'}`);
          }

          // Handle department for Faculty/Student
          let departmentId: string | undefined;
          if (type !== 'PARENT') {
            if (!deptCode || !idNum) throw new Error(`Missing Dept/ID for: ${email}`);
            const department = await tx.department.findFirst({
              where: { institutionId, code: deptCode.toUpperCase() }
            });
            if (!department) throw new Error(`Department code '${deptCode}' not found`);
            departmentId = department.id;
          }

          // Create or Find User
          let user = await tx.user.findUnique({ where: { email } });
          if (!user) {
            user = await tx.user.create({
              data: {
                email,
                name,
                password: hashedPassword,
                role: type as any,
                institutionId,
              }
            });
          }

          // Create specific profile
          if (type === 'STUDENT' && departmentId) {
            await tx.studentProfile.create({
              data: {
                userId: user.id,
                enrollmentNumber: idNum!,
                departmentId,
                batch: row.batch || row.Batch || '2024-2028',
              }
            });
          } else if (type === 'FACULTY' && departmentId) {
            await tx.facultyProfile.create({
              data: {
                userId: user.id,
                employeeId: idNum!,
                departmentId,
              }
            });
          } else if (type === 'PARENT') {
            // Find or create parent profile
            let parentProfile = await tx.parentProfile.findUnique({
              where: { userId: user.id }
            });
            if (!parentProfile) {
              parentProfile = await tx.parentProfile.create({
                data: { userId: user.id }
              });
            }

            // Link to student if enrollment number provided
            if (idNum) {
              const student = await tx.studentProfile.findUnique({
                where: { enrollmentNumber: idNum }
              });
              if (student) {
                await tx.studentProfile.update({
                  where: { id: student.id },
                  data: { parentId: parentProfile.id }
                });
              } else {
                throw new Error(`Student with enrollment '${idNum}' not found for parent '${email}'`);
              }
            }
          }

          results.success++;
        } catch (err: any) {
          results.failed++;
          results.errors.push(err.message);
        }
      }
    });

    return NextResponse.json({
      message: `Import complete. ${results.success} successful, ${results.failed} failed.`,
      results
    });

  } catch (error: any) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'Failed to process import: ' + error.message }, { status: 500 });
  }
}
