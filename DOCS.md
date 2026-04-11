# Edu-Grid LMS — Master Documentation

> Last Updated: April 2026
> Stack: Next.js · PostgreSQL · Prisma · Vercel · Supabase

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [User Roles](#2-user-roles)
3. [Tech Stack](#3-tech-stack)
4. [Infrastructure & Hosting](#4-infrastructure--hosting)
5. [Configurable Feature Modules](#5-configurable-feature-modules)
6. [Database Design](#6-database-design)
   - [ERD (Entity Relationship Diagram)](#61-erd)
   - [Relational Schema Notation](#62-relational-schema-notation)
   - [Full Prisma Schema](#63-full-prisma-schema)
7. [UI/UX Standards](#7-uiux-standards)
8. [Mobile App Strategy](#8-mobile-app-strategy)
9. [Deployment Guide (Step-by-Step)](#9-deployment-guide-step-by-step)
10. [Project Phases](#10-project-phases)

---

## 1. Product Overview

**Edu-Grid** is a next-generation, multi-tenant Learning Management System (LMS) built for schools and colleges. A single deployment of Edu-Grid can serve unlimited institutions, each with their own isolated data, custom subdomain, and independently enabled feature modules.

**Key principles:**
- Multi-tenant (one deployment, many colleges).
- Role-based access (different views per user type).
- Feature-flagged modules (enable/disable per institution).
- API-first architecture (ready for iOS/Android apps).
- Mobile-first responsive UI.

---

## 2. User Roles

| Role | Access Level |
|---|---|
| **Global SuperAdmin** | Creates and manages all Institutions. Billing & global config. |
| **Institution Admin** | Full control of one college. Manages users, features, and academic setup. |
| **Faculty** | Takes attendance, enters marks, posts assignments, views own timetable. |
| **Student** | Views own timetable, attendance, marks, and assignments. |
| **Parent** | Views their child's attendance, marks, and schedule. |

---

## 3. Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| **Framework** | Next.js 14 (App Router) | Full-stack React, fast, SEO-friendly |
| **Styling** | Vanilla CSS (CSS Modules) | Full design control, no bloat |
| **Animations** | Framer Motion | Silky page transitions and scroll effects |
| **Database** | PostgreSQL | Best for relational multi-tenant data |
| **ORM** | Prisma | Type-safe queries, auto-migrations |
| **Auth** | NextAuth.js (JWT) | Role-based sessions, works for web + mobile |
| **File Uploads** | AWS S3 / Supabase Storage | Scalable media storage |

---

## 4. Infrastructure & Hosting

| Service | Provider | Notes |
|---|---|---|
| **Web App** | Vercel | Free tier, auto-deploys from GitHub, global CDN |
| **Database** | Supabase (PostgreSQL) | Managed Postgres, free tier, visual editor |
| **File Storage** | Supabase Storage or AWS S3 | For PDFs, images, logos |
| **Domain** | Cloudflare / Namecheap | Point `*.edugrid.in` for per-college subdomains |

---

## 5. Configurable Feature Modules

Each Institution can independently toggle these features ON or OFF via the Admin Settings page. The UI and API endpoints are hidden/shown based on the institution's config flags.

| Feature | Flag | Description |
|---|---|---|
| Assignments | `isAssignmentsEnabled` | Faculty posts tasks; students upload PDFs |
| Fees & Finance | `isFeesEnabled` | Invoice generation and payment tracking |
| Library | `isLibraryEnabled` | Book inventory and student issuing |
| Transport | `isTransportEnabled` | Bus route mapping and student tracking |
| Hostel | `isHostelEnabled` | Room allocation and occupancy management |
| Notice Board | `isNoticesEnabled` | Broadcast announcements to all users |

---

## 6. Database Design

### 6.1 ERD

> Paste this code block into a Notion `/mermaid` block to render the diagram.

```mermaid
erDiagram
    Institution {
        string id PK
        string name
        string subdomain UK
        string logoUrl
        boolean isAssignmentsEnabled
        boolean isFeesEnabled
        boolean isLibraryEnabled
        boolean isTransportEnabled
    }
    User {
        string id PK
        string institutionId FK
        string email UK
        string password
        string name
        enum role
    }
    StudentProfile {
        string id PK
        string userId FK
        string parentId FK
        string departmentId FK
        string enrollmentNumber UK
        string batch
    }
    FacultyProfile {
        string id PK
        string userId FK
        string departmentId FK
        string employeeId UK
    }
    Department {
        string id PK
        string institutionId FK
        string name
        string code UK
    }
    ParentProfile {
        string id PK
        string userId FK
        string phoneNumber
    }
    Subject {
        string id PK
        string institutionId FK
        string departmentId FK
        string name
        string code UK
        int credits
    }
    ClassSection {
        string id PK
        string institutionId FK
        string departmentId FK
        string subjectId FK
        string facultyId FK
        string name
    }
    Enrollment {
        string id PK
        string studentId FK
        string classId FK
        datetime enrolledAt
    }
    Attendance {
        string id PK
        string studentId FK
        string classId FK
        date date
        enum status
    }
    Exam {
        string id PK
        string classId FK
        string name
        date date
        int maxMarks
    }
    Mark {
        string id PK
        string examId FK
        string studentId FK
        float marksObtained
    }
    Schedule {
        string id PK
        string classId FK
        enum dayOfWeek
        string startTime
        string endTime
        string room
    }
    Assignment {
        string id PK
        string classId FK
        string title
        string description
        datetime dueDate
        string fileUrl
    }

    Institution ||--o{ User : "has"
    Institution ||--o{ Department : "manages"
    Institution ||--o{ Subject : "has"
    Institution ||--o{ ClassSection : "has"
    Department ||--o{ StudentProfile : "has"
    Department ||--o{ FacultyProfile : "has"
    Department ||--o{ Subject : "categorizes"
    Department ||--o{ ClassSection : "organizes"
    User ||--o| StudentProfile : "has"
    User ||--o| FacultyProfile : "has"
    User ||--o| ParentProfile : "has"
    ParentProfile ||--o{ StudentProfile : "parent of"
    Subject ||--o{ ClassSection : "has sections"
    FacultyProfile ||--o{ ClassSection : "teaches"
    ClassSection ||--o{ Enrollment : "has"
    StudentProfile ||--o{ Enrollment : "enrolled in"
    StudentProfile ||--o{ Attendance : "records"
    ClassSection ||--o{ Attendance : "taken for"
    ClassSection ||--o{ Exam : "holds"
    Exam ||--o{ Mark : "results"
    StudentProfile ||--o{ Mark : "receives"
    ClassSection ||--o{ Schedule : "timetable"
    ClassSection ||--o{ Assignment : "gives"
```

---

### 6.2 Relational Schema Notation

**Bold** = Primary Key (PK) | `(FK)` = Foreign Key

- **Institution** (**id**, name, subdomain, logoUrl, isAssignmentsEnabled, isFeesEnabled, isLibraryEnabled, isTransportEnabled, isHostelEnabled, isNoticesEnabled)
- **Department** (**id**, institutionId (FK), name, code)
- **User** (**id**, institutionId (FK), email, password, name, role)
- **StudentProfile** (**id**, userId (FK), parentId (FK), departmentId (FK), enrollmentNumber, batch)
- **FacultyProfile** (**id**, userId (FK), departmentId (FK), employeeId)
- **ParentProfile** (**id**, userId (FK), phoneNumber)
- **Subject** (**id**, institutionId (FK), departmentId (FK), name, code, credits)
- **ClassSection** (**id**, institutionId (FK), departmentId (FK), subjectId (FK), facultyId (FK), name)
- **Enrollment** (**id**, studentId (FK), classId (FK), enrolledAt)
- **Attendance** (**id**, studentId (FK), classId (FK), date, status)
- **Exam** (**id**, classId (FK), name, date, maxMarks)
- **Mark** (**id**, examId (FK), studentId (FK), marksObtained)
- **Schedule** (**id**, classId (FK), dayOfWeek, startTime, endTime, room)
- **Assignment** (**id**, classId (FK), title, description, dueDate, fileUrl)

---

### 6.3 Full Prisma Schema

> Save this as `prisma/schema.prisma` in your project root and run `npx prisma migrate dev` to create all tables.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  GLOBAL_ADMIN
  ADMIN
  FACULTY
  STUDENT
  PARENT
}

enum AttendanceStatus {
  PRESENT
  ABSENT
  LATE
  EXCUSED
}

enum DayOfWeek {
  MONDAY
  TUESDAY
  WEDNESDAY
  THURSDAY
  FRIDAY
  SATURDAY
}

model Institution {
  id        String   @id @default(cuid())
  name      String
  subdomain String   @unique
  logoUrl   String?
  createdAt DateTime @default(now())

  isAssignmentsEnabled Boolean @default(false)
  isFeesEnabled        Boolean @default(false)
  isLibraryEnabled     Boolean @default(false)
  isTransportEnabled   Boolean @default(false)
  isHostelEnabled      Boolean @default(false)
  isNoticesEnabled     Boolean @default(true)

  users       User[]
  departments Department[]
  subjects    Subject[]
  classes     ClassSection[]
}

model Department {
  id            String @id @default(cuid())
  institutionId String
  name          String
  code          String @unique

  institution     Institution      @relation(fields: [institutionId], references: [id])
  facultyProfiles FacultyProfile[]
  studentProfiles StudentProfile[]
  subjects        Subject[]
  classes         ClassSection[]
}

model User {
  id            String   @id @default(cuid())
  institutionId String?
  email         String   @unique
  password      String
  name          String
  role          Role
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  institution    Institution?    @relation(fields: [institutionId], references: [id])
  studentProfile StudentProfile?
  facultyProfile FacultyProfile?
  parentProfile  ParentProfile?
}

model StudentProfile {
  id               String @id @default(cuid())
  userId           String @unique
  parentId         String?
  departmentId     String
  enrollmentNumber String @unique
  batch            String

  user        User           @relation(fields: [userId], references: [id])
  parent      ParentProfile? @relation(fields: [parentId], references: [id])
  department  Department     @relation(fields: [departmentId], references: [id])
  enrollments Enrollment[]
  attendance  Attendance[]
  marks       Mark[]
}

model FacultyProfile {
  id           String @id @default(cuid())
  userId       String @unique
  employeeId   String @unique
  departmentId String

  user       User           @relation(fields: [userId], references: [id])
  department Department     @relation(fields: [departmentId], references: [id])
  classes    ClassSection[]
}

model ParentProfile {
  id          String  @id @default(cuid())
  userId      String  @unique
  phoneNumber String?

  user     User             @relation(fields: [userId], references: [id])
  children StudentProfile[]
}

model Subject {
  id            String  @id @default(cuid())
  institutionId String
  departmentId  String
  name          String
  code          String  @unique
  credits       Int     @default(3)
  description   String?

  institution Institution  @relation(fields: [institutionId], references: [id])
  department  Department   @relation(fields: [departmentId], references: [id])
  classes     ClassSection[]
}

model ClassSection {
  id            String @id @default(cuid())
  institutionId String
  departmentId  String
  subjectId     String
  facultyId     String
  name          String

  institution Institution    @relation(fields: [institutionId], references: [id])
  department  Department     @relation(fields: [departmentId], references: [id])
  subject     Subject        @relation(fields: [subjectId], references: [id])
  faculty     FacultyProfile @relation(fields: [facultyId], references: [id])
  enrollments Enrollment[]
  attendance  Attendance[]
  exams       Exam[]
  schedules   Schedule[]
  assignments Assignment[]
}

model Enrollment {
  id         String   @id @default(cuid())
  studentId  String
  classId    String
  enrolledAt DateTime @default(now())

  student StudentProfile @relation(fields: [studentId], references: [id])
  class   ClassSection   @relation(fields: [classId], references: [id])

  @@unique([studentId, classId])
}

model Attendance {
  id        String           @id @default(cuid())
  studentId String
  classId   String
  date      DateTime
  status    AttendanceStatus

  student StudentProfile @relation(fields: [studentId], references: [id])
  class   ClassSection   @relation(fields: [classId], references: [id])

  @@unique([studentId, classId, date])
}

model Exam {
  id       String   @id @default(cuid())
  classId  String
  name     String
  date     DateTime
  maxMarks Int

  class ClassSection @relation(fields: [classId], references: [id])
  marks Mark[]
}

model Mark {
  id            String @id @default(cuid())
  examId        String
  studentId     String
  marksObtained Float

  exam    Exam           @relation(fields: [examId], references: [id])
  student StudentProfile @relation(fields: [studentId], references: [id])

  @@unique([examId, studentId])
}

model Schedule {
  id        String    @id @default(cuid())
  classId   String
  dayOfWeek DayOfWeek
  startTime String
  endTime   String
  room      String?

  class ClassSection @relation(fields: [classId], references: [id])
}

model Assignment {
  id          String   @id @default(cuid())
  classId     String
  title       String
  description String?
  dueDate     DateTime
  fileUrl     String?

  class ClassSection @relation(fields: [classId], references: [id])
}
```

---

## 7. UI/UX Standards

| Standard | Detail |
|---|---|
| **Font** | `Inter` (Google Fonts) |
| **Page Transitions** | Framer Motion `AnimatePresence` |
| **Scroll Effects** | `IntersectionObserver` API — fade/slide in on scroll |
| **Hover & Interactions** | `transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1)` |
| **Color — Background** | `#0A0A0F` (near-black) |
| **Color — Accent** | `#6C63FF` (vibrant indigo-violet) |
| **Color — Surface** | Glassmorphism: `rgba(255,255,255,0.05)` with `backdrop-filter: blur` |
| **Mobile Breakpoints** | `480px`, `768px`, `1024px` |
| **Design Style** | Glassmorphism cards, smooth gradients, minimal layout |

---

## 8. Mobile App Strategy

- **API-First:** All Next.js UI actions go through `/api/...` Route Handlers. The web app consumes its own REST API.
- **Mobile Framework:** **React Native + Expo** (shares logic with the React web codebase, ships to iOS + Android from one codebase).
- **Priority App:** Faculty mobile app — take attendance and enter marks on-the-go.
- **Auth Compatibility:** NextAuth JWT tokens work natively with React Native.
- **Timeline:** Build full web app first (Phases 1–4), then mobile app as Phase 6.

---

## 9. Deployment Guide (Step-by-Step)

### Step 1: Set Up Supabase (Database)
1. Go to [supabase.com](https://supabase.com) and create a free account.
2. Click **New Project** and fill in the project name (e.g., `edu-grid-prod`).
3. Choose a strong database password and save it somewhere safe.
4. Once created, go to **Settings → Database → Connection String (URI)**.
5. Copy the URI — it looks like: `postgresql://postgres:[YOUR-PASSWORD]@db.xxx.supabase.co:5432/postgres`

### Step 2: Set Up the Project Locally
1. Clone or open the project in VS Code.
2. In the root directory, create a `.env.local` file and paste:
   ```env
   DATABASE_URL="your-supabase-connection-string-here"
   NEXTAUTH_SECRET="generate-a-random-32-char-string"
   NEXTAUTH_URL="http://localhost:3000"
   ```
3. Install all dependencies:
   ```bash
   npm install
   ```
4. Push the database schema to Supabase:
   ```bash
   npx prisma migrate dev --name init
   ```
5. Seed the database with the first SuperAdmin account:
   ```bash
   npx prisma db seed
   ```
6. Start the local development server:
   ```bash
   npm run dev
   ```
7. Visit `http://localhost:3000` — the app is running!

### Step 3: Deploy to Vercel
1. Go to [vercel.com](https://vercel.com) and create a free account.
2. Click **Add New Project** and connect your GitHub repository.
3. Vercel will auto-detect Next.js. Before clicking Deploy, go to **Environment Variables** and paste the same values from your `.env.local` file (but change `NEXTAUTH_URL` to your live domain, e.g., `https://edugrid.in`).
4. Click **Deploy**. Vercel builds and deploys the app automatically.
5. Every time you push code to GitHub, Vercel auto-redeploys — no manual work required.

### Step 4: Connect a Custom Domain
1. Go to your Vercel project → **Domains → Add Domain**.
2. Type `edugrid.in` (or your domain).
3. Vercel will give you DNS records to add in Cloudflare/Namecheap.
4. For subdomain routing (e.g., `college-a.edugrid.in`), add a wildcard `*.edugrid.in` CNAME record pointing to `cname.vercel-dns.com`.

### Step 5: Configure File Storage (Supabase Storage)
1. In your Supabase dashboard, go to **Storage → New Bucket**.
2. Create a bucket named `assignments` and one named `avatars`.
3. Set them to **Public** for read access.
4. Add the Supabase Storage URL to your `.env.local` for use in the app.

---

## 10. Project Phases

| Phase | Focus | Status |
|---|---|---|
| 1 | Foundation: Next.js, Prisma, DB, Auth | 🔄 Starting Now |
| 2 | Global Admin & Institution Admin Dashboards | ⏳ Queued |
| 3 | Faculty Portal (Attendance, Marks, Assignments) | ⏳ Queued |
| 4 | Student & Parent Portals | ⏳ Queued |
| 5 | Add-on Modules (Library, Fees, Transport) | ⏳ Queued |
| 6 | React Native Mobile App (iOS & Android) | ⏳ Queued |
