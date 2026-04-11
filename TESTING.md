# 🧪 Edu-Grid LMS Testing Guide (Cloud Edition)

This guide provides a structured approach to verifying Edu-Grid LMS features on your staging environment (**Vercel + Neon**).

## 🚀 Speed Check
The cloud version is optimized for production. Navigation between modules should now be **sub-2 seconds**.
*   **Verify**: Click "Users" then "Departments" then "Subjects". The page content should switch almost instantly.

## 👥 Role-Based Test Credentials
All accounts use the password: **`Admin@123`**

| Role | Email | Key Features to Verify |
| :--- | :--- | :--- |
| **Global Admin** | `superadmin@edugrid.app` | Institution creation, module toggling. |
| **Inst. Admin** | `admin@demo.edugrid.app` | **CSV Import**, User management, Settings. |
| **Faculty** | `teacher@demo.edugrid.app` | Attendance marking, Assignment creation. |
| **Student** | `student@demo.edugrid.app` | Timetable view, Attendance records, Results. |
| **Parent** | `parent@demo.edugrid.app` | Student selector, Progress tracking. |

---

## 🛠️ Data Management (Neon Cloud)

### To view/edit production data:
1.  Log in to your **[Neon.tech](https://neon.tech/)** dashboard.
2.  Select your `edu-grid-stg` project.
3.  Use the **"SQL Editor"** or the built-in **"Tables"** view to inspect your production data live.

### To sync local changes to Cloud:
If you modify your `schema.prisma` locally, run:
```bash
npx prisma db push
```
*(Ensure your `.env` is pointing to the Neon connection string)*

---

## 📂 CSV User Import Testing (Admin)
1.  Log in as `admin@demo.edugrid.app`.
2.  Go to **Users**.
3.  Click **"Import Students (CSV)"**.
4.  Upload a file with this header format: `email, name, departmentCode, rollNumber, batch`.
5.  **Observe**: The UI should show a "Processing" state and then update the table instantly.

---

## 🚦 Recommended E2E Test Flow

1.  **Security Check**: Try accessing `[your-url]/dashboard/admin` directly in an Incognito tab. It should immediately redirect you to `/login` (Middleware protection).
2.  **Attendance Loop**:
    - Faculty: Mark attendance for "Alice Smith".
    - Parent: Login and verification "Alice Smith's" attendance updated.
3.  **Module Toggling**:
    - Global Admin: Disable "Library" for Demo University.
    - Inst. Admin: Verify "Library" is no longer visible.

---

## 🧹 Resetting the Cloud Environment
If you need to wipe and redo the seed data on the server:
```bash
# Danger: This will empty the cloud DB and re-run seed.ts
npx prisma db push --force-reset
npm run db:seed
```
