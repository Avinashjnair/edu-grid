# Edu-Grid LMS — Low-Level Design (LLD) & Master Documentation

> **Target Stack:** HTML5 · Vanilla JavaScript (ES6+) · Tailwind CSS (CDN/CLI) · PHP 8.2+ (PDO) · MySQL 8.0 / SQLite  
> **Target Hosting:** cPanel Shared Hosting (Apache + PHP + MySQL/phpMyAdmin)  
> **Purpose:** Complete Low-Level Design (LLD) specification so any developer or AI assistant can build the entire multi-tenant LMS from scratch without ambiguity.

---

## Table of Contents

1. [Product Overview & Multi-Tenancy](#1-product-overview--multi-tenancy)
2. [User Roles & RBAC Matrix](#2-user-roles--rbac-matrix)
3. [Tech Stack & cPanel Architecture](#3-tech-stack--cpanel-architecture)
4. [Project Folder Structure](#4-project-folder-structure)
5. [Database Design (MySQL / SQLite)](#5-database-design-mysql--sqlite)
   - [5.1 ERD](#51-erd)
   - [5.2 Full SQL Schema (`schema.sql`)](#52-full-sql-schema-schemasql)
6. [Core Workflows & Business Logic](#6-core-workflows--business-logic)
   - [6.1 Authentication & Multi-Tab Session Handling](#61-authentication--multi-tab-session-handling)
   - [6.2 Academic Year Rollover (Institution Admin)](#62-academic-year-rollover-institution-admin)
   - [6.3 Bulk CSV Imports](#63-bulk-csv-imports)
   - [6.4 Exam & Marks Entry](#64-exam--marks-entry)
7. [API Endpoints Specification](#7-api-endpoints-specification)
8. [Security & Data Isolation Rules](#8-security--data-isolation-rules)
9. [UI/UX & Mobile-First Standards](#9-uiux--mobile-first-standards)
10. [cPanel Deployment Guide (Step-by-Step)](#10-cpanel-deployment-guide-step-by-step)
11. [Project Phases](#11-project-phases)

---

## 1. Product Overview & Multi-Tenancy

**Edu-Grid** is a multi-tenant Learning Management System (LMS) built for schools and colleges. A single cPanel deployment serves unlimited institutions, each with isolated data and independently enabled feature modules.

### Multi-Tenancy & Data Isolation Strategy
Edu-Grid uses a **Shared Database, Isolated Tenant (`institution_id`)** model rather than separate databases per school:
- **Why not separate DBs?** Shared cPanel hosting has database count and connection limits. A single indexed MySQL/SQLite database handles hundreds of schools (hundreds of thousands of rows) in milliseconds.
- **Login & Session Scoping:** Every user belongs to an `institution_id` (nullable only for `GLOBAL_ADMIN`). Upon login, `institution_id` and `role` are stored in the server-side PHP `$_SESSION`.
- **Query-Level Isolation:** Every PHP API endpoint and page **must** read `$_SESSION['institution_id']` from the server session (never from `$_POST`, `$_GET`, or JSON body) and include `WHERE institution_id = ?` in every query.
- **Yearly Academic Isolation:** All classes, timetables, exams, attendance, and enrollments are scoped to an `academic_year_id` so historical records remain intact when students are promoted each year.

### Configurable Feature Modules
Stored as boolean flags on `institutions`:
- `is_assignments_enabled` (Faculty posts tasks; students upload PDFs)
- `is_fees_enabled` (Invoice generation & payment tracking)
- `is_library_enabled` (Book inventory & issuing)
- `is_transport_enabled` (Bus routes & tracking)
- `is_hostel_enabled` (Room allocation)
- `is_notices_enabled` (Broadcast announcements)

---

## 2. User Roles & RBAC Matrix

| Role | Scope | Capabilities |
|---|---|---|
| `GLOBAL_ADMIN` | Platform-wide | Create/manage Institutions, toggle institution feature flags, create initial Institution Admins. |
| `ADMIN` | Single Institution | Manage Academic Years & Year Rollover, Departments, Subjects, Classes, Faculty/Student/Parent users, Bulk CSV imports, Exams. |
| `FACULTY` | Assigned Classes | Take daily attendance, enter/update exam marks, post assignments, view own timetable. |
| `STUDENT` | Self | View own timetable, attendance, exam marks/results, and assignments. |
| `PARENT` | Linked Children | View linked child's attendance, exam results, and timetable. |

---

## 3. Tech Stack & cPanel Architecture

| Layer | Technology | Notes |
|---|---|---|
| **Frontend** | HTML5 + Vanilla JS (ES6+ `fetch`) | No build step required; works directly on Apache/cPanel. |
| **CSS Framework** | Tailwind CSS (CDN or compiled CSS) | Mobile-first responsive design. |
| **Backend** | PHP 8.2+ (RESTful JSON API + Server-rendered shells) | Native on all cPanel hosts. |
| **Database** | MySQL 8.0 / MariaDB (Primary) or SQLite (Local Dev) | Accessed via **PHP PDO** with prepared statements. |
| **Auth** | PHP Sessions (`session_start()`, `HttpOnly` cookies) | `password_hash(..., PASSWORD_BCRYPT)` & `password_verify()`. |
| **Routing** | Apache `.htaccess` | Clean URLs (`/dashboard/admin`, `/api/exams/12/marks`). |
| **File Uploads** | Local `uploads/` directory (protected) | Validated MIME types & size limits; served via PHP auth check. |

---

## 4. Project Folder Structure

```text
edu-grid/
├── .htaccess                  # Apache URL rewriting & security rules
├── config/
│   ├── env.php                # DB credentials, app URL, upload limits (gitignored)
│   └── database.php           # PDO singleton connection (MySQL / SQLite)
├── includes/
│   ├── auth.php               # Session start, require_auth(), require_role()
│   ├── response.php           # json_success(), json_error() helpers
│   └── csrf.php               # CSRF token generation & verification
├── database/
│   ├── schema.sql             # Full MySQL/SQLite DDL
│   ├── seed.sql               # PROD seed: Initial GLOBAL_ADMIN account only
│   └── seed_stg.sql           # STG/E2E seed: School A (Enterprise) + School B (Starter) + all test roles
├── api/
│   ├── auth/
│   │   ├── login.php          # POST: verify credentials, set $_SESSION
│   │   ├── logout.php         # POST: destroy $_SESSION
│   │   └── me.php             # GET: return current session user
│   ├── superadmin/
│   │   └── institutions.php   # GET/POST/PATCH institutions & feature flags
│   ├── admin/
│   │   ├── academic-years.php # GET/POST/PATCH academic years + rollover
│   │   ├── users.php          # GET/POST/DELETE users
│   │   ├── departments.php    # GET/POST departments
│   │   ├── subjects.php       # GET/POST subjects
│   │   ├── classes.php        # GET/POST class sections
│   │   ├── exams.php          # GET/POST exams
│   │   └── import-csv.php     # POST bulk CSV import (students/parents/timetable)
│   ├── faculty/
│   │   ├── classes.php        # GET assigned classes
│   │   ├── attendance.php     # GET/POST attendance
│   │   └── marks.php          # GET/POST bulk marks (with 0..max_marks validation)
│   ├── student/
│   │   └── overview.php       # GET timetable, attendance, results
│   └── parent/
│       └── children.php       # GET linked children's data
├── public/                    # Frontend HTML/CSS/JS pages
│   ├── index.html             # Redirects to /login or /dashboard/{role}
│   ├── login.html             # Login page
│   ├── assets/
│   │   ├── css/app.css        # Custom styles + Tailwind
│   │   └── js/
│   │       ├── api.js         # Fetch wrapper (handles 401 -> redirect /login)
│   │       └── layout.js      # Shared MobileNavbar + Sidebar toggle logic
│   └── dashboard/
│       ├── admin.html
│       ├── faculty.html
│       ├── student.html
│       ├── parent.html
│       └── superadmin.html
└── uploads/                   # Protected folder for assignments & logos
```

---

## 5. Database Design (MySQL / SQLite)

### 5.1 ERD

```mermaid
erDiagram
    institutions ||--o{ academic_years : has
    institutions ||--o{ users : has
    institutions ||--o{ departments : has
    institutions ||--o{ subjects : has
    institutions ||--o{ class_sections : has

    academic_years ||--o{ class_sections : scopes

    users ||--o| student_profiles : is
    users ||--o| faculty_profiles : is
    users ||--o| parent_profiles : is

    parent_profiles ||--o{ student_profiles : parents
    departments ||--o{ student_profiles : contains
    departments ||--o{ faculty_profiles : contains
    departments ||--o{ subjects : offers
    departments ||--o{ class_sections : owns

    subjects ||--o{ class_sections : taught_in
    faculty_profiles ||--o{ class_sections : teaches

    class_sections ||--o{ enrollments : has
    student_profiles ||--o{ enrollments : enrolled_in

    class_sections ||--o{ attendance : tracks
    student_profiles ||--o{ attendance : has

    class_sections ||--o{ exams : conducts
    exams ||--o{ marks : has
    student_profiles ||--o{ marks : scores

    class_sections ||--o{ schedules : has
    class_sections ||--o{ assignments : has
```

### 5.2 Full SQL Schema (`schema.sql`)

> Compatible with **MySQL 8.0+** (use `AUTOINCREMENT` instead of `AUTO_INCREMENT` and `TEXT` instead of `ENUM` if targeting SQLite).

```sql
CREATE TABLE institutions (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    subdomain VARCHAR(100) NOT NULL UNIQUE,
    logo_url VARCHAR(500) NULL,
    plan_tier ENUM('STARTER', 'GROWTH', 'ENTERPRISE') DEFAULT 'STARTER',
    is_assignments_enabled BOOLEAN DEFAULT FALSE,
    is_fees_enabled BOOLEAN DEFAULT FALSE,
    is_library_enabled BOOLEAN DEFAULT FALSE,
    is_transport_enabled BOOLEAN DEFAULT FALSE,
    is_hostel_enabled BOOLEAN DEFAULT FALSE,
    is_notices_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE academic_years (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    name VARCHAR(50) NOT NULL, -- e.g. '2026-2027'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_inst_year (institution_id, name),
    INDEX idx_ay_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
);

CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NULL, -- NULL only for GLOBAL_ADMIN
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role ENUM('GLOBAL_ADMIN', 'ADMIN', 'FACULTY', 'LIBRARIAN', 'ACCOUNTANT', 'TRANSPORT_ADMIN', 'HOSTEL_WARDEN', 'STUDENT', 'PARENT') NOT NULL,
    avatar_url VARCHAR(500) NULL,
    must_change_password BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_users_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
);

CREATE TABLE departments (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    UNIQUE KEY uq_dept_code (institution_id, code),
    INDEX idx_dept_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
);

CREATE TABLE parent_profiles (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    phone_number VARCHAR(30) NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE faculty_profiles (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    department_id VARCHAR(36) NOT NULL,
    employee_id VARCHAR(100) NOT NULL UNIQUE,
    date_of_birth DATE NULL,
    phone_number VARCHAR(30) NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE student_profiles (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    parent_id VARCHAR(36) NULL,
    department_id VARCHAR(36) NOT NULL,
    enrollment_number VARCHAR(100) NOT NULL UNIQUE,
    batch VARCHAR(50) NULL,
    date_of_birth DATE NULL,
    gender ENUM('MALE', 'FEMALE', 'OTHER') NULL,
    blood_group VARCHAR(10) NULL,
    address TEXT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES parent_profiles(id) ON DELETE SET NULL,
    FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE subjects (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    department_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    credits INT DEFAULT 3,
    UNIQUE KEY uq_subj_code (institution_id, code),
    INDEX idx_subj_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE class_sections (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    academic_year_id VARCHAR(36) NOT NULL,
    department_id VARCHAR(36) NOT NULL,
    subject_id VARCHAR(36) NOT NULL,
    faculty_id VARCHAR(36) NULL,
    name VARCHAR(100) NOT NULL, -- e.g. 'Grade 10 - A'
    INDEX idx_cs_inst_year (institution_id, academic_year_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id),
    FOREIGN KEY (subject_id) REFERENCES subjects(id),
    FOREIGN KEY (faculty_id) REFERENCES faculty_profiles(id) ON DELETE SET NULL
);

CREATE TABLE enrollments (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL,
    class_id VARCHAR(36) NOT NULL,
    enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_enrollment (student_id, class_id),
    FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES class_sections(id) ON DELETE CASCADE
);

CREATE TABLE attendance (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL,
    class_id VARCHAR(36) NOT NULL,
    date DATE NOT NULL,
    status ENUM('PRESENT', 'ABSENT', 'LATE', 'EXCUSED') NOT NULL,
    UNIQUE KEY uq_attendance (student_id, class_id, date),
    FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES class_sections(id) ON DELETE CASCADE
);

CREATE TABLE exams (
    id VARCHAR(36) PRIMARY KEY,
    class_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    exam_date DATE NOT NULL,
    max_marks INT NOT NULL,
    FOREIGN KEY (class_id) REFERENCES class_sections(id) ON DELETE CASCADE
);

CREATE TABLE marks (
    id VARCHAR(36) PRIMARY KEY,
    exam_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    marks_obtained DECIMAL(6,2) NOT NULL,
    UNIQUE KEY uq_mark (exam_id, student_id),
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
);

CREATE TABLE schedules (
    id VARCHAR(36) PRIMARY KEY,
    class_id VARCHAR(36) NOT NULL,
    day_of_week ENUM('MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY') NOT NULL,
    start_time VARCHAR(10) NOT NULL,
    end_time VARCHAR(10) NOT NULL,
    room VARCHAR(50) NULL,
    FOREIGN KEY (class_id) REFERENCES class_sections(id) ON DELETE CASCADE
);

CREATE TABLE assignments (
    id VARCHAR(36) PRIMARY KEY,
    class_id VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    due_date DATETIME NOT NULL,
    file_url VARCHAR(500) NULL,
    FOREIGN KEY (class_id) REFERENCES class_sections(id) ON DELETE CASCADE
);

CREATE TABLE api_tokens (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE, -- SHA-256 hash of Bearer token
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_token_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE notices (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    created_by VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    target_role ENUM('ALL', 'FACULTY', 'STUDENT', 'PARENT') DEFAULT 'ALL',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notices_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);

-- ── Add-On Modules (Feature-Flagged per Institution) ──

CREATE TABLE fee_invoices (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL, -- e.g. 'Term 1 Tuition Fee'
    amount DECIMAL(10,2) NOT NULL,
    due_date DATE NOT NULL,
    status ENUM('PENDING', 'PAID', 'OVERDUE') DEFAULT 'PENDING',
    paid_at DATETIME NULL,
    INDEX idx_fee_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
);

CREATE TABLE books (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    author VARCHAR(255) NOT NULL,
    isbn VARCHAR(50) NULL,
    total_copies INT DEFAULT 1,
    available_copies INT DEFAULT 1,
    INDEX idx_books_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
);

CREATE TABLE book_issues (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    book_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    issued_by VARCHAR(36) NOT NULL,
    issued_at DATE NOT NULL,
    due_date DATE NOT NULL,
    returned_at DATE NULL,
    INDEX idx_issue_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    FOREIGN KEY (issued_by) REFERENCES users(id)
);

CREATE TABLE transport_routes (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    bus_number VARCHAR(50) NOT NULL,
    route_name VARCHAR(255) NOT NULL,
    driver_name VARCHAR(255) NOT NULL,
    driver_phone VARCHAR(30) NOT NULL,
    INDEX idx_trans_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
);

CREATE TABLE transport_allocations (
    id VARCHAR(36) PRIMARY KEY,
    route_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL UNIQUE,
    stop_name VARCHAR(255) NOT NULL,
    pickup_time VARCHAR(20) NOT NULL,
    FOREIGN KEY (route_id) REFERENCES transport_routes(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
);

CREATE TABLE hostel_rooms (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    building_name VARCHAR(100) NOT NULL,
    room_number VARCHAR(50) NOT NULL,
    capacity INT DEFAULT 2,
    warden_name VARCHAR(255) NULL,
    warden_phone VARCHAR(30) NULL,
    INDEX idx_hostel_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
);

CREATE TABLE hostel_allocations (
    id VARCHAR(36) PRIMARY KEY,
    room_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL UNIQUE,
    FOREIGN KEY (room_id) REFERENCES hostel_rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE
);

CREATE TABLE hostel_mess_menu (
    id VARCHAR(36) PRIMARY KEY,
    institution_id VARCHAR(36) NOT NULL,
    day_of_week ENUM('MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY') NOT NULL,
    meal_type ENUM('BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER') NOT NULL,
    timings VARCHAR(50) NOT NULL, -- e.g. '07:30 AM - 09:00 AM'
    menu_items TEXT NOT NULL,
    INDEX idx_mess_inst (institution_id),
    FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
);
```

---

## 6. Core Workflows & Business Logic

### 6.1 Authentication & Multi-Tab Session Handling (Web + Mobile)
- **Dual-Auth (`includes/auth.php`):**
  - **Web Browser:** Uses PHP Sessions (`session_start()`, `HttpOnly` cookie, `session_regenerate_id(true)` on login).
  - **Mobile Apps (Android / iOS):** Supports `Authorization: Bearer <token>` header. On `POST /api/auth/login.php` with `client=mobile`, the server issues a signed JWT (or random token stored in an `api_tokens` table) instead of relying on cookies.
- **Multi-Tab Logout Safety:** Every frontend `fetch()` call in `assets/js/api.js` checks for `401 Unauthorized`. If Tab 1 logs out and Tab 2 refreshes or makes an API call, the server returns `401` (and the web client redirects to `/login.html`) cleanly—never throwing an unhandled error page.

### 6.2 Academic Year Rollover (Institution Admin)
Managed by **Institution Admin (`ADMIN`)** (not Global SuperAdmin, since each school has its own academic calendar):
1. **Create & Activate New Year:** `POST /api/admin/academic-years.php` sets `is_active = TRUE` on the new year and `FALSE` on the previous year (inside a SQL transaction).
2. **Clone Class Structure:** Optionally copies `class_sections` (without attendance/marks) from the previous year into the new `academic_year_id`.
3. **Bulk Promote Students:** Admin selects students from an old `class_id` and creates `enrollments` in the target new-year `class_id`.
4. **Historical Data:** Previous years remain read-only so students and parents can still view past report cards and attendance.

### 6.3 Bulk CSV Imports
- **Student + Parent Linking:** Admin uploads a CSV (`student_name, email, enrollment_number, parent_email, parent_name, phone`). Backend runs inside a PDO transaction, creating `users`, `parent_profiles`, and `student_profiles` with default hashed passwords.
- **Timetable Import:** CSV (`class_id, day_of_week, start_time, end_time, room`) bulk-inserted into `schedules`.

### 6.4 Exam & Marks Entry
- Exams are created by `ADMIN` for a `class_id`.
- `FACULTY` opens `/api/faculty/marks.php?exam_id=...` to view enrolled students and submit marks.
- **Validation:** Backend verifies `exam.class.faculty_id === current_faculty_id` AND `0 <= marks_obtained <= exam.max_marks`.

### 6.5 Interactive & Engagement Features
- **Birthday Spotlight & Happy Birthday Card:**
  - Dashboard queries `student_profiles` and `faculty_profiles` where `MONTH(date_of_birth) = MONTH(CURDATE()) AND DAY(date_of_birth) = DAY(CURDATE())` (scoped to `institution_id`).
  - Shows a **"Today's Birthdays"** widget on Admin/Faculty/Student dashboards, and displays a celebratory **"Happy Birthday!"** banner/card to the logged-in student or teacher on their birthday.
- **Low-Attendance Alert:** Automatically highlights students below 75% attendance on Student, Parent, and Faculty dashboards.
- **Upcoming Exam Countdown:** Shows days remaining until the next scheduled exam on Student/Parent dashboards.
- **Notice Board (`is_notices_enabled`):** School-wide or class-specific announcements pinned on all role dashboards.

---

## 7. API Endpoints Specification (API-First for Web & Mobile)

All `/api/*` endpoints are **100% decoupled** from the UI, return JSON (`Content-Type: application/json`), and can be consumed identically by the web frontend, Android app, or iOS app.

### Standardized JSON Response Envelope
Every endpoint **must** use `includes/response.php` to return a consistent structure:

**Success (`200` / `201`):**
```json
{
  "success": true,
  "message": "Marks saved successfully",
  "data": { }
}
```

**Error (`400` / `401` / `403` / `404` / `500`):**
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required"
  }
}
```

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/login.php` | Public | Authenticate user & start PHP session |
| `POST` | `/api/auth/logout.php` | Any | Destroy PHP session |
| `GET` | `/api/auth/me.php` | Any | Get current user, role, & institution name |
| `GET/POST/PATCH` | `/api/superadmin/institutions.php` | `GLOBAL_ADMIN` | Manage institutions & feature flags |
| `GET/POST/PATCH` | `/api/admin/academic-years.php` | `ADMIN` | Manage academic years & year rollover |
| `GET/POST/DELETE` | `/api/admin/users.php` | `ADMIN` | Manage school users |
| `GET/POST` | `/api/admin/classes.php` | `ADMIN` | Manage class sections (scoped to active year) |
| `GET/POST` | `/api/admin/exams.php` | `ADMIN` | Create & list exams |
| `POST` | `/api/admin/import-csv.php` | `ADMIN` | Bulk CSV import |
| `GET/POST` | `/api/faculty/attendance.php` | `FACULTY` | Mark/view daily attendance |
| `GET/POST` | `/api/faculty/marks.php` | `FACULTY` | Enter/update student marks |
| `GET` | `/api/student/overview.php` | `STUDENT` | View own attendance, marks, timetable |
| `GET` | `/api/parent/children.php` | `PARENT` | View linked children's records |

---

## 8. Security, Password Management & Data Protection

### 8.1 SQL & Tenant Isolation
1. **Prepared Statements Only:** Use PDO `?` or `:named` placeholders everywhere—never concatenate variables into SQL.
2. **Server-Side Tenant Enforcement:** Always use `$_SESSION['institution_id']` (or the authenticated token's `institution_id`). Never accept `institution_id` from client input.
3. **Ownership Checks:** `FACULTY` can only modify attendance/marks for `class_sections` where `faculty_id` matches their own `faculty_profiles.id`.
4. **Module & Specialist Role Guard (`require_module_access($module)`):** Every add-on module API checks that the institution's feature flag (`is_<module>_enabled`) is `TRUE` **and** that `$_SESSION['role']` is either `ADMIN` (full school access) or the module's specialist role (`LIBRARIAN`, `ACCOUNTANT`, `TRANSPORT_ADMIN`, `HOSTEL_WARDEN`). Returns `403 Forbidden` otherwise.

### 8.2 Password Management
1. **Hashing:** Always hash passwords with `password_hash($password, PASSWORD_BCRYPT)` (or `PASSWORD_ARGON2ID`) and verify with `password_verify()`.
2. **Never Expose Hashes:** Never use `SELECT *` on `users` in API responses—explicitly select safe columns (`id, name, email, role, institution_id`).
3. **CSV / Admin-Created Accounts:** Set a `must_change_password` flag (`BOOLEAN DEFAULT TRUE`) on bulk-imported users so they are prompted to set a personal password on first login.
4. **Brute-Force Protection:** Rate-limit `/api/auth/login.php` (e.g., max 5 failed attempts per IP/email per 15 minutes).

### 8.3 Personal Data (PII) & Transport Security
1. **HTTPS Everywhere:** Enforce SSL/TLS via cPanel AutoSSL / Let's Encrypt so credentials, tokens, and student data are encrypted in transit.
2. **Least-Privilege Data Exposure:** Students and Parents can only query their own (or linked child's) records—never expose other students' emails, phone numbers, or grades.
3. **Protected File Uploads:** Block direct public access to `uploads/` via `.htaccess` (`Deny from all`) and serve files through a PHP endpoint that verifies session + `institution_id`.
4. **Session & Token Hygiene:** Use `HttpOnly`, `Secure`, `SameSite=Lax` cookies for web sessions; store mobile `api_tokens` as SHA-256 hashes with an expiry date.
5. **Output Escaping:** Use `textContent` instead of `innerHTML` in Vanilla JS to prevent XSS.

---

## 9. UI/UX & Mobile-First Standards

- **Mobile-First & Fast Load Performance:**
  - **Mobile-Primary Design:** Most users (students, parents, faculty) access the app from mobile phones. All tables must scroll cleanly or stack into mobile cards, and all buttons/inputs must be touch-friendly (`min-height: 44px`).
  - **Ultra-Fast Load Time:** Keep pages lightweight (zero heavy JS frameworks), enable **GZIP compression & browser caching** in `.htaccess`, minify/defer scripts, and paginate large API lists (`?page=1&limit=25`).
- **Mobile-First Navigation (`< 1024px`):**
  - Top `MobileNavbar` displaying the **Institution Name** (from `/api/auth/me.php`) and a hamburger button (`type="button"`).
  - Slide-in `Sidebar` overlay with a backdrop that closes on click or route change.
- **Desktop & Monitor Experience (`>= 1024px`):** Fixed left sidebar, multi-column dashboard grids, crisp data tables, and spacious layouts tailored for laptops and large monitors.
- **Modern, Interactive & Polished UI (Not Basic):** Clean `Inter` typography, subtle glassmorphism/elevated cards, smooth CSS transitions, skeleton loaders, toast notifications, and interactive modals. May adapt lightweight Tailwind UI patterns (e.g., from `21st.dev`) into pure HTML/Tailwind/Vanilla JS—without adding heavy JS/React runtime bloat.
- **Custom Error Pages & Safe Error Handling:**
  - `.htaccess` maps `ErrorDocument 403 /public/errors/403.html`, `404 /public/errors/404.html`, and `500 /public/errors/500.html` with clean UI and a "Back to Dashboard" button.
  - `display_errors = Off` in production PHP: never expose SQL errors or stack traces to users; log them server-side and return clean JSON errors on `/api/*`.

---

## 10. cPanel Deployment Guide (Step-by-Step)

1. **Create MySQL Database in cPanel:**
   - Open **cPanel → MySQL® Databases**.
   - Create a database (e.g., `username_edugrid`) and a database user, then assign **All Privileges**.
2. **Import Schema:**
   - Open **cPanel → phpMyAdmin**, select your database, and import `database/schema.sql` and `database/seed.sql`.
3. **Upload Project Files:**
   - Zip the project (excluding `.git`) and upload to `public_html/` (or a subdomain folder) via **cPanel → File Manager**, then extract.
4. **Configure Environment:**
   - Create `config/env.php` with your cPanel MySQL host (`localhost`), database name, username, and password.
5. **Verify `.htaccess` & PHP Version:**
   - In **cPanel → MultiPHP Manager**, select **PHP 8.2+**.
   - Ensure `.htaccess` routes `/api/*` to PHP files and protects `config/` and `includes/` from direct browser access.

---

## 11. Build Scope (Single-Phase Delivery)

The entire Edu-Grid LMS (Core LMS + Academic Year Rollover + Bulk CSV + Add-On Modules: Fees, Library, Transport, Hostel, Notices) is built in a **single unified phase**:
1. **Database & Auth:** `schema.sql`, PDO connection, Dual Auth (`$_SESSION` + Bearer `api_tokens`), `.htaccess`, and custom error pages.
2. **All Role Dashboards & APIs:** `GLOBAL_ADMIN`, `ADMIN`, `FACULTY`, `LIBRARIAN`, `ACCOUNTANT`, `TRANSPORT_ADMIN`, `HOSTEL_WARDEN`, `STUDENT`, and `PARENT` — all guarded by `institution_id` and `require_module_access()`.
3. **Automated E2E & API Test Suite (Required):** After building the application, read **`docs/E2E_TESTING.md`** and generate the complete Playwright test suite in `tests/` covering **every role and flow** (`GLOBAL_ADMIN`, `ADMIN`, `FACULTY`, `LIBRARIAN`, `ACCOUNTANT`, `TRANSPORT_ADMIN`, `HOSTEL_WARDEN`, `STUDENT`, `PARENT`), multi-tenancy isolation, feature-tier gating, and mobile navigation.

---

## 12. Phase 2 Roadmap (Future — DO NOT IMPLEMENT YET)

> **NOTE FOR AI / DEVELOPERS:** Do **NOT** implement Phase 2 features or tables during the initial v1 build.

1. **Leave Requests:** Student/Parent submits a leave note → Faculty/Admin approves and auto-marks `EXCUSED` in attendance. *(Requires 1 new table: `leave_requests`)*
2. **Printable PDF Report Cards & Fee Receipts:** Clean print-to-PDF views. *(No new tables needed—uses existing `marks` and `fee_invoices`)*
3. **WhatsApp / Email Alerts:** Automated notifications for low attendance, fee due dates, and birthdays. *(Requires 1 small table: `notification_logs`)*
