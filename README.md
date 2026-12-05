# Edu-Grid LMS

**Edu-Grid** is a modern, multi-tenant **Learning Management System (LMS)** and **Campus Management Platform** built for schools, coaching centers, and colleges.

A single deployment of Edu-Grid can power **hundreds of independent schools and colleges**, each with completely isolated data, their own academic calendar, customizable feature modules, and an API-first backend ready for **Web, Android, and iOS**.

---

## Why Edu-Grid?

- **Built for Real Schools:** Handles everything from daily attendance and exam marks to bus routes, hostel mess menus, library book countdowns, and parent-only fee tracking.
- **Multi-Tenant, Zero Data Mixing:** Every school's data is strictly isolated at the server level—students, teachers, and birthdays from one school are never visible to another.
- **Flexible Staff Roles:** Small schools can run everything through a single **Institution Admin**, while larger campuses can assign dedicated **Librarians, Accountants, Transport Admins, and Hostel Wardens**.
- **Affordable & Easy to Host:** Designed to run on standard **cPanel** hosting (PHP + MySQL) with no expensive cloud servers required.
- **Mobile-Ready (API-First):** Every feature is powered by clean JSON APIs, making it effortless to launch Android and iOS apps.

---

## Pricing & Feature Tiers

Edu-Grid uses **per-student, per-year pricing** with **no artificial student caps**—schools only pay for the students they actively enroll.

| Feature | **Starter** (₹200 / student / yr) | **Growth** (₹300 / student / yr) | **Enterprise** (₹450 / student / yr) |
|---|:---:|:---:|:---:|
| **Admin, Faculty, Student & Parent Portals** | ✅ | ✅ | ✅ |
| **Departments, Subjects, Classes & Timetables** | ✅ | ✅ | ✅ |
| **Daily Attendance & Exam Marks Entry** | ✅ | ✅ | ✅ |
| **Notice Board & Birthday Spotlight** | ✅ | ✅ | ✅ |
| **Assignments & File Uploads** | — | ✅ | ✅ |
| **Bulk CSV Imports (Students, Parents, Timetables)** | — | ✅ | ✅ |
| **Academic Year Rollover Wizard (Bulk Promotion)** | — | ✅ | ✅ |
| **Low-Attendance Alerts & Exam Countdowns** | — | ✅ | ✅ |
| **Fees & Invoices (Parent & Admin Only)** | — | — | ✅ |
| **Library Management + Book Due Countdown** | — | — | ✅ |
| **Transport (Bus Number, Route & Pickup Timing)** | — | — | ✅ |
| **Hostel (Room Allocation & Daily Mess Menu)** | — | — | ✅ |
| **Specialist Staff Logins (Librarian, Warden, etc.)** | — | — | ✅ |
| **Mobile App API Access (Android / iOS)** | — | — | ✅ |

> **Billing Notes:**
> - **Minimum Annual Billing:** ₹15,000 / year (covers up to 75 students on Starter) to ensure dedicated support and hosting.
> - **One-Time Onboarding Fee:** ₹5,000–₹10,000 for initial CSV data migration, custom subdomain, and branding setup *(waived on Enterprise annual plans)*.

---

## How Edu-Grid Works

### 1. Platform Onboarding (`Global SuperAdmin`)
- Creates a new school/college (`Institution`), assigns its `plan_tier`, and toggles enabled feature modules.
- Creates the school's primary **Institution Admin** account.

### 2. Academic Setup (`Institution Admin`)
- Sets the active **Academic Year** (e.g., `2026-2027`).
- Adds Departments, Subjects, Classes, Faculty, Students, and Parents (individually or via **Bulk CSV Import**).
- Assigns optional specialist staff (`LIBRARIAN`, `ACCOUNTANT`, `TRANSPORT_ADMIN`, `HOSTEL_WARDEN`) if needed.

### 3. Daily Campus Operations
- **Faculty:** Marks daily attendance, posts assignments, and enters exam marks (validated against max marks).
- **Students:** View their timetable, attendance percentage, exam results, assignments, borrowed library books (with a **due-date countdown**), bus route, and hostel mess menu. *(Fees are hidden from students by default.)*
- **Parents:** Track their child's attendance, marks, timetable, library due dates, transport details, and **Fees/Invoices**.
- **Interactive Engagement:**
  - **Birthday Spotlight:** Shows today's student/teacher birthdays (isolated per school) and greets them with a **"Happy Birthday!"** card on login.
  - **Smart Alerts:** Highlights low attendance (< 75%), upcoming exam countdowns, and overdue library books.

### 4. End-of-Year Rollover
- When a new academic year begins, the **Institution Admin** activates the new year, clones the class structure in one click, and bulk-promotes students to the next grade—while keeping all past report cards and attendance records safely archived.

---

## Security & Privacy

- **Server-Side Isolation:** `institution_id` is stored in the server-side PHP session (or verified Bearer token) and enforced on every database query.
- **Password & PII Protection:** Passwords are encrypted with `bcrypt`; CSV-imported users are prompted to change their password on first login; HTTPS is enforced across all endpoints.
- **No Exposed Errors:** Custom `403`, `404`, and `500` pages for web users, and clean JSON error responses for API/mobile clients.

---

## Technical Documentation

For developers and AI assistants implementing the system, see the complete Low-Level Design in **[docs/LLD.md](docs/LLD.md)** (includes folder structure, MySQL `schema.sql`, API specifications, and cPanel deployment steps).
