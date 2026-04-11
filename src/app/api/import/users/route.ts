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
          const idNum = row.id || row.RollNo || row.EmployeeID;

          if (!email || !name || !deptCode || !idNum) {
            throw new Error(`Missing required fields for: ${email || 'unknown row'}`);
          }

          // Find department
          const department = await tx.department.findFirst({
            where: { institutionId, code: deptCode.toUpperCase() }
          });

          if (!department) {
            throw new Error(`Department code '${deptCode}' not found`);
          }

          // Create User
          const user = await tx.user.create({
            data: {
              email,
              name,
              password: hashedPassword,
              role: type,
              institutionId,
            }
          });

          // Create specific profile
          if (type === 'STUDENT') {
            await tx.studentProfile.create({
              data: {
                userId: user.id,
                enrollmentNumber: idNum,
                departmentId: department.id,
                batch: row.batch || row.Batch || '2024-2028',
              }
            });
          } else if (type === 'FACULTY') {
            await tx.facultyProfile.create({
              data: {
                userId: user.id,
                employeeId: idNum,
                departmentId: department.id,
              }
            });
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
