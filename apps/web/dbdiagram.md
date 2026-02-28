// ============================================================================
// DB DIAGRAM - SISTEM UCTP (University Course Timetabling Problem)
// Better Auth + Prisma + MySQL
// ============================================================================
// Copy seluruh isi file ini ke: https://dbdiagram.io/d
// ============================================================================

// =============================================================================
// ENUM DEFINITIONS
// =============================================================================

Enum CourseJenis {
  WAJIB
  PILIHAN
}

Enum ClassType {
  PAGI
  SORE
}

Enum RoomType {
  THEORY
  LAB_MULTIMEDIA
}

Enum DayOfWeek {
  SENIN
  SELASA
  RABU
  KAMIS
  JUMAT
  SABTU
  MINGGU
}

Enum PreferenceLevel {
  HIGH
  MEDIUM
  LOW
}

Enum LecturerType {
  PRIMARY_1
  PRIMARY_2
  EXTERNAL_1
  EXTERNAL_2
}

Enum AlgorithmType {
  SA    // Simulated Annealing
  TS    // Tabu Search
  HYBRID // SA + TS Hybrid
}

Enum OptimizationStatus {
  RUNNING
  COMPLETED
  FAILED
  CANCELLED
}

// =============================================================================
// BETTER AUTH CORE TABLES
// =============================================================================

Table users {
  id varchar(36) [primary key]
  name varchar(255) [not null]
  email varchar(255) [not null, unique]
  email_verified boolean [not null, default: false]
  image text
  role varchar(50) [not null, default: 'user']
  banned boolean [not null, default: false]
  ban_reason text
  ban_expires datetime
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  
  indexes {
    (email) [unique]
  }
  
  note: 'Tabel utama Better Auth untuk menyimpan data pengguna'
}

Table sessions {
  id varchar(36) [primary key]
  user_id varchar(36) [not null]
  token varchar(255) [not null, unique]
  expires_at datetime [not null]
  ip_address varchar(255)
  user_agent text
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  
  indexes {
    (user_id)
    (token) [unique]
  }
  
  note: 'Tabel Better Auth untuk menyimpan session pengguna'
}

Table accounts {
  id varchar(36) [primary key]
  user_id varchar(36) [not null]
  account_id varchar(255) [not null]
  provider_id varchar(255) [not null]
  access_token text
  refresh_token text
  access_token_expires_at datetime
  refresh_token_expires_at datetime
  scope text
  id_token text
  password varchar(255)
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  
  indexes {
    (user_id)
  }
  
  note: 'Tabel Better Auth untuk menyimpan akun OAuth dan kredensial'
}

Table verifications {
  id varchar(36) [primary key]
  identifier varchar(255) [not null]
  value varchar(255) [not null]
  expires_at datetime [not null]
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  
  indexes {
    (identifier)
  }
  
  note: 'Tabel Better Auth untuk verifikasi email dan OTP'
}

// =============================================================================
// MASTER DATA TABLES
// =============================================================================

Table program_studi {
  id varchar(36) [primary key]
  code varchar(10) [not null, unique]
  name varchar(255) [not null]
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  created_by varchar(36)
  updated_by varchar(36)
  
  indexes {
    (code) [unique]
  }
  
  note: 'Master data program studi'
}

Table courses {
  id varchar(36) [primary key]
  prodi_id varchar(36) [not null]
  kelas varchar(20) [not null]
  code varchar(20) [not null]
  name varchar(255) [not null]
  sks int [not null]
  jenis CourseJenis [not null, default: 'WAJIB']
  peserta int [not null]
  class_type ClassType [not null, default: 'PAGI']
  should_on_the_lab boolean [not null, default: false]
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  created_by varchar(36)
  updated_by varchar(36)
  
  indexes {
    (code)
    (prodi_id)
    (class_type)
    (should_on_the_lab)
  }
  
  note: 'Master data mata kuliah'
}

Table lecturers {
  id varchar(36) [primary key]
  code varchar(20) [not null, unique]
  name varchar(255) [not null]
  prodi_id varchar(36) [not null]
  transit_time int [not null, default: 0]
  max_daily_periods int [not null, default: 8]
  preferred_room varchar(255)
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  created_by varchar(36)
  updated_by varchar(36)
  
  indexes {
    (code) [unique]
    (prodi_id)
  }
  
  note: 'Master data dosen/pengajar'
}

Table rooms {
  id varchar(36) [primary key]
  code varchar(20) [not null, unique]
  name varchar(255) [not null]
  type RoomType [not null, default: 'THEORY']
  capacity int [not null]
  is_active boolean [not null, default: true]
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  created_by varchar(36)
  updated_by varchar(36)
  
  indexes {
    (code) [unique]
    (type)
    (capacity)
  }
  
  note: 'Master data ruangan kelas dan laboratorium'
}

// =============================================================================
// PREFERENCES & CONSTRAINTS TABLES
// =============================================================================

Table lecturer_research_days {
  id varchar(36) [primary key]
  lecturer_id varchar(36) [not null]
  day DayOfWeek [not null]
  created_at datetime [not null, default: `now()`]
  
  indexes {
    (lecturer_id)
    (day)
  }
  
  note: 'Hari riset/batasan mengajar dosen'
}

Table lecturer_preferred_times {
  id varchar(36) [primary key]
  lecturer_id varchar(36) [not null]
  day DayOfWeek [not null]
  start_time time [not null]
  end_time time [not null]
  preference_level PreferenceLevel [not null, default: 'HIGH']
  created_at datetime [not null, default: `now()`]
  
  indexes {
    (lecturer_id)
    (day)
  }
  
  note: 'Preferensi waktu mengajar dosen'
}

// =============================================================================
// JUNCTION TABLES (MANY-TO-MANY)
// =============================================================================

Table course_lecturers {
  id varchar(36) [primary key]
  course_id varchar(36) [not null]
  lecturer_id varchar(36) [not null]
  lecturer_type LecturerType [not null]
  created_at datetime [not null, default: `now()`]
  
  indexes {
    (course_id)
    (lecturer_id)
    (course_id, lecturer_id, lecturer_type) [unique]
  }
  
  note: 'Relasi many-to-many antara Course dan Lecturer'
}

Table course_rooms {
  id varchar(36) [primary key]
  course_id varchar(36) [not null]
  room_id varchar(36) [not null]
  priority int [not null, default: 1]
  created_at datetime [not null, default: `now()`]
  
  indexes {
    (course_id)
    (room_id)
    (course_id, room_id) [unique]
  }
  
  note: 'Relasi many-to-many antara Course dan Room (preferensi ruangan)'
}

// =============================================================================
// SCHEDULE & OPTIMIZATION TABLES
// =============================================================================

Table schedule_entries {
  id varchar(36) [primary key]
  course_id varchar(36) [not null]
  lecturer_id varchar(36) [not null]
  room_id varchar(36) [not null]
  day DayOfWeek [not null]
  start_time time [not null]
  end_time time [not null]
  is_optimized boolean [not null, default: true]
  is_manual_edit boolean [not null, default: false]
  optimization_id varchar(36)
  conflict_info json
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  created_by varchar(36)
  updated_by varchar(36)
  
  indexes {
    (course_id)
    (lecturer_id)
    (room_id)
    (day)
    (optimization_id)
    (is_optimized)
    (day, start_time, end_time)
  }
  
  note: 'Entry jadwal kuliah yang sudah diassign'
}

Table optimization_results {
  id varchar(36) [primary key]
  user_id varchar(36) [not null]
  name varchar(255) [not null]
  algorithm_type AlgorithmType [not null, default: 'HYBRID']
  parameters json [not null]
  initial_cost decimal(10,4)
  final_cost decimal(10,4)
  improvement decimal(5,2)
  hard_violations int [not null, default: 0]
  soft_violations int [not null, default: 0]
  execution_time int
  iterations int
  status OptimizationStatus [not null, default: 'RUNNING']
  error_message text
  applied_to_schedule boolean [not null, default: false]
  applied_at datetime
  created_at datetime [not null, default: `now()`]
  updated_at datetime [not null, default: `now()`]
  
  indexes {
    (user_id)
    (status)
    (algorithm_type)
    (applied_to_schedule)
  }
  
  note: 'Hasil dan konfigurasi optimasi jadwal'
}

Table optimization_iterations {
  id varchar(36) [primary key]
  optimization_id varchar(36) [not null]
  iteration int [not null]
  cost decimal(10,4) [not null]
  temperature decimal(10,4)
  hard_violations int [not null, default: 0]
  soft_violations int [not null, default: 0]
  tabu_hits int [not null, default: 0]
  accepted_move boolean
  move_type varchar(50)
  created_at datetime [not null, default: `now()`]
  
  indexes {
    (optimization_id)
    (optimization_id, iteration) [unique]
  }
  
  note: 'Data per iterasi selama proses optimasi (untuk visualisasi chart)'
}

// =============================================================================
// RELATIONSHIPS
// =============================================================================

// Better Auth Relations
Ref: sessions.user_id > users.id [delete: cascade]
Ref: accounts.user_id > users.id [delete: cascade]

// Master Data Relations
Ref: program_studi.created_by > users.id
Ref: program_studi.updated_by > users.id
Ref: courses.prodi_id > program_studi.id [delete: cascade]
Ref: courses.created_by > users.id
Ref: courses.updated_by > users.id
Ref: lecturers.prodi_id > program_studi.id [delete: cascade]
Ref: lecturers.created_by > users.id
Ref: lecturers.updated_by > users.id
Ref: rooms.created_by > users.id
Ref: rooms.updated_by > users.id

// Preferences & Constraints Relations
Ref: lecturer_research_days.lecturer_id > lecturers.id [delete: cascade]
Ref: lecturer_preferred_times.lecturer_id > lecturers.id [delete: cascade]

// Junction Tables Relations
Ref: course_lecturers.course_id > courses.id [delete: cascade]
Ref: course_lecturers.lecturer_id > lecturers.id [delete: cascade]
Ref: course_rooms.course_id > courses.id [delete: cascade]
Ref: course_rooms.room_id > rooms.id [delete: cascade]

// Schedule Relations
Ref: schedule_entries.course_id > courses.id [delete: cascade]
Ref: schedule_entries.lecturer_id > lecturers.id [delete: cascade]
Ref: schedule_entries.room_id > rooms.id [delete: cascade]
Ref: schedule_entries.optimization_id > optimization_results.id
Ref: schedule_entries.created_by > users.id
Ref: schedule_entries.updated_by > users.id

// Optimization Relations
Ref: optimization_results.user_id > users.id [delete: cascade]
Ref: optimization_iterations.optimization_id > optimization_results.id [delete: cascade]

// =============================================================================
// TABLE GROUPS (FOR ORGANIZATION)
// =============================================================================

TableGroup better_auth {
  users
  sessions
  accounts
  verifications
}

TableGroup master_data {
  program_studi
  courses
  lecturers
  rooms
}

TableGroup preferences {
  lecturer_research_days
  lecturer_preferred_times
  course_lecturers
  course_rooms
}

TableGroup scheduling {
  schedule_entries
  optimization_results
  optimization_iterations
}

// =============================================================================
// NOTES
// =============================================================================

Note better_auth {
  'Better Auth Core Tables
   - Menggunakan Better Auth Framework
   - User: role (admin/user), banned status
   - Session: Token-based authentication
   - Account: OAuth providers support
   - Verification: Email/OTP verification'
}

Note master_data {
  'Master Data Tables
   - Program Studi: Data program studi
   - Course: Mata kuliah dengan SKS, jenis, peserta
   - Lecturer: Dosen dengan preferensi dan batasan
   - Room: Ruangan teori dan laboratorium
   - Semua tabel memiliki audit trail (created_by, updated_by)'
}

Note preferences {
  'Preferences & Constraints
   - Research Days: Hari libur/tidak bisa mengajar
   - Preferred Times: Preferensi slot waktu mengajar
   - Course-Lecturer: Relasi MK dengan dosen (1-4 dosen)
   - Course-Room: Preferensi ruangan per MK'
}

Note scheduling {
  'Schedule & Optimization
   - Schedule Entry: Jadwal final (dari optimasi/manual)
   - Optimization Result: Hasil algoritma SA+TS
   - Optimization Iteration: Data per iterasi untuk chart
   - Support drag-drop reschedule manual'
}

// =============================================================================
// STATISTICS
// =============================================================================

Note stats {
  'TOTAL TABLES: 20
   - Better Auth: 4 tables
   - Master Data: 4 tables
   - Preferences: 4 tables
   - Scheduling: 3 tables
   
   TOTAL RELATIONSHIPS: 25
   TOTAL INDEXES: 30+
   
   Database: MySQL
   ORM: Prisma
   Auth: Better Auth'
}
