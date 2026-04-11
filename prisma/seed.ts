import { PrismaClient, Role, AttendanceStatus, DayOfWeek } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Edu-Grid database...');

  const hashedPassword = await bcrypt.hash('Admin@123', 12);

  // 1. ─── Global SuperAdmin ───────────────────────────────────────────────────
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@edugrid.app' },
    update: {},
    create: {
      email: 'superadmin@edugrid.app',
      password: hashedPassword,
      name: 'Global Admin',
      role: Role.GLOBAL_ADMIN,
    },
  });
  console.log(`✅ SuperAdmin created: ${superAdmin.email}`);

  // 2. ─── Demo Institution ───────────────────────────────────────────────────
  const institution = await prisma.institution.upsert({
    where: { subdomain: 'demo' },
    update: {},
    create: {
      name: 'Demo University',
      subdomain: 'demo',
      isNoticesEnabled: true,
      isAssignmentsEnabled: true,
      isLibraryEnabled: true,
    },
  });
  console.log(`✅ Institution created: ${institution.name}`);

  // 3. ─── Departments ────────────────────────────────────────────────────────
  const csDept = await prisma.department.upsert({
    where: { code: 'CS' },
    update: {},
    create: {
      institutionId: institution.id,
      name: 'Computer Science',
      code: 'CS',
    },
  });

  const eeDept = await prisma.department.upsert({
    where: { code: 'EE' },
    update: {},
    create: {
      institutionId: institution.id,
      name: 'Electrical Engineering',
      code: 'EE',
    },
  });
  console.log(`✅ Departments created: CS, EE`);

  // 4. ─── Institution Admin ──────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.edugrid.app' },
    update: {},
    create: {
      email: 'admin@demo.edugrid.app',
      password: hashedPassword,
      name: 'Demo Admin',
      role: Role.ADMIN,
      institutionId: institution.id,
    },
  });
  console.log(`✅ Institution Admin created: ${admin.email}`);

  // 5. ─── Faculty (Teacher) ──────────────────────────────────────────────────
  const facultyUser = await prisma.user.upsert({
    where: { email: 'teacher@demo.edugrid.app' },
    update: {},
    create: {
      email: 'teacher@demo.edugrid.app',
      password: hashedPassword,
      name: 'John Doe',
      role: Role.FACULTY,
      institutionId: institution.id,
    },
  });

  const facultyProfile = await prisma.facultyProfile.upsert({
    where: { userId: facultyUser.id },
    update: { departmentId: csDept.id },
    create: {
      userId: facultyUser.id,
      employeeId: 'EMP001',
      departmentId: csDept.id,
    },
  });
  console.log(`✅ Faculty created: ${facultyUser.email}`);

  // 6. ─── Student ────────────────────────────────────────────────────────────
  const studentUser = await prisma.user.upsert({
    where: { email: 'student@demo.edugrid.app' },
    update: {},
    create: {
      email: 'student@demo.edugrid.app',
      password: hashedPassword,
      name: 'Alice Smith',
      role: Role.STUDENT,
      institutionId: institution.id,
    },
  });

  const studentProfile = await prisma.studentProfile.upsert({
    where: { userId: studentUser.id },
    update: { departmentId: csDept.id },
    create: {
      userId: studentUser.id,
      enrollmentNumber: 'STU001',
      departmentId: csDept.id,
      batch: '2024-2028',
    },
  });
  console.log(`✅ Student created: ${studentUser.email}`);

  // 7. ─── Parent ─────────────────────────────────────────────────────────────
  const parentUser = await prisma.user.upsert({
    where: { email: 'parent@demo.edugrid.app' },
    update: {},
    create: {
      email: 'parent@demo.edugrid.app',
      password: hashedPassword,
      name: 'Bob Smith',
      role: Role.PARENT,
      institutionId: institution.id,
    },
  });

  const parentProfile = await prisma.parentProfile.upsert({
    where: { userId: parentUser.id },
    update: {},
    create: {
      userId: parentUser.id,
      phoneNumber: '1234567890',
      children: {
        connect: { id: studentProfile.id }
      }
    },
  });
  console.log(`✅ Parent created: ${parentUser.email} (Linked to Alice)`);

  // 8. ─── Subject & Class Section ───────────────────────────────────────────
  const subject = await prisma.subject.upsert({
    where: { code: 'CS101' },
    update: { departmentId: csDept.id },
    create: {
      institutionId: institution.id,
      departmentId: csDept.id,
      name: 'Introduction to Computer Science',
      code: 'CS101',
      credits: 4,
    },
  });

  const classSection = await prisma.classSection.upsert({
    where: { id: 'demo-class-1' },
    update: { departmentId: csDept.id },
    create: {
      id: 'demo-class-1',
      institutionId: institution.id,
      departmentId: csDept.id,
      subjectId: subject.id,
      facultyId: facultyProfile.id,
      name: 'CS101 - Section A',
    },
  });
  console.log(`✅ Class created: ${classSection.name}`);

  // 9. ─── Enrollment & Some Attendance ──────────────────────────────────────
  await prisma.enrollment.upsert({
    where: { studentId_classId: { studentId: studentProfile.id, classId: classSection.id } },
    update: {},
    create: {
      studentId: studentProfile.id,
      classId: classSection.id,
    },
  });

  await prisma.attendance.upsert({
    where: {
      studentId_classId_date: {
        studentId: studentProfile.id,
        classId: classSection.id,
        date: new Date(),
      }
    },
    update: {},
    create: {
      studentId: studentProfile.id,
      classId: classSection.id,
      date: new Date(),
      status: AttendanceStatus.PRESENT,
    },
  });
  console.log(`✅ Demo Enrollment & Attendance created`);

  console.log('\n🎉 Comprehensive seeding complete!');
  console.log('─────────────────────────────────────────');
  console.log('Credentials (Password: Admin@123):');
  console.log('  SuperAdmin → superadmin@edugrid.app');
  console.log('  Admin      → admin@demo.edugrid.app');
  console.log('  Faculty    → teacher@demo.edugrid.app');
  console.log('  Student    → student@demo.edugrid.app');
  console.log('  Parent     → parent@demo.edugrid.app');
  console.log('─────────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
