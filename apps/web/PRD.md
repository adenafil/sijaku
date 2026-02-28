# Product Requirements Document (PRD)
## Sistem Informasi Penjadwalan Kuliah UISI (SIJAKU)

---

## 1. Executive Summary

### 1.1 Tujuan Produk
Sistem informasi penjadwalan kuliah berbasis web untuk Universitas Internasional Semen Indonesia (UISI) yang menggunakan algoritma optimasi metaheuristik (Simulated Annealing + Tabu Search) untuk menghasilkan jadwal perkuliahan yang optimal dengan mempertimbangkan constraint keras dan lunak.

### 1.2 Target Pengguna
- **Admin Akademik**: Mengelola data master dan proses optimasi
- **Admin Program Studi**: Melihat dan memvalidasi jadwal prodi masing-masing

### 1.3 Timeline Pengembangan
**3-4 Bulan** dengan pembagian:
- Bulan 1: Foundation & Database
- Bulan 2: API Core & Worker Integration
- Bulan 3: Frontend & Optimization Module
- Bulan 4: Testing, Polish & Deployment

---

## 2. Arsitektur Sistem

### 2.1 System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      Client Layer                               │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │         TanStack Start + React + shadcn/ui               │   │
│  │                                                          │   │
│  │  • Dashboard Analytics                          [KF-02]  │   │
│  │  • Master Data CRUD (Dosen, MK, Ruang)          [KF-03-05]│  │
│  │  • Import/Export Excel                          [KF-06-07]│  │
│  │  • Manual Schedule Editor (Drag-Drop)           [KF-08]  │   │
│  │  • Real-time Optimization Monitor               [KF-12]  │   │
│  │  • Schedule Visualization & Filter              [KF-14-15]│  │
│  │  • System Performance Monitor                   [KF-16]  │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTPS / WebSocket
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       VPS Server                                │
│  ┌────────────────┬──────────────────┬────────────────────────┐ │
│  │   Nginx        │   NestJS API     │   Optimization Worker  │ │
│  │  (Reverse      │   (Port 3000)    │   (Bun, Port 4000)     │ │
│  │   Proxy)       │                  │                        │ │
│  │                │  • Better Auth   │  • SA + TS Algorithm   │ │
│  │  • SSL/TLS     │  • CRUD APIs     │  • Job Queue           │ │
│  │  • WebSocket   │  • Job Queue     │  • Progress Emitter    │ │
│  │    Upgrade     │  • Socket.io GW  │  • Result Processor    │ │
│  │  • Static      │  • Prisma ORM    │                        │ │
│  │    Assets      │                  │                        │ │
│  └────────────────┴──────────────────┴────────────────────────┘ │
│           │              │                   │                  │
│           └──────────────┴───────────────────┘                  │
│                          │                                      │
│                  ┌───────┴────────┐                            │
│                  │   MySQL 8.0    │                            │
│                  │ (Shared Schema)│                            │
│                  └────────────────┘                            │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Tech Stack Decision Matrix

| Layer | Technology | Justification |
|-------|-----------|---------------|
| **Frontend** | TanStack Start + React | Full-stack React, SSR, type-safe routing |
| **UI Components** | shadcn/ui | Accessible, customizable, consistent design |
| **State Management** | TanStack Query | Server state caching, optimistic updates |
| **API Framework** | NestJS | Enterprise-grade, modular, excellent DI |
| **Auth** | Better Auth | Complete auth solution, session management |
| **ORM** | Prisma | Type-safe, migration support, great DX |
| **Database** | MySQL 8.0 | ACID compliance, JSON support, proven |
| **Worker Runtime** | Bun | 3x faster than Node for CPU-intensive SA |
| **Algorithm** | SA + TS Hybrid | KF-10 requirement, better convergence |
| **Monorepo** | Turborepo + Bun | Build caching, parallel execution |
| **Real-time** | Socket.io | Bidirectional, room-based, fallback support |
| **Deployment** | Docker Compose | Consistent environment, easy scaling |

### 2.3 Service Responsibilities

#### 2.3.1 Frontend (TanStack Start)
**Routes & Features:**
| Route | Feature | KF Reference |
|-------|---------|--------------|
| `/` | Login page | KF-01 |
| `/dashboard` | Statistics & preview | KF-02, KF-19 |
| `/lecturers` | CRUD + preferensi | KF-03 |
| `/courses` | CRUD + pengampu | KF-04 |
| `/rooms` | CRUD ruangan | KF-05 |
| `/schedule` | Drag-drop manual | KF-08, KF-09 |
| `/timetable` | View & filter jadwal | KF-14, KF-15 |
| `/optimization` | Run & monitor SA+TS | KF-10, KF-11, KF-12 |
| `/history` | Riwayat optimasi | KF-13 |
| `/monitor` | CPU/Memory stats | KF-16 |
| `/settings` | App configuration | KF-17 |

#### 2.3.2 NestJS API Service
**Modules:**
```
api/
├── src/
│   ├── auth/              # Better Auth integration
│   ├── users/             # User management
│   ├── program-studi/     # Program studi CRUD
│   ├── lecturers/         # Dosen + preferensi
│   ├── courses/           # Mata kuliah
│   ├── rooms/             # Ruangan
│   ├── schedules/         # Manual schedule editor
│   ├── optimization/      # Job queue & results
│   ├── websocket/         # Socket.io gateway
│   ├── import-export/     # Excel handlers
│   └── monitoring/        # System metrics
```

**API Endpoints:**

**Auth (Better Auth)**
```
POST   /api/auth/sign-in/email          # Login
POST   /api/auth/sign-up/email          # Register
POST   /api/auth/sign-out               # Logout
GET    /api/auth/session                # Get session
POST   /api/auth/forget-password        # Reset password
```

**Master Data**
```
GET    /api/program-studi               # List all prodi
POST   /api/program-studi               # Create prodi
PUT    /api/program-studi/:id           # Update prodi
DELETE /api/program-studi/:id           # Delete prodi

GET    /api/lecturers                   # List dosen
POST   /api/lecturers                   # Create dosen
PUT    /api/lecturers/:id               # Update dosen
DELETE /api/lecturers/:id               # Delete dosen
GET    /api/lecturers/:id/research-days # Get hari riset
POST   /api/lecturers/:id/research-days # Set hari riset
GET    /api/lecturers/:id/preferred-times
POST   /api/lecturers/:id/preferred-times

GET    /api/courses                     # List mata kuliah
POST   /api/courses                     # Create MK
PUT    /api/courses/:id                 # Update MK
DELETE /api/courses/:id                 # Delete MK
POST   /api/courses/:id/lecturers       # Assign dosen
POST   /api/courses/:id/rooms           # Set room preferences

GET    /api/rooms                       # List ruangan
POST   /api/rooms                       # Create ruangan
PUT    /api/rooms/:id                   # Update ruangan
DELETE /api/rooms/:id                   # Delete ruangan
```

**Schedule & Optimization**
```
GET    /api/schedule-entries            # Get current schedule
POST   /api/schedule-entries            # Create manual entry
PUT    /api/schedule-entries/:id        # Update entry
DELETE /api/schedule-entries/:id        # Delete entry
POST   /api/schedule-entries/validate   # Validate conflicts

GET    /api/optimization-results        # List optimization history
POST   /api/optimization-results        # Start new optimization
GET    /api/optimization-results/:id    # Get result details
GET    /api/optimization-results/:id/iterations  # Get iteration data
POST   /api/optimization-results/:id/apply       # Apply to schedule
POST   /api/optimization-results/:id/cancel      # Cancel running
```

**Import/Export**
```
POST   /api/import/lecturers            # Upload Excel dosen
POST   /api/import/courses              # Upload Excel MK
POST   /api/import/rooms                # Upload Excel ruangan
POST   /api/import/schedule-entries     # Upload Excel jadwal

GET    /api/export/lecturers            # Download Excel dosen
GET    /api/export/courses              # Download Excel MK
GET    /api/export/rooms                # Download Excel ruangan
GET    /api/export/schedule/:id/pdf     # Export PDF jadwal
GET    /api/export/schedule/:id/excel   # Export Excel jadwal
```

**WebSocket Events**
```typescript
// Client → Server
'join:optimization'  - Join room untuk monitoring
'cancel:optimization' - Cancel running job

// Server → Client
'optimization:progress' - Progress update (real-time)
'optimization:completed' - Job finished
'optimization:error'     - Error occurred
'optimization:cancelled' - Job cancelled
```

#### 2.3.3 Optimization Worker (Bun)
**Architecture:**
```
worker/
├── src/
│   ├── main.ts                    # Entry point
│   ├── algorithm/
│   │   ├── hybrid-optimizer.ts    # SA + TS orchestrator
│   │   ├── simulated-annealing.ts # SA implementation
│   │   ├── tabu-search.ts         # TS implementation
│   │   ├── solution.ts            # Solution representation
│   │   └── fitness.ts             # Fitness function
│   ├── constraints/
│   │   ├── hard-constraints.ts    # HC-01 to HC-06
│   │   └── soft-constraints.ts    # SC-01 to SC-05
│   ├── database/
│   │   └── prisma-client.ts       # Direct DB access
│   ├── websocket/
│   │   └── progress-emitter.ts    # Socket.io client
│   └── types/
       └── optimization.types.ts
```

**Worker API:**
```
POST   /worker/execute                # Start optimization job
POST   /worker/cancel/:id             # Cancel job
GET    /worker/health                 # Health check
GET    /worker/status                 # Active jobs status
```

**Execute Job Payload:**
```typescript
{
  optimizationId: string;
  config: {
    algorithmType: 'SA' | 'TS' | 'HYBRID';
    // SA Parameters
    initialTemperature: number;
    minTemperature: number;
    coolingRate: number;
    maxIterations: number;
    // TS Parameters
    tabuListSize: number;
    maxIterationsTS: number;
    // Hybrid Parameters
    saIterations: number;
    tsIterations: number;
    switchThreshold: number;
  };
  data: {
    courses: Course[];
    lecturers: Lecturer[];
    rooms: Room[];
    constraints: {
      researchDays: LecturerResearchDay[];
      preferredTimes: LecturerPreferredTime[];
      courseRooms: CourseRoom[];
    };
  };
  webhookUrl: string;
}
```

---

## 3. Database Schema

### 3.1 Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        BETTER AUTH CORE                             │
├─────────────────────────────────────────────────────────────────────┤
│  User ◄──── Session                                                 │
│    │                                                                │
│    ├──► Account (OAuth)                                             │
│    ├──► Verification                                                │
│    ├──► ProgramStudi (createdBy/updatedBy)                          │
│    ├──► Course (createdBy/updatedBy)                                │
│    ├──► Lecturer (createdBy/updatedBy)                              │
│    ├──► Room (createdBy/updatedBy)                                  │
│    ├──► ScheduleEntry (createdBy/updatedBy)                         │
│    └──► OptimizationResult                                          │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     MASTER DATA TABLES                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ProgramStudi ◄──────────── Course                                  │
│       │                         │                                   │
│       └────────────► Lecturer   │ ◄──────► LecturerResearchDay      │
│                            │    │           [HC-01]                 │
│                            │    │                                   │
│                            │    └──► LecturerPreferredTime          │
│                            │                [SC-01]                  │
│                            │                                        │
│                            └──► CourseLecturer ◄───┐                │
│                                   (M:N)            │                │
│                                                    │                │
│  Room ◄────────────────────────────────────────────┘                │
│    │                                                                │
│    └──► CourseRoom (M:N)                 [SC-02]                    │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  SCHEDULE & OPTIMIZATION                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  OptimizationResult ◄── User                                        │
│         │                                                           │
│         ├──► OptimizationIteration (per-iteration tracking)         │
│         │         [KF-12]                                           │
│         │                                                           │
│         └──► ScheduleEntry ◄── Course                               │
│                   │           ◄── Lecturer                          │
│                   │           ◄── Room                              │
│                   │                                                 │
│                   └── isOptimized, isManualEdit                     │
│                       [KF-08, KF-18]                                │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 3.2 Complete Prisma Schema

```prisma
// ============================================
// GENERATOR & DATASOURCE
// ============================================

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

// ============================================
// BETTER AUTH CORE TABLES
// ============================================

model User {
  id            String    @id @default(uuid()) @db.VarChar(36)
  name          String    @db.VarChar(255)
  email         String    @unique @db.VarChar(255)
  emailVerified Boolean   @default(false)
  image         String?   @db.Text
  role          UserRole  @default(ADMIN)
  banned        Boolean   @default(false)
  banReason     String?   @db.Text
  banExpires    DateTime? @db.DateTime(0)
  createdAt     DateTime  @default(now()) @db.DateTime(0)
  updatedAt     DateTime  @updatedAt @db.DateTime(0)

  // Better Auth Relations
  sessions     Session[]
  accounts     Account[]
  
  // UCTP Relations - Audit Trail
  programStudisCreated    ProgramStudi[] @relation("ProdiCreatedBy")
  programStudisUpdated    ProgramStudi[] @relation("ProdiUpdatedBy")
  coursesCreated          Course[]       @relation("CourseCreatedBy")
  coursesUpdated          Course[]       @relation("CourseUpdatedBy")
  lecturersCreated        Lecturer[]     @relation("LecturerCreatedBy")
  lecturersUpdated        Lecturer[]     @relation("LecturerUpdatedBy")
  roomsCreated            Room[]         @relation("RoomCreatedBy")
  roomsUpdated            Room[]         @relation("RoomUpdatedBy")
  scheduleEntriesCreated  ScheduleEntry[] @relation("ScheduleCreatedBy")
  scheduleEntriesUpdated  ScheduleEntry[] @relation("ScheduleUpdatedBy")
  optimizationResults     OptimizationResult[]

  @@map("users")
}

model Session {
  id        String   @id @default(uuid()) @db.VarChar(36)
  userId    String   @db.VarChar(36)
  token     String   @unique @db.VarChar(255)
  expiresAt DateTime @db.DateTime(0)
  ipAddress String?  @db.VarChar(255)
  userAgent String?  @db.Text
  createdAt DateTime @default(now()) @db.DateTime(0)
  updatedAt DateTime @updatedAt @db.DateTime(0)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("sessions")
}

model Account {
  id                    String    @id @default(uuid()) @db.VarChar(36)
  userId                String    @db.VarChar(36)
  accountId             String    @db.VarChar(255)
  providerId            String    @db.VarChar(255)
  accessToken           String?   @db.Text
  refreshToken          String?   @db.Text
  accessTokenExpiresAt  DateTime? @db.DateTime(0)
  refreshTokenExpiresAt DateTime? @db.DateTime(0)
  scope                 String?   @db.Text
  idToken               String?   @db.Text
  password              String?   @db.VarChar(255)
  createdAt             DateTime  @default(now()) @db.DateTime(0)
  updatedAt             DateTime  @updatedAt @db.DateTime(0)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("accounts")
}

model Verification {
  id         String   @id @default(uuid()) @db.VarChar(36)
  identifier String   @db.VarChar(255)
  value      String   @db.VarChar(255)
  expiresAt  DateTime @db.DateTime(0)
  createdAt  DateTime @default(now()) @db.DateTime(0)
  updatedAt  DateTime @updatedAt @db.DateTime(0)

  @@index([identifier])
  @@map("verifications")
}

// ============================================
// MASTER DATA TABLES
// ============================================

model ProgramStudi {
  id        String   @id @default(uuid()) @db.VarChar(36)
  code      String   @unique @db.VarChar(10)
  name      String   @db.VarChar(255)
  createdAt DateTime @default(now()) @db.DateTime(0)
  updatedAt DateTime @updatedAt @db.DateTime(0)
  createdBy String?  @db.VarChar(36)
  updatedBy String?  @db.VarChar(36)

  creator   User?      @relation("ProdiCreatedBy", fields: [createdBy], references: [id])
  updater   User?      @relation("ProdiUpdatedBy", fields: [updatedBy], references: [id])
  courses   Course[]
  lecturers Lecturer[]

  @@index([code])
  @@map("program_studi")
}

model Course {
  id             String      @id @default(uuid()) @db.VarChar(36)
  prodiId        String      @db.VarChar(36)
  kelas          String      @db.VarChar(20)
  code           String      @db.VarChar(20)
  name           String      @db.VarChar(255)
  sks            Int
  jenis          CourseJenis @default(WAJIB)
  peserta        Int
  classType      ClassType   @default(PAGI)
  shouldOnTheLab Boolean     @default(false)
  createdAt      DateTime    @default(now()) @db.DateTime(0)
  updatedAt      DateTime    @updatedAt @db.DateTime(0)
  createdBy      String?     @db.VarChar(36)
  updatedBy      String?     @db.VarChar(36)

  prodi           ProgramStudi    @relation(fields: [prodiId], references: [id], onDelete: Cascade)
  creator         User?           @relation("CourseCreatedBy", fields: [createdBy], references: [id])
  updater         User?           @relation("CourseUpdatedBy", fields: [updatedBy], references: [id])
  lecturers       CourseLecturer[]
  rooms           CourseRoom[]
  scheduleEntries ScheduleEntry[]

  @@unique([code, kelas, prodiId])
  @@index([code])
  @@index([prodiId])
  @@index([classType])
  @@index([shouldOnTheLab])
  @@map("courses")
}

model Lecturer {
  id              String   @id @default(uuid()) @db.VarChar(36)
  code            String   @unique @db.VarChar(20)
  name            String   @db.VarChar(255)
  prodiId         String   @db.VarChar(36)
  transitTime     Int      @default(0)
  maxDailyPeriods Int      @default(8)
  preferredRoom   String?  @db.VarChar(255)
  createdAt       DateTime @default(now()) @db.DateTime(0)
  updatedAt       DateTime @updatedAt @db.DateTime(0)
  createdBy       String?  @db.VarChar(36)
  updatedBy       String?  @db.VarChar(36)

  prodi           ProgramStudi           @relation(fields: [prodiId], references: [id], onDelete: Cascade)
  creator         User?                  @relation("LecturerCreatedBy", fields: [createdBy], references: [id])
  updater         User?                  @relation("LecturerUpdatedBy", fields: [updatedBy], references: [id])
  researchDays    LecturerResearchDay[]   // [HC-01]
  preferredTimes  LecturerPreferredTime[] // [SC-01]
  courses         CourseLecturer[]
  scheduleEntries ScheduleEntry[]

  @@index([code])
  @@index([prodiId])
  @@map("lecturers")
}

model Room {
  id        String   @id @default(uuid()) @db.VarChar(36)
  code      String   @unique @db.VarChar(20)
  name      String   @db.VarChar(255)
  type      RoomType @default(THEORY)
  capacity  Int
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now()) @db.DateTime(0)
  updatedAt DateTime @updatedAt @db.DateTime(0)
  createdBy String?  @db.VarChar(36)
  updatedBy String?  @db.VarChar(36)

  creator         User?           @relation("RoomCreatedBy", fields: [createdBy], references: [id])
  updater         User?           @relation("RoomUpdatedBy", fields: [updatedBy], references: [id])
  courses         CourseRoom[]    // [SC-02]
  scheduleEntries ScheduleEntry[]

  @@index([code])
  @@index([type])
  @@index([capacity])
  @@map("rooms")
}

// ============================================
// CONSTRAINTS & PREFERENCES
// ============================================

model LecturerResearchDay {
  id         String   @id @default(uuid()) @db.VarChar(36)
  lecturerId String   @db.VarChar(36)
  day        DayOfWeek
  createdAt  DateTime @default(now()) @db.DateTime(0)

  lecturer Lecturer @relation(fields: [lecturerId], references: [id], onDelete: Cascade)

  @@unique([lecturerId, day])
  @@index([lecturerId])
  @@index([day])
  @@map("lecturer_research_days")
}

model LecturerPreferredTime {
  id              String           @id @default(uuid()) @db.VarChar(36)
  lecturerId      String           @db.VarChar(36)
  day             DayOfWeek
  startSlot       Int              // 1-11 (slot per hari)
  endSlot         Int              // 1-11
  preferenceLevel PreferenceLevel  @default(HIGH)
  createdAt       DateTime         @default(now()) @db.DateTime(0)

  lecturer Lecturer @relation(fields: [lecturerId], references: [id], onDelete: Cascade)

  @@index([lecturerId])
  @@index([day])
  @@map("lecturer_preferred_times")
}

// ============================================
// JUNCTION TABLES (M:N)
// ============================================

model CourseLecturer {
  id           String       @id @default(uuid()) @db.VarChar(36)
  courseId     String       @db.VarChar(36)
  lecturerId   String       @db.VarChar(36)
  lecturerType LecturerType
  createdAt    DateTime     @default(now()) @db.DateTime(0)

  course   Course   @relation(fields: [courseId], references: [id], onDelete: Cascade)
  lecturer Lecturer @relation(fields: [lecturerId], references: [id], onDelete: Cascade)

  @@unique([courseId, lecturerId, lecturerType])
  @@index([courseId])
  @@index([lecturerId])
  @@map("course_lecturers")
}

model CourseRoom {
  id        String   @id @default(uuid()) @db.VarChar(36)
  courseId  String   @db.VarChar(36)
  roomId    String   @db.VarChar(36)
  priority  Int      @default(1)  // 1-5, lower = higher priority
  createdAt DateTime @default(now()) @db.DateTime(0)

  course Course @relation(fields: [courseId], references: [id], onDelete: Cascade)
  room   Room   @relation(fields: [roomId], references: [id], onDelete: Cascade)

  @@unique([courseId, roomId])
  @@index([courseId])
  @@index([roomId])
  @@map("course_rooms")
}

// ============================================
// SCHEDULE & OPTIMIZATION
// ============================================

model ScheduleEntry {
  id             String   @id @default(uuid()) @db.VarChar(36)
  courseId       String   @db.VarChar(36)
  lecturerId     String   @db.VarChar(36)
  roomId         String   @db.VarChar(36)
  day            DayOfWeek
  startSlot      Int      // 1-11 (slot 50 menit)
  duration       Int      // 1-4 slot (50-200 menit)
  isOptimized    Boolean  @default(true)   // [KF-08]
  isManualEdit   Boolean  @default(false)  // [KF-08]
  optimizationId String?  @db.VarChar(36)
  conflictInfo   Json?    // [KF-09] Store conflict details
  createdAt      DateTime @default(now()) @db.DateTime(0)
  updatedAt      DateTime @updatedAt @db.DateTime(0)
  createdBy      String?  @db.VarChar(36)
  updatedBy      String?  @db.VarChar(36)

  course       Course             @relation(fields: [courseId], references: [id], onDelete: Cascade)
  lecturer     Lecturer           @relation(fields: [lecturerId], references: [id], onDelete: Cascade)
  room         Room               @relation(fields: [roomId], references: [id], onDelete: Cascade)
  optimization OptimizationResult? @relation(fields: [optimizationId], references: [id])
  creator      User?              @relation("ScheduleCreatedBy", fields: [createdBy], references: [id])
  updater      User?              @relation("ScheduleUpdatedBy", fields: [updatedBy], references: [id])

  @@index([courseId])
  @@index([lecturerId])
  @@index([roomId])
  @@index([day])
  @@index([startSlot])
  @@index([optimizationId])
  @@index([isOptimized])
  @@map("schedule_entries")
}

model OptimizationResult {
  id                String              @id @default(uuid()) @db.VarChar(36)
  userId            String              @db.VarChar(36)
  name              String              @db.VarChar(255)
  algorithmType     AlgorithmType       @default(HYBRID)  // [KF-10]
  parameters        Json                // Store SA+TS params
  initialCost       Decimal?            @db.Decimal(10, 4)
  finalCost         Decimal?            @db.Decimal(10, 4)
  improvement       Decimal?            @db.Decimal(5, 2)
  hardViolations    Int                 @default(0)
  softViolations    Int                 @default(0)
  executionTime     Int?                // milliseconds
  iterations        Int?
  status            OptimizationStatus  @default(RUNNING)
  errorMessage      String?             @db.Text
  appliedToSchedule Boolean             @default(false)
  appliedAt         DateTime?           @db.DateTime(0)
  createdAt         DateTime            @default(now()) @db.DateTime(0)
  updatedAt         DateTime            @updatedAt @db.DateTime(0)

  user            User                    @relation(fields: [userId], references: [id], onDelete: Cascade)
  iterationsData  OptimizationIteration[] // [KF-12] Real-time tracking
  scheduleEntries ScheduleEntry[]

  @@index([userId])
  @@index([status])
  @@index([algorithmType])
  @@index([appliedToSchedule])
  @@map("optimization_results")
}

model OptimizationIteration {
  id             String   @id @default(uuid()) @db.VarChar(36)
  optimizationId String   @db.VarChar(36)
  iteration      Int
  cost           Decimal  @db.Decimal(10, 4)
  temperature    Decimal? @db.Decimal(10, 4)  // For SA
  hardViolations Int      @default(0)
  softViolations Int      @default(0)
  tabuHits       Int      @default(0)         // For TS
  acceptedMove   Boolean?
  moveType       String?  @db.VarChar(50)     // swap, move, insert
  createdAt      DateTime @default(now()) @db.DateTime(0)

  optimization OptimizationResult @relation(fields: [optimizationId], references: [id], onDelete: Cascade)

  @@unique([optimizationId, iteration])
  @@index([optimizationId])
  @@index([iteration])
  @@map("optimization_iterations")
}

// ============================================
// ENUMS
// ============================================

enum UserRole {
  ADMIN
  SUPER_ADMIN
}

enum CourseJenis {
  WAJIB
  PILIHAN
}

enum ClassType {
  PAGI
  SORE
}

enum RoomType {
  THEORY
  LAB_MULTIMEDIA
}

enum DayOfWeek {
  SENIN
  SELASA
  RABU
  KAMIS
  JUMAT
  SABTU
  MINGGU
}

enum PreferenceLevel {
  HIGH
  MEDIUM
  LOW
}

enum LecturerType {
  PRIMARY_1
  PRIMARY_2
  EXTERNAL_1
  EXTERNAL_2
}

enum AlgorithmType {
  SA
  TS
  HYBRID
}

enum OptimizationStatus {
  RUNNING
  COMPLETED
  FAILED
  CANCELLED
}
```

---

## 4. Constraint System

### 4.1 Hard Constraints (Tidak Boleh Dilanggar)

| Kode | Constraint | Implementasi | Penalti |
|------|-----------|--------------|---------|
| **HC-01** | Research Day | Cek `LecturerResearchDay` sebelum assign | ∞ (Forbidden) |
| **HC-02** | Room Capacity | `course.peserta <= room.capacity` | ∞ (Forbidden) |
| **HC-03** | Lecturer Conflict | Dosen tidak double-booked same slot | ∞ (Forbidden) |
| **HC-04** | Room Conflict | Ruang tidak double-booked same slot | ∞ (Forbidden) |
| **HC-05** | Transit Time | `gap >= lecturer.transitTime` antar kelas | ∞ (Forbidden) |
| **HC-06** | Room Type | `shouldOnTheLab` → `RoomType.LAB_MULTIMEDIA` | ∞ (Forbidden) |

### 4.2 Soft Constraints (Dihindari, Bisa Dilanggar)

| Kode | Constraint | Implementasi | Penalti |
|------|-----------|--------------|---------|
| **SC-01** | Preferred Time | Cek `LecturerPreferredTime` | 10/slot |
| **SC-02** | Preferred Room | Cek `CourseRoom.priority` | 5-25 (by priority) |
| **SC-03** | Load Balancing | Distribusi SKS merata per dosen/hari | 15/deviasi |
| **SC-04** | Consecutive Classes | Kelas sama di hari & ruang sama | -5 (bonus) |
| **SC-05** | Time Spread | Sebar jadwal merata dalam minggu | 20/clustering |

### 4.3 Fitness Function

```typescript
function calculateFitness(solution: ScheduleSolution): number {
  let fitness = 0;
  
  // Hard Constraints - Must be 0
  const hardPenalty = calculateHardConstraintViolations(solution);
  if (hardPenalty > 0) return Number.MAX_VALUE;
  
  // Soft Constraints - Minimize
  const softPenalty = calculateSoftConstraintViolations(solution);
  
  // Base fitness (prefer more compact schedule)
  const compactnessScore = calculateCompactness(solution);
  
  fitness = softPenalty * 100 - compactnessScore;
  
  return fitness;
}
```

---

## 5. Algorithm Specification

### 5.1 Hybrid Algorithm (SA + Tabu Search)

```
┌─────────────────────────────────────────────────────────────────┐
│                    HYBRID OPTIMIZER                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Phase 1: SIMULATED ANNEALING (Global Search)                   │
│  ─────────────────────────────────────────────                  │
│  • Temperature: 100000 → 0.0001                                 │
│  • Cooling: T = T * 0.9995                                      │
│  • Iterations: 10,000-20,000                                    │
│  • Purpose: Escape local optima                                 │
│  • Switch: When improvement < 0.1% for 1000 iterations          │
│                                                                 │
│                          ↓                                      │
│                                                                 │
│  Phase 2: TABU SEARCH (Local Intensification)                   │
│  ─────────────────────────────────────────────                  │
│  • Tabu List Size: 50-100                                       │
│  • Iterations: 5,000-10,000                                     │
│  • Aspiration: Accept if better than global best                │
│  • Purpose: Fine-tune solution                                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 5.2 Neighborhood Operators

```typescript
// Move Types for generating neighbors
enum MoveType {
  SWAP_TIMESLOT = 'swap_timeslot',    // Tukar slot 2 jadwal
  SWAP_ROOM = 'swap_room',            // Tukar ruang 2 jadwal
  MOVE_TIMESLOT = 'move_timeslot',    // Pindah jadwal ke slot lain
  MOVE_ROOM = 'move_room',            // Pindah jadwal ke ruang lain
  SWAP_DAYS = 'swap_days',            // Tukar hari 2 jadwal
}

function generateNeighbors(solution: ScheduleSolution): Move[] {
  const neighbors: Move[] = [];
  
  // Generate swap moves
  for (let i = 0; i < solution.entries.length; i++) {
    for (let j = i + 1; j < solution.entries.length; j++) {
      neighbors.push({
        type: MoveType.SWAP_TIMESLOT,
        entries: [i, j]
      });
    }
  }
  
  // Generate move moves
  for (const entry of solution.entries) {
    for (const day of Object.values(DayOfWeek)) {
      for (let slot = 1; slot <= 11; slot++) {
        if (entry.day !== day || entry.startSlot !== slot) {
          neighbors.push({
            type: MoveType.MOVE_TIMESLOT,
            entry: entry,
            newDay: day,
            newSlot: slot
          });
        }
      }
    }
  }
  
  return neighbors;
}
```

### 5.3 Algorithm Configuration UI

```typescript
// Default Parameters
const defaultConfig: OptimizationConfig = {
  algorithmType: 'HYBRID',
  
  // SA Parameters
  sa: {
    initialTemperature: 100000,
    minTemperature: 0.0001,
    coolingRate: 0.9995,
    maxIterations: 20000,
    switchThreshold: 0.001,  // 0.1% improvement
    switchWindow: 1000,      // Check last 1000 iterations
  },
  
  // TS Parameters
  ts: {
    tabuListSize: 75,
    maxIterations: 10000,
    aspirationEnabled: true,
  },
  
  // Constraint Weights
  weights: {
    hard: 1000000,           // Infinity proxy
    preferredTime: 10,
    preferredRoom: {
      1: 5,   // Highest priority
      2: 10,
      3: 15,
      4: 20,
      5: 25,  // Lowest priority
    },
    loadBalance: 15,
    consecutive: -5,         // Negative = bonus
    timeSpread: 20,
  }
};
```

---

## 6. Frontend Specification

### 6.1 Page Specifications

#### Dashboard (`/dashboard`)
```typescript
interface DashboardProps {
  stats: {
    totalLecturers: number;
    totalCourses: number;
    totalRooms: number;
    activeSchedules: number;
    pendingOptimizations: number;
    completedOptimizations: number;
  };
  recentOptimizations: OptimizationResult[];
  weeklySchedule: ScheduleEntry[];
}

// Features:
// - Cards: Statistik cepat [KF-02]
// - Chart: Optimasi minggu ini
// - Table: Riwayat optimasi terakhir [KF-13]
// - Preview: Grid jadwal hari ini [KF-19]
```

#### Master Data Pages
```typescript
// Lecturers (/lecturers)
interface LecturersPageProps {
  lecturers: Lecturer[];
  filters: {
    prodiId?: string;
    search?: string;
  };
}
// Features:
// - Data table dengan pagination
// - Form modal create/edit [KF-03]
// - Tab: Detail, Research Days, Preferred Times
// - Bulk import button [KF-06]

// Courses (/courses)
interface CoursesPageProps {
  courses: Course[];
  filters: {
    prodiId?: string;
    classType?: 'PAGI' | 'SORE';
    search?: string;
  };
}
// Features:
// - Data table dengan filter
// - Form: Assign multiple lecturers [KF-04]
// - Form: Room preferences with priority
// - Excel import [KF-06]

// Rooms (/rooms)
interface RoomsPageProps {
  rooms: Room[];
}
// Features:
// - Grid/card view
// - Capacity visualization
// - Availability calendar
```

#### Schedule Editor (`/schedule`)
```typescript
interface SchedulePageProps {
  entries: ScheduleEntry[];
  filters: {
    prodiId?: string;
    day?: DayOfWeek;
    lecturerId?: string;
    roomId?: string;
  };
}

// Features:
// - Weekly grid view (Monday-Sunday, 07:00-20:00) [KF-14]
// - Drag & drop untuk manual scheduling [KF-08]
// - Real-time conflict detection [KF-09]
// - Color coding: by course/prodi/lecturer/room
// - Context menu: Edit, Delete, Show conflicts
// - Conflict highlighting (red border + tooltip)
// - Save/Validate buttons [KF-18]
```

#### Optimization Page (`/optimization`)
```typescript
interface OptimizationPageProps {
  config: OptimizationConfig;
  runningJobs: OptimizationResult[];
  history: OptimizationResult[];
}

// Features:
// - Card: Algorithm selection (SA / TS / Hybrid) [KF-10]
// - Accordion: Parameter configuration [KF-11]
//   - SA: Temperature, cooling rate, iterations
//   - TS: Tabu list size, iterations
//   - Weights: Hard/soft constraint weights
// - Button: Start optimization
// - Section: Running jobs
//   - Progress bar + percentage [KF-12]
//   - Live chart: Fitness vs iteration
//   - Stats: Current temp, violations, time elapsed
//   - Button: Cancel job
// - Section: History table [KF-13]
//   - Columns: Name, algorithm, status, cost, violations, actions
//   - Actions: View details, Apply to schedule, Delete
```

#### Monitoring Page (`/monitor`)
```typescript
interface MonitorPageProps {
  systemMetrics: {
    cpuUsage: number;
    memoryUsage: number;
    activeConnections: number;
  };
  optimizationHistory: {
    date: Date;
    count: number;
    avgDuration: number;
    successRate: number;
  }[];
}

// Features:
// - Real-time gauges: CPU, Memory [KF-16]
// - Line chart: Optimization frequency
// - Table: Recent optimization details
// - Alert cards: Failed jobs, system warnings
```

### 6.2 Component Library (shadcn/ui)

```typescript
// Base Components
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table } from '@/components/ui/table';
import { Dialog } from '@/components/ui/dialog';
import { Card } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { Accordion } from '@/components/ui/accordion';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tooltip } from '@/components/ui/tooltip';
import { Toast } from '@/components/ui/toast';
import { Calendar } from '@/components/ui/calendar';
import { Chart } from '@/components/ui/chart';

// Custom Components
import { ScheduleGrid } from '@/components/schedule/schedule-grid';
import { DraggableEntry } from '@/components/schedule/draggable-entry';
import { ConflictIndicator } from '@/components/schedule/conflict-indicator';
import { OptimizationProgress } from '@/components/optimization/progress-chart';
import { DataTable } from '@/components/data-table';
import { ImportDialog } from '@/components/import-export/import-dialog';
import { ExportButton } from '@/components/import-export/export-button';
```

### 6.3 State Management

```typescript
// TanStack Query Hooks
// Lecturers
const { data: lecturers } = useQuery({
  queryKey: ['lecturers'],
  queryFn: fetchLecturers,
});

const createLecturer = useMutation({
  mutationFn: api.lecturers.create,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['lecturers'] });
    toast.success('Dosen berhasil ditambahkan');
  },
});

// Real-time Optimization
const { data: progress } = useQuery({
  queryKey: ['optimization', optimizationId, 'progress'],
  queryFn: () => fetchOptimizationProgress(optimizationId),
  refetchInterval: 1000, // Poll every second
  enabled: status === 'RUNNING',
});

// WebSocket for real-time
useEffect(() => {
  const socket = io('/optimization');
  socket.emit('join:optimization', optimizationId);
  
  socket.on('optimization:progress', (data) => {
    queryClient.setQueryData(
      ['optimization', optimizationId, 'progress'],
      data
    );
  });
  
  return () => socket.disconnect();
}, [optimizationId]);
```

---

## 7. API Specification

### 7.1 REST API

#### Lecturers
```typescript
// GET /api/lecturers
interface GetLecturersResponse {
  data: Lecturer[];
  meta: {
    total: number;
    page: number;
    limit: number;
  };
}

// POST /api/lecturers
interface CreateLecturerRequest {
  code: string;
  name: string;
  prodiId: string;
  transitTime?: number;
  maxDailyPeriods?: number;
  preferredRoom?: string;
}

// GET /api/lecturers/:id/research-days
interface GetResearchDaysResponse {
  data: LecturerResearchDay[];
}

// POST /api/lecturers/:id/research-days
interface CreateResearchDayRequest {
  day: DayOfWeek;
}

// GET /api/lecturers/:id/preferred-times
interface GetPreferredTimesResponse {
  data: LecturerPreferredTime[];
}

// POST /api/lecturers/:id/preferred-times
interface CreatePreferredTimeRequest {
  day: DayOfWeek;
  startSlot: number;
  endSlot: number;
  preferenceLevel: PreferenceLevel;
}
```

#### Optimization
```typescript
// POST /api/optimization-results
interface StartOptimizationRequest {
  name: string;
  algorithmType: AlgorithmType;
  parameters: {
    // SA params
    initialTemperature: number;
    minTemperature: number;
    coolingRate: number;
    maxIterationsSA: number;
    // TS params
    tabuListSize: number;
    maxIterationsTS: number;
    // Hybrid params
    switchThreshold: number;
  };
  filters?: {
    prodiIds?: string[];
    classType?: ClassType;
  };
}

interface StartOptimizationResponse {
  id: string;
  status: OptimizationStatus;
  message: string;
}

// GET /api/optimization-results/:id
interface GetOptimizationResponse {
  id: string;
  name: string;
  algorithmType: AlgorithmType;
  parameters: object;
  initialCost: number;
  finalCost: number;
  improvement: number;
  hardViolations: number;
  softViolations: number;
  executionTime: number;
  iterations: number;
  status: OptimizationStatus;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

// GET /api/optimization-results/:id/iterations
interface GetIterationsResponse {
  data: OptimizationIteration[];
}

// POST /api/optimization-results/:id/apply
interface ApplyOptimizationRequest {
  replaceExisting: boolean; // true = replace, false = merge
}

// POST /api/optimization-results/:id/cancel
// No body required
```

### 7.2 WebSocket Protocol

```typescript
// Client → Server
interface ClientEvents {
  'join:optimization': (optimizationId: string) => void;
  'leave:optimization': (optimizationId: string) => void;
  'cancel:optimization': (optimizationId: string) => void;
}

// Server → Client
interface ServerEvents {
  'optimization:progress': (data: {
    optimizationId: string;
    iteration: number;
    totalIterations: number;
    progress: number; // 0-100
    currentCost: number;
    temperature?: number; // SA only
    hardViolations: number;
    softViolations: number;
    phase: 'SA' | 'TS' | 'HYBRID';
    estimatedTimeRemaining: number; // seconds
  }) => void;
  
  'optimization:completed': (data: {
    optimizationId: string;
    finalCost: number;
    hardViolations: number;
    softViolations: number;
    executionTime: number;
    improvement: number;
  }) => void;
  
  'optimization:error': (data: {
    optimizationId: string;
    error: string;
    iteration: number;
  }) => void;
  
  'optimization:cancelled': (data: {
    optimizationId: string;
    iteration: number;
  }) => void;
}
```

---

## 8. Worker Algorithm Implementation

### 8.1 Project Structure

```
worker/
├── src/
│   ├── main.ts                           # Entry, HTTP server
│   ├── config/
│   │   └── optimization.config.ts        # Default params
│   ├── algorithm/
│   │   ├── hybrid-optimizer.ts           # Main orchestrator
│   │   ├── simulated-annealing.ts        # SA implementation
│   │   ├── tabu-search.ts                # TS implementation
│   │   ├── solution.ts                   # Solution class
│   │   └── fitness.ts                    # Fitness calculator
│   ├── constraints/
│   │   ├── hard-constraint-checker.ts    # HC-01 to HC-06
│   │   └── soft-constraint-checker.ts    # SC-01 to SC-05
│   ├── database/
│   │   └── db.ts                         # Prisma client
│   ├── websocket/
│   │   └── progress-emitter.ts           # Socket.io client
│   └── types/
│       ├── optimization.types.ts
│       └── schedule.types.ts
├── package.json
└── tsconfig.json
```

### 8.2 Core Algorithm Code

```typescript
// src/algorithm/hybrid-optimizer.ts

import { SimulatedAnnealing } from './simulated-annealing';
import { TabuSearch } from './tabu-search';
import { Solution } from './solution';
import { ProgressEmitter } from '../websocket/progress-emitter';

export class HybridOptimizer {
  private sa: SimulatedAnnealing;
  private ts: TabuSearch;
  private emitter: ProgressEmitter;
  private optimizationId: string;
  
  constructor(
    config: HybridConfig,
    data: OptimizationData,
    optimizationId: string,
    emitter: ProgressEmitter
  ) {
    this.optimizationId = optimizationId;
    this.emitter = emitter;
    
    this.sa = new SimulatedAnnealing(config.sa, data);
    this.ts = new TabuSearch(config.ts, data);
  }
  
  async optimize(): Promise<OptimizationResult> {
    const startTime = Date.now();
    
    // Phase 1: Simulated Annealing
    console.log('Phase 1: Simulated Annealing');
    let currentSolution = await this.runSA();
    
    // Check if we should switch to TS
    if (this.shouldSwitchToTS(currentSolution)) {
      // Phase 2: Tabu Search
      console.log('Phase 2: Tabu Search');
      currentSolution = await this.runTS(currentSolution);
    }
    
    const executionTime = Date.now() - startTime;
    
    return {
      solution: currentSolution,
      executionTime,
      iterations: this.sa.iterations + this.ts.iterations,
    };
  }
  
  private async runSA(): Promise<Solution> {
    let currentSolution = Solution.generateInitial();
    let bestSolution = currentSolution.clone();
    
    while (this.sa.temperature > this.sa.minTemp) {
      const neighbor = currentSolution.getRandomNeighbor();
      const delta = neighbor.fitness - currentSolution.fitness;
      
      if (delta < 0 || Math.random() < Math.exp(-delta / this.sa.temperature)) {
        currentSolution = neighbor;
        
        if (currentSolution.fitness < bestSolution.fitness) {
          bestSolution = currentSolution.clone();
        }
      }
      
      this.sa.temperature *= this.sa.coolingRate;
      this.sa.iterations++;
      
      // Emit progress every 100 iterations
      if (this.sa.iterations % 100 === 0) {
        await this.emitter.emitProgress({
          optimizationId: this.optimizationId,
          iteration: this.sa.iterations,
          totalIterations: this.sa.maxIterations,
          progress: (this.sa.iterations / this.sa.maxIterations) * 50, // First 50%
          currentCost: currentSolution.fitness,
          temperature: this.sa.temperature,
          hardViolations: currentSolution.hardViolations,
          softViolations: currentSolution.softViolations,
          phase: 'SA',
        });
      }
    }
    
    return bestSolution;
  }
  
  private async runTS(initialSolution: Solution): Promise<Solution> {
    return this.ts.optimize(initialSolution, async (progress) => {
      await this.emitter.emitProgress({
        ...progress,
        optimizationId: this.optimizationId,
        progress: 50 + (progress.iteration / progress.totalIterations) * 50, // Last 50%
        phase: 'TS',
      });
    });
  }
  
  private shouldSwitchToTS(solution: Solution): boolean {
    // Switch if SA has converged but still has room for improvement
    return solution.softViolations > 0 || solution.fitness > 0;
  }
}
```

### 8.3 Constraint Checking

```typescript
// src/constraints/hard-constraint-checker.ts

export class HardConstraintChecker {
  constructor(private data: OptimizationData) {}
  
  checkAll(solution: ScheduleSolution): HardConstraintViolation[] {
    const violations: HardConstraintViolation[] = [];
    
    for (const entry of solution.entries) {
      // HC-01: Research Day
      if (this.isResearchDay(entry.lecturerId, entry.day)) {
        violations.push({
          type: 'RESEARCH_DAY',
          entry,
          message: `Dosen ${entry.lecturerId} tidak dapat mengajar pada hari riset`,
        });
      }
      
      // HC-02: Room Capacity
      const course = this.data.courses.find(c => c.id === entry.courseId);
      const room = this.data.rooms.find(r => r.id === entry.roomId);
      if (course && room && course.peserta > room.capacity) {
        violations.push({
          type: 'ROOM_CAPACITY',
          entry,
          message: `Kapasitas ruang ${room.code} (${room.capacity}) tidak mencukupi untuk ${course.peserta} mahasiswa`,
        });
      }
      
      // HC-03: Lecturer Conflict
      const lecturerConflicts = solution.entries.filter(e => 
        e.lecturerId === entry.lecturerId &&
        e.day === entry.day &&
        e.id !== entry.id &&
        this.hasTimeOverlap(e, entry)
      );
      if (lecturerConflicts.length > 0) {
        violations.push({
          type: 'LECTURER_CONFLICT',
          entry,
          conflicts: lecturerConflicts,
          message: `Dosen bentrok dengan ${lecturerConflicts.length} jadwal lain`,
        });
      }
      
      // HC-04: Room Conflict
      const roomConflicts = solution.entries.filter(e => 
        e.roomId === entry.roomId &&
        e.day === entry.day &&
        e.id !== entry.id &&
        this.hasTimeOverlap(e, entry)
      );
      if (roomConflicts.length > 0) {
        violations.push({
          type: 'ROOM_CONFLICT',
          entry,
          conflicts: roomConflicts,
          message: `Ruang bentrok dengan ${roomConflicts.length} jadwal lain`,
        });
      }
      
      // HC-05: Transit Time
      const transitViolations = this.checkTransitTime(entry, solution);
      violations.push(...transitViolations);
      
      // HC-06: Room Type
      if (course?.shouldOnTheLab && room?.type !== 'LAB_MULTIMEDIA') {
        violations.push({
          type: 'ROOM_TYPE',
          entry,
          message: `Mata kuliah praktikum harus di ruang laboratorium`,
        });
      }
    }
    
    return violations;
  }
  
  private isResearchDay(lecturerId: string, day: DayOfWeek): boolean {
    return this.data.researchDays.some(
      rd => rd.lecturerId === lecturerId && rd.day === day
    );
  }
  
  private hasTimeOverlap(e1: ScheduleEntry, e2: ScheduleEntry): boolean {
    return e1.startSlot < e2.startSlot + e2.duration &&
           e1.startSlot + e1.duration > e2.startSlot;
  }
  
  private checkTransitTime(
    entry: ScheduleEntry, 
    solution: ScheduleSolution
  ): HardConstraintViolation[] {
    const violations: HardConstraintViolation[] = [];
    const lecturer = this.data.lecturers.find(l => l.id === entry.lecturerId);
    
    if (!lecturer || lecturer.transitTime === 0) return violations;
    
    // Convert transit time to slots (50 minutes per slot)
    const transitSlots = Math.ceil(lecturer.transitTime / 50);
    
    const sameDayEntries = solution.entries.filter(e => 
      e.lecturerId === entry.lecturerId &&
      e.day === entry.day &&
      e.id !== entry.id
    );
    
    for (const other of sameDayEntries) {
      const gap = Math.abs(entry.startSlot - (other.startSlot + other.duration));
      if (gap < transitSlots && gap > 0) {
        violations.push({
          type: 'TRANSIT_TIME',
          entry,
          message: `Waktu transit ${lecturer.transitTime} menit tidak terpenuhi`,
        });
      }
    }
    
    return violations;
  }
}
```

---

## 9. Monorepo Configuration

### 9.1 Root Configuration

```json
// package.json (root)
{
  "name": "uisi-scheduling-system",
  "private": true,
  "packageManager": "bun@1.1.38",
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev --parallel",
    "lint": "turbo run lint",
    "test": "turbo run test",
    "db:generate": "turbo run db:generate",
    "db:migrate": "turbo run db:migrate",
    "db:studio": "turbo run db:studio",
    "docker:up": "docker-compose up -d",
    "docker:down": "docker-compose down",
    "docker:build": "docker-compose build",
    "clean": "turbo run clean && rm -rf node_modules"
  },
  "devDependencies": {
    "turbo": "^2.3.3",
    "@types/node": "^20.10.0",
    "typescript": "^5.3.3"
  }
}
```

```json
// turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env.*local"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build", "^db:generate"],
      "outputs": [
        "dist/**",
        ".next/**",
        "!.next/cache/**"
      ]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "outputs": []
    },
    "test": {
      "dependsOn": ["build"],
      "outputs": ["coverage/**"]
    },
    "db:generate": {
      "outputs": [
        "prisma/client/**",
        "node_modules/.prisma/client/**"
      ]
    },
    "db:migrate": {
      "cache": false
    },
    "db:studio": {
      "cache": false,
      "persistent": true
    },
    "clean": {
      "cache": false
    }
  }
}
```

### 9.2 Workspace Packages

```json
// packages/database/package.json
{
  "name": "@uisi/database",
  "version": "1.0.0",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsc && prisma generate",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:studio": "prisma studio",
    "db:seed": "tsx prisma/seed.ts",
    "clean": "rm -rf dist node_modules"
  },
  "dependencies": {
    "@prisma/client": "^5.7.0"
  },
  "devDependencies": {
    "prisma": "^5.7.0",
    "tsx": "^4.7.0",
    "typescript": "^5.3.3"
  }
}
```

```json
// packages/types/package.json
{
  "name": "@uisi/types",
  "version": "1.0.0",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "clean": "rm -rf dist node_modules"
  },
  "devDependencies": {
    "typescript": "^5.3.3"
  }
}
```

### 9.3 Application Packages

```json
// apps/api/package.json
{
  "name": "@uisi/api",
  "version": "1.0.0",
  "scripts": {
    "build": "nest build",
    "dev": "nest start --watch",
    "start": "node dist/main",
    "lint": "eslint \"{src,apps,libs,test}/**/*.ts\" --fix",
    "test": "jest",
    "db:generate": "prisma generate",
    "clean": "rm -rf dist node_modules"
  },
  "dependencies": {
    "@uisi/database": "workspace:*",
    "@uisi/types": "workspace:*",
    "@nestjs/common": "^10.3.0",
    "@nestjs/core": "^10.3.0",
    "@nestjs/platform-express": "^10.3.0",
    "@nestjs/platform-socket.io": "^10.3.0",
    "@nestjs/websockets": "^10.3.0",
    "better-auth": "^0.2.0",
    "class-validator": "^0.14.0",
    "reflect-metadata": "^0.1.13",
    "rxjs": "^7.8.1",
    "socket.io": "^4.7.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.3.0",
    "@nestjs/schematics": "^10.1.0",
    "@nestjs/testing": "^10.3.0",
    "@types/express": "^4.17.21",
    "@types/node": "^20.10.0",
    "typescript": "^5.3.3"
  }
}
```

```json
// apps/worker/package.json
{
  "name": "@uisi/worker",
  "version": "1.0.0",
  "scripts": {
    "build": "tsc",
    "dev": "tsx watch src/main.ts",
    "start": "bun dist/main.js",
    "lint": "eslint \"src/**/*.ts\" --fix",
    "test": "bun test",
    "clean": "rm -rf dist node_modules"
  },
  "dependencies": {
    "@uisi/database": "workspace:*",
    "@uisi/types": "workspace:*",
    "socket.io-client": "^4.7.0"
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "bun-types": "latest",
    "tsx": "^4.7.0",
    "typescript": "^5.3.3"
  }
}
```

```json
// apps/web/package.json
{
  "name": "@uisi/web",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "build": "vinxi build",
    "dev": "vinxi dev",
    "start": "vinxi start",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "clean": "rm -rf dist node_modules .vinxi"
  },
  "dependencies": {
    "@uisi/types": "workspace:*",
    "@tanstack/react-query": "^5.17.0",
    "@tanstack/react-router": "^1.0.0",
    "@tanstack/react-start": "^1.0.0",
    "@tanstack/router-devtools": "^1.0.0",
    "better-auth": "^0.2.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "socket.io-client": "^4.7.0",
    "vinxi": "^0.1.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.43",
    "@types/react-dom": "^18.2.17",
    "@vitejs/plugin-react": "^4.2.1",
    "autoprefixer": "^10.4.16",
    "postcss": "^8.4.32",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.3.3",
    "vite": "^5.0.8"
  }
}
```

---

## 10. Deployment Configuration

### 10.1 Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  nginx:
    image: nginx:alpine
    container_name: uisi-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
      - ./apps/web/dist:/usr/share/nginx/html:ro
    depends_on:
      - api
    networks:
      - uisi-network

  mysql:
    image: mysql:8.0
    container_name: uisi-mysql
    environment:
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
      MYSQL_DATABASE: uisi_scheduling
      MYSQL_USER: ${DB_USER}
      MYSQL_PASSWORD: ${DB_PASSWORD}
    volumes:
      - mysql_data:/var/lib/mysql
      - ./mysql/init:/docker-entrypoint-initdb.d:ro
    ports:
      - "3306:3306"
    networks:
      - uisi-network
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      timeout: 20s
      retries: 10

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    container_name: uisi-api
    environment:
      NODE_ENV: production
      DATABASE_URL: mysql://${DB_USER}:${DB_PASSWORD}@mysql:3306/uisi_scheduling
      BETTER_AUTH_SECRET: ${BETTER_AUTH_SECRET}
      BETTER_AUTH_URL: ${BETTER_AUTH_URL}
      WORKER_URL: http://worker:4000
      REDIS_URL: redis://redis:6379
    ports:
      - "3000:3000"
    depends_on:
      mysql:
        condition: service_healthy
      redis:
        condition: service_started
    networks:
      - uisi-network
    restart: unless-stopped

  worker:
    build:
      context: .
      dockerfile: apps/worker/Dockerfile
    container_name: uisi-worker
    environment:
      DATABASE_URL: mysql://${DB_USER}:${DB_PASSWORD}@mysql:3306/uisi_scheduling
      API_URL: http://api:3000
      WEBSOCKET_URL: ws://api:3000
    ports:
      - "4000:4000"
    depends_on:
      mysql:
        condition: service_healthy
    networks:
      - uisi-network
    restart: unless-stopped
    deploy:
      resources:
        limits:
          cpus: '1.0'        # Limit CPU untuk SA
          memory: 2G         # Limit memory
        reservations:
          cpus: '0.5'
          memory: 1G

  redis:
    image: redis:7-alpine
    container_name: uisi-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    networks:
      - uisi-network

networks:
  uisi-network:
    driver: bridge

volumes:
  mysql_data:
  redis_data:
```

### 10.2 Nginx Configuration

```nginx
# nginx/nginx.conf
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';
    
    access_log /var/log/nginx/access.log main;
    
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    
    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml application/json application/javascript 
               application/rss+xml application/atom+xml image/svg+xml;

    upstream api {
        server api:3000;
    }

    upstream worker {
        server worker:4000;
    }

    # HTTP to HTTPS redirect
    server {
        listen 80;
        server_name scheduling.uisi.ac.id;
        return 301 https://$server_name$request_uri;
    }

    # HTTPS Server
    server {
        listen 443 ssl http2;
        server_name scheduling.uisi.ac.id;
        
        # SSL Configuration
        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5;
        ssl_prefer_server_ciphers on;
        
        # Security headers
        add_header X-Frame-Options "SAMEORIGIN" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        
        # Frontend static files
        location / {
            root /usr/share/nginx/html;
            try_files $uri $uri/ /index.html;
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
        
        # API proxy
        location /api {
            proxy_pass http://api;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            
            # Timeout for long optimization requests
            proxy_connect_timeout 600s;
            proxy_send_timeout 600s;
            proxy_read_timeout 600s;
        }
        
        # WebSocket proxy
        location /socket.io {
            proxy_pass http://api;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            
            # WebSocket specific timeouts
            proxy_connect_timeout 7d;
            proxy_send_timeout 7d;
            proxy_read_timeout 7d;
        }
        
        # Worker API (internal only)
        location /worker {
            allow 172.16.0.0/12;
            deny all;
            proxy_pass http://worker;
        }
    }
}
```

### 10.3 Environment Variables

```bash
# .env.example

# Database
DB_ROOT_PASSWORD=your_secure_root_password
DB_USER=uisi_user
DB_PASSWORD=your_secure_password
DATABASE_URL=mysql://uisi_user:password@localhost:3306/uisi_scheduling

# Better Auth
BETTER_AUTH_SECRET=your-secret-key-min-32-characters-long
BETTER_AUTH_URL=http://localhost:3000

# API
API_PORT=3000
API_URL=http://localhost:3000
JWT_SECRET=your-jwt-secret-key

# Worker
WORKER_PORT=4000
WORKER_URL=http://localhost:4000
WEBSOCKET_URL=ws://localhost:3000

# Frontend
WEB_PORT=3001
VITE_API_URL=http://localhost:3000
VITE_WEBSOCKET_URL=ws://localhost:3000

# Redis
REDIS_URL=redis://localhost:6379

# Optimization Worker Limits
WORKER_CPU_LIMIT=1.0
WORKER_MEMORY_LIMIT=2G

# Feature Flags
ENABLE_REGISTRATION=false
ENABLE_OAUTH=false
```

---

## 11. Development Workflow

### 11.1 Getting Started

```bash
# 1. Clone repository
git clone https://github.com/uisi/sijaku.git
cd sijaku

# 2. Install dependencies
bun install

# 3. Setup environment
cp .env.example .env
# Edit .env with your configuration

# 4. Start database
docker-compose up -d mysql redis

# 5. Run database migrations
bun run db:migrate

# 6. Seed initial data (optional)
bun run db:seed

# 7. Start development servers
bun run dev
```

### 11.2 Development Commands

```bash
# Run all services in development mode
bun run dev

# Run specific service
bun run dev --filter=@uisi/api
bun run dev --filter=@uisi/web
bun run dev --filter=@uisi/worker

# Build all packages
bun run build

# Run tests
bun run test

# Database operations
bun run db:generate   # Generate Prisma client
bun run db:migrate    # Run migrations
bun run db:studio     # Open Prisma Studio

# Docker operations
bun run docker:up     # Start all services
bun run docker:down   # Stop all services
bun run docker:build  # Rebuild containers

# Clean everything
bun run clean
```

### 11.3 Git Workflow

```
main
 ├── develop
 │   ├── feature/KF-03-lecturer-crud
 │   ├── feature/KF-10-optimization-module
 │   └── feature/KF-12-realtime-monitor
 │
 └── hotfix/constraint-checking
```

**Branch Naming:**
- `feature/KF-{number}-{description}` - New features
- `bugfix/{description}` - Bug fixes
- `hotfix/{description}` - Critical fixes
- `refactor/{description}` - Code refactoring

**Commit Convention:**
```
feat(KF-03): add lecturer CRUD endpoints
fix(KF-09): resolve room conflict detection
docs: update API documentation
refactor: optimize database queries
test(KF-10): add optimization algorithm tests
```

---

## 12. Quality Assurance

### 12.1 Testing Strategy

```
Test Pyramid:
                    ┌─────────┐
                    │   E2E   │  (5%)  - Critical paths
                    │ (Cypress)│
                   ┌┴─────────┴┐
                   │ Integration│ (15%) - API + Worker
                   │   (Jest)   │
                  ┌┴────────────┴┐
                  │    Unit       │ (80%) - Business logic
                  │  (Jest/Vitest)│
                  └───────────────┘
```

**Test Coverage Targets:**
- API: >80% coverage
- Worker: >90% coverage (algorithm critical)
- Frontend: >70% coverage

### 12.2 Code Quality Tools

```json
// Quality stack
{
  "linting": {
    "api": "ESLint + @nestjs/eslint-plugin",
    "web": "ESLint + @tanstack/eslint-plugin",
    "worker": "Biome (faster for Bun)"
  },
  "formatting": {
    "all": "Prettier"
  },
  "typeChecking": {
    "all": "TypeScript strict mode"
  },
  "preCommit": {
    "tool": "Husky + lint-staged",
    "hooks": ["lint", "typecheck", "test:staged"]
  }
}
```

### 12.3 Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| **API Response** | <200ms (p95) | KNF-01 |
| **Page Load** | <2s (First Contentful Paint) | KNF-01 |
| **Optimization Progress** | <1s latency | KF-12 |
| **SA Convergence** | <5 menit (100 MK) | KNF-07 |
| **Database Query** | <50ms (p95) | KNF-07 |

---

## 13. Security Considerations

### 13.1 Authentication & Authorization

```typescript
// Better Auth configuration
export const authConfig = {
  // Session management
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24,     // Update every 24h
  },
  
  // Password policy
  password: {
    minLength: 8,
    maxLength: 128,
    requireNumbers: true,
    requireSpecialChars: true,
    requireUppercase: true,
  },
  
  // Rate limiting
  rateLimit: {
    window: 60 * 1000, // 1 minute
    max: 5,            // 5 attempts
  },
  
  // Role-based access
  roles: ['ADMIN', 'SUPER_ADMIN'],
};
```

### 13.2 Data Protection

```typescript
// Sensitive data handling
class DataProtection {
  // Encrypt sensitive fields
  static encryptPII(data: string): string {
    return crypto.aes256Encrypt(data, process.env.ENCRYPTION_KEY);
  }
  
  // Mask data for logs
  static maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    return `${local.charAt(0)}***@${domain}`;
  }
  
  // Sanitize exports
  static sanitizeExport(data: any[]): any[] {
    return data.map(item => ({
      ...item,
      createdBy: undefined,
      updatedBy: undefined,
    }));
  }
}
```

### 13.3 Input Validation

```typescript
// Validation decorators (NestJS)
export class CreateLecturerDto {
  @IsString()
  @Length(2, 20)
  @Matches(/^[A-Z0-9]+$/)
  code: string;
  
  @IsString()
  @Length(3, 255)
  name: string;
  
  @IsUUID()
  prodiId: string;
  
  @IsInt()
  @Min(0)
  @Max(120)
  @IsOptional()
  transitTime?: number;
  
  @IsInt()
  @Min(1)
  @Max(11)
  @IsOptional()
  maxDailyPeriods?: number;
}
```

---

## 14. Monitoring & Logging

### 14.1 Application Monitoring

```typescript
// Logging configuration
export const loggerConfig = {
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: 'json',
  transports: [
    'console',
    'file:logs/app.log',
    'file:logs/error.log',
  ],
};

// Metrics collection
export const metrics = {
  // Performance
  httpRequestDuration: new Histogram('http_request_duration_ms'),
  dbQueryDuration: new Histogram('db_query_duration_ms'),
  
  // Business
  optimizationCount: new Counter('optimization_total'),
  optimizationDuration: new Histogram('optimization_duration_seconds'),
  constraintViolations: new Counter('constraint_violations_total'),
  
  // System
  cpuUsage: new Gauge('cpu_usage_percent'),
  memoryUsage: new Gauge('memory_usage_bytes'),
};
```

### 14.2 Health Checks

```typescript
// Health check endpoints
@Controller('health')
export class HealthController {
  @Get()
  async check(): Promise<HealthCheckResult> {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      checks: {
        database: await this.checkDatabase(),
        redis: await this.checkRedis(),
        worker: await this.checkWorker(),
        diskSpace: await this.checkDiskSpace(),
      },
    };
  }
}
```

---

## 15. Appendix

### 15.1 Glossary

| Term | Definition |
|------|-----------|
| **SA** | Simulated Annealing - Algoritma optimasi metaheuristik |
| **TS** | Tabu Search - Algoritma optimasi metaheuristik dengan memory |
| **HC** | Hard Constraint - Constraint yang tidak boleh dilanggar |
| **SC** | Soft Constraint - Constraint yang dihindari tapi bisa dilanggar |
| **MK** | Mata Kuliah - Course/Subject |
| **SKS** | Satuan Kredit Semester - Credit hours |
| **Slot** | Unit waktu (50 menit) untuk penjadwalan |
| **Fitness** | Nilai kualitas solusi (semakin kecil semakin baik) |

### 15.2 References

1. **TanStack Start**: https://tanstack.com/start
2. **Better Auth**: https://better-auth.com
3. **Prisma**: https://prisma.io
4. **NestJS**: https://nestjs.com
5. **shadcn/ui**: https://ui.shadcn.com
6. **Simulated Annealing**: Kirkpatrick, S., et al. (1983)
7. **Tabu Search**: Glover, F. (1986)

### 15.3 Change Log

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-01-15 | Initial PRD |
| 1.1.0 | 2024-01-20 | Added Hybrid Algorithm (SA+TS) |
| 1.2.0 | 2024-01-25 | Updated Database Schema with Better Auth |

---

## 16. Kesimpulan

PRD ini mendokumentasikan sistem penjadwalan kuliah UISI dengan spesifikasi lengkap:

### ✅ **Fitur Utama:**
- **20 Kebutuhan Fungsional** (KF-01 sampai KF-20)
- **10 Kebutuhan Non-Fungsional** (KNF-01 sampai KNF-10)
- **6 Hard Constraints** + **5 Soft Constraints**
- **Algoritma Hybrid SA+TS** untuk optimasi
- **Real-time monitoring** dengan WebSocket
- **Drag-drop manual editing**

### ✅ **Arsitektur Modern:**
- **Monorepo Turborepo** dengan Bun workspaces
- **API + Worker terpisah** untuk resource isolation
- **Better Auth** untuk autentikasi lengkap
- **Prisma + MySQL** untuk database type-safe
- **TanStack Start + shadcn/ui** untuk frontend

### ✅ **Database Lengkap:**
- **20 Tabel** (4 Better Auth + 16 Custom)
- **Audit trail** (createdBy/updatedBy)
- **Preferensi dosen** (Research Day, Preferred Time)
- **Optimization tracking** per iterasi

### ✅ **Deployment Ready:**
- **Docker Compose** untuk single VPS
- **Nginx reverse proxy** dengan SSL
- **Resource limits** untuk worker CPU/memory
- **Health checks** dan monitoring

---

**Document Version**: 1.2.0  
**Last Updated**: 2024-01-25  
**Status**: Ready for Development
