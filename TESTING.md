# 🧪 Edu-Grid LMS Testing Guide (Enhanced Edition)

This guide provides a structured approach to verifying Edu-Grid LMS features on your staging environment (**Vercel + Neon**).

## 🚀 Key Roles & Features
| Role | Email | Unique Features to Verify |
| :--- | :--- | :--- |
| **Global Admin** | `superadmin@edugrid.app` | Platform-level institution management. |
| **Inst. Admin** | `admin@demo.edugrid.app` | **Bulk Uploads (Parent/Exam)**, Exam Scheduling. |
| **Faculty** | `teacher@demo.edugrid.app` | **Bulk Marking**, Attendance records. |
| **Student** | `student@demo.edugrid.app` | View Timetables, Online Attendance tracking. |
| **Parent** | `parent@demo.edugrid.app` | **Multi-child progress tracking**. |

---

## 📂 CSV Bulk Import Specifications

### 1. Parents (Admin > Users)
*   **Header**: `email, name, studentEnrollmentNumber`
*   **Note**: If a parent has multiple children, add multiple rows with the same `email` and `name` but different `studentEnrollmentNumber`.

### 2. Exams (Admin > Exams)
*   **Header**: `className, name, date, maxMarks`
*   **Example**: `CS101 - Section A, Midterm 1, 2026-05-15, 100`
*   **Note**: `className` must match the class name exactly as it appears in the system.

---

## 🚦 Recommended Feature Testing Cycle

### 1. The Parent & Multi-Child Flow
1.  Log in as **Inst. Admin**.
2.  Upload a Parent CSV linking the same parent email to two different students.
3.  Log in as that **Parent**.
4.  Verify you can see a student selector at the top and switch between your children's reports.

### 2. The Exam & Marking Lifecycle
1.  **Admin**: Go to **Exams** and bulk upload an exam timetable for a specific class.
2.  **Faculty**: Log in and go to **Exams & Marks**. Locate the class and click **"Enter Marks"**.
3.  **Faculty**: Enter marks for all students in the class grid and click **"Save All Marks"**.
4.  **Student**: Log in and go to **Results**. Verify the **Exam Timetable** shows the upcoming exams and the **Transcript** shows the recently graded ones.

---

## 🧹 Resetting the Cloud Environment
If you need to wipe and redo the seed data on the server:
```bash
# Danger: This will empty the cloud DB and re-run seed.ts
npx prisma db push --force-reset
npm run db:seed
```
