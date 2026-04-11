# 🧪 Edu-Grid LMS Testing Guide

This guide describes how to verify the application features across different user roles and how to manage the database locally.

## 👥 Role-Based Test Credentials

All accounts use the password: **`Admin@123`**

| Role | Email | Purpose |
| :--- | :--- | :--- |
| **Global Admin** | `superadmin@edugrid.app` | Manage institutions (tenants) and global site metrics. |
| **Institution Admin** | `admin@demo.edugrid.app` | Manage faculty, students, and settings for "Demo University". |
| **Faculty (Teacher)** | `teacher@demo.edugrid.app` | View assigned classes and manage student attendance/marks. |
| **Student** | `student@demo.edugrid.app` | View own attendance, assignments, and academic progress. |
| **Parent** | `parent@demo.edugrid.app` | Track the academic status of their child (Alice Smith). |

---

## 🛠️ Database Management

Since you are running PostgreSQL locally, you can use **Prisma Studio** for a visual view of all your data.

### To open Prisma Studio:
Run this command in your terminal:
```bash
npx prisma studio
```
This will open a browser tab at **`http://localhost:5555`** where you can add, edit, or delete data directly.

---

## 🚦 Recommended E2E Test Flow

To experience the platform's multi-role flow, follow these steps:

1. **Faculty View**:
   - Log in as `teacher@demo.edugrid.app`.
   - You should see "CS101 - Section A" in your classes.
   - Click "Take Attendance" to see the student Alice Smith.

2. **Student View**:
   - Log in as `student@demo.edugrid.app`.
   - Your dashboard should show your attendance percentage and enrolled classes.

3. **Parent View**:
   - Log in as `parent@demo.edugrid.app`.
   - You should see a card for "Alice Smith" with quick links to her attendance.

4. **Global View**:
   - Log in as `superadmin@edugrid.app`.
   - Go to "Institutions" to see the list of registered universities and their enabled features.

---

## 🧹 Maintenance
If you ever want to reset the database and re-seed all test users:
```bash
npx prisma migrate reset --force
```
*(Warning: This deletes all data and re-runs the seed script)*
