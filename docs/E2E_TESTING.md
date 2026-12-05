# Edu-Grid LMS — End-to-End (E2E) & Automated Testing Guide

> **Purpose:** Complete E2E test plan, data integrity checks, security verification, and Playwright automation setup for **STG** and **PROD** (`PHP + MySQL + HTML/JS`).

---

## 1. Test Environment & Seed Data

Run automated E2E tests against **STG** (`stg.edugrid.veltrixlabs.in` or `http://localhost:8000`) using a dedicated test database seeded with `database/seed_stg.sql`—never run destructive tests on PROD.

### Required Test Accounts (2 Separate Institutions)
| Institution | Role | Email | Purpose |
|---|---|---|---|
| Platform | `GLOBAL_ADMIN` | `super@edugrid.test` | Create schools, toggle feature flags |
| **School A** (Enterprise) | `ADMIN` | `admin.a@edugrid.test` | Full access to School A |
| **School A** | `FACULTY` | `faculty.a@edugrid.test` | Attendance, marks, assignments |
| **School A** | `LIBRARIAN` | `lib.a@edugrid.test` | Issue/return books |
| **School A** | `STUDENT` | `student.a@edugrid.test` | Student portal (Birthday = Today) |
| **School A** | `PARENT` | `parent.a@edugrid.test` | Parent portal (linked to Student A) |
| **School B** (Starter) | `ADMIN` | `admin.b@edugrid.test` | Tenant isolation & tier-gating checks |
| **School B** | `STUDENT` | `student.b@edugrid.test` | Verify School A data never leaks here |

---

## 2. Core E2E Test Flows & Data Checks

### 2.1 Authentication & Multi-Tab Session Sync
- **Valid Login:** Login as `admin.a@edugrid.test` → redirects to `/dashboard/admin.html`; `GET /api/auth/me.php` returns `200` with `institution_id` = School A.
- **Invalid Login:** Wrong password → returns `401` JSON (`success: false`), shows inline error, no stack trace.
- **Brute-Force Rate Limit:** 6th failed login within 15 mins → returns `429 Too Many Requests`.
- **Multi-Tab Logout:** Open Tab 1 & Tab 2 logged in → Logout in Tab 1 → Refresh Tab 2 → Tab 2 cleanly redirects to `/login.html` (no 500/error page).
- **Mobile Bearer Token:** `POST /api/auth/login.php` with `client=mobile` → returns `token` → `GET /api/student/overview.php` with `Authorization: Bearer <token>` returns `200`; without token returns `401`.

### 2.2 Multi-Tenancy & Data Isolation (CRITICAL)
- **Cross-School API Tampering:** Logged in as `admin.b@edugrid.test` (School B), send `institution_id=<School A ID>` in `POST /api/admin/users.php` or `GET /api/admin/users.php` → Server **ignores** client `institution_id` and only reads/writes School B.
- **Birthday Isolation:** Student A has `date_of_birth = TODAY`. Logged in as Student B (School B) → **"Today's Birthdays"** widget must **not** show Student A.
- **Notice Isolation:** Notice created by School A → must **not** appear for School B users.

### 2.3 Feature Tier & Role Gating
- **Disabled Module (`403`):** School B is on **Starter** (`is_fees_enabled = false`, `is_library_enabled = false`).
  - `GET /api/admin/fees.php` as `admin.b@edugrid.test` → returns `403 Forbidden`.
  - Sidebar hides locked modules.
- **Specialist vs. Main Admin:**
  - `admin.a@edugrid.test` (`ADMIN`) can access Library, Fees, Transport, and Hostel.
  - `lib.a@edugrid.test` (`LIBRARIAN`) can access Library APIs (`200`), but gets `403 Forbidden` on Fees/Transport/Hostel.
- **Parent-Only Fees:**
  - `parent.a@edugrid.test` (`PARENT`) sees `fee_invoices` for Student A.
  - `student.a@edugrid.test` (`STUDENT`) gets `403 Forbidden` on `/api/parent/fees.php` and sees no Fees tab.

### 2.4 Academic Year Rollover & Bulk CSV
- **Bulk CSV Import:** Upload valid student+parent CSV → creates `users` (`must_change_password = true`), `student_profiles`, and `parent_profiles` linked together.
- **Year Rollover:** Create `2027-2028` and activate → `2026-2027` becomes `is_active = false`; clone classes → bulk promote Student A → Student A appears in new class while old `2026-2027` marks remain intact.

### 2.5 Faculty, Student & Add-On Flows
- **Attendance:** Faculty marks Student A `ABSENT` → Student A & Parent A dashboards immediately reflect updated attendance %.
- **Marks Validation:** Exam `max_marks = 100`. Submitting `105` or `-5` → API returns `400 Bad Request`; submitting `88` → saves and displays `88%` for Student A & Parent A.
- **Library Countdown:** Librarian issues Book X (`due_date = Today + 3 days`) → Student A dashboard shows Book X with **"3 days left"**; returning the book increments `available_copies`.
- **Transport & Hostel:** Student A sees allotted Bus Number, Route, Pickup Time, Room Number, and Today's Mess Menu.

### 2.6 Mobile Responsiveness & Error Pages
- **Mobile (`375px`):** `MobileNavbar` shows Institution Name; clicking hamburger opens slide-in `Sidebar`; clicking backdrop closes it.
- **Error Pages:** Visiting `/non-existent-page` renders custom `404.html`; `uploads/test.pdf` direct URL returns `403` (blocked by `.htaccess`).

---

## 3. Automated Testing Setup (Playwright)

Use **Playwright** (`@playwright/test`) to automate both **Browser UI** and **REST API** tests in one suite.

### Recommended Test Structure
```text
tests/
├── playwright.config.js
├── fixtures/
│   └── sample-students.csv
├── api/
│   ├── auth.spec.js           # Login, Bearer token, rate limit, 401 checks
│   ├── isolation.spec.js      # Cross-school tampering, birthdays, parent-only fees
│   └── marks-validation.spec.js
└── e2e/
    ├── mobile-nav.spec.js     # 375px viewport, hamburger toggle, branding
    ├── multi-tab-logout.spec.js
    └── academic-rollover.spec.js
```

### Quick Start Commands
```bash
npm init -y
npm install -D @playwright/test
npx playwright install chromium

# Run all E2E + API tests against STG
BASE_URL=https://stg.edugrid.veltrixlabs.in npx playwright test
```

### Example: Multi-Tab Logout & Isolation Check
```javascript
import { test, expect } from '@playwright/test';

test('Multi-tab logout redirects second tab cleanly', async ({ context }) => {
  const page1 = await context.newPage();
  const page2 = await context.newPage();

  await page1.goto('/login.html');
  await page1.fill('#email', 'admin.a@edugrid.test');
  await page1.fill('#password', 'TestPass@123');
  await page1.click('#login-btn');
  await expect(page1).toHaveURL(/dashboard\/admin/);

  await page2.goto('/dashboard/admin.html');
  await expect(page2).toHaveURL(/dashboard\/admin/);

  // Logout in Tab 1, then refresh Tab 2
  await page1.click('#logout-btn');
  await page2.reload();
  await expect(page2).toHaveURL(/login\.html/);
});
```
