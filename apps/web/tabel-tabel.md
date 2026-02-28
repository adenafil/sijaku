# Desain Database Sistem UCTP
## Bab 3 - Perancangan Sistem Penjadwalan Kuliah Universitas

### 3.x Perancangan Database

#### 3.x.1 Gambaran Umum Database

Sistem University Course Timetabling Problem (UCTP) dirancang dengan menggunakan database **MySQL** sebagai penyimpanan data utama. Database ini terintegrasi dengan framework otentikasi **Better Auth** untuk manajemen pengguna dan **Prisma ORM** untuk operasi database. 

Database dirancang untuk mendukung:
- Manajemen pengguna dengan role-based access control (RBAC)
- Manajemen data master: Program Studi, Mata Kuliah, Dosen, dan Ruangan
- Penyimpanan preferensi dan batasan dosen (research day, preferensi waktu)
- Penyimpanan jadwal kuliah dengan dukungan reschedule manual
- Penyimpanan hasil dan riwayat optimasi algoritma (Simulated Annealing + Tabu Search)
- Audit trail dan monitoring sistem

#### 3.x.2 Diagram Relasi Entitas (ERD)

```
+-----------------------------------------------------------------------------------------+
|                              BETTER AUTH CORE TABLES                                    |
+-----------------------------------------------------------------------------------------+
|                                                                                         |
|  +-----------+       +-----------+       +-----------+       +--------------+          |
|  |   User    |<----->|  Session  |       |  Account  |       | Verification |          |
|  +-----+-----+       +-----------+       +-----------+       +--------------+          |
|        |                                                                                |
|        | 1:N                                                                            |
|        v                                                                                |
|  +-----------+                                                                          |
|  |   User    | (Extended via Prisma Relation Fields)                                    |
|  +-----------+                                                                          |
|                                                                                         |
+-----------------------------------------------------------------------------------------+
                                         |
                                         | userId (relasi ke tabel custom)
                                         v
+-----------------------------------------------------------------------------------------+
|                              UCTP CUSTOM TABLES                                         |
+-----------------------------------------------------------------------------------------+
|                                                                                         |
|  +-----------------+    +-----------------+    +-----------------+                     |
|  |  ProgramStudi   |    |     Course      |    |    Lecturer     |                     |
|  +-----------------+    +-----------------+    +-----------------+                     |
|  | PK: id          |<---| FK: prodiId     |    | PK: id          |                     |
|  | code            |    | PK: id          |    | code            |                     |
|  | name            |    | code            |    | name            |                     |
|  +-----------------+    | name            |    | prodiId         |<------+             |
|                         | sks             |    | transitTime     |       |             |
|                         | jenis           |    | maxDailyPeriods |       |             |
|                         | peserta         |    +-----------------+       |             |
|                         | classType       |            |                 |             |
|                         | shouldOnTheLab  |            | 1:N             | 1:N         |
|                         +-----------------+            v                 v             |
|                                  |              +-----------------+ +----------------+ |
|                                  | M:N          |LecturerResearch | |LecturerPrefer- | |
|                                  v              |      Day        | |    redTime     | |
|                         +-----------------+     +-----------------+ +----------------+ |
|                         |  CourseLecturer |                                    |
|                         |    (Junction)   |                                           |
|                         +-----------------+                                             |
|                         | courseId        |                                             |
|                         | lecturerId      |                                             |
|                         | lecturerType    |                                             |
|                         +-----------------+                                             |
|                                  |                                                      |
|                                  | M:N                                                   |
|                                  v                                                      |
|                         +-----------------+    +-----------------+    +----------------+|
|                         |   CourseRoom    |<---|      Room       |    | Optimization  ||
|                         |    (Junction)   |    +-----------------+    +----------------+|
|                         +-----------------+    | PK: id          |    | PK: id        ||
|                         | courseId        |    | code            |    | userId        ||
|                         | roomId          |    | name            |    | name          ||
|                         +-----------------+    | type            |    | algorithmType ||
|                                                | capacity        |    | parameters    ||
|                                                +-----------------+    | finalCost     ||
|                                                                       | status        ||
|                         +-----------------+                           +-------+-------+|
|                         | ScheduleEntry   |                                   |         |
|                         +-----------------+                                   | 1:N     |
|                         | PK: id          |                                   v         |
|                         | courseId        |                           +----------------+|
|                         | lecturerId      |                           | Optimization  ||
|                         | roomId          |                           |   Iteration   ||
|                         | day             |                           +----------------+|
|                         | startTime       |                           | optimizationId||
|                         | endTime         |                           | iteration     ||
|                         | isOptimized     |                           | cost          ||
|                         | isManualEdit    |                           | temperature   ||
|                         +-----------------+                           +----------------+|
|                                                                                         |
+-----------------------------------------------------------------------------------------+
```

---

#### 3.x.3 Detail Tabel Database


##### A. Tabel Better Auth (Core Authentication)

Tabel-tabel ini dibuat secara otomatis oleh Better Auth CLI.

**a. Tabel User**

Tabel 3.x.1 Daftar Kolom Tabel User

| Nama Kolom | Tipe Data | Keterangan |
|------------|-----------|------------|
| id | VARCHAR(36) | Primary key |
| name | VARCHAR(255) | Nama lengkap user, NOT NULL |
| email | VARCHAR(255) | Alamat email user, NOT NULL, UNIQUE |
| email_verified | BOOLEAN | Status verifikasi email, NOT NULL, DEFAULT FALSE |
| image | TEXT | URL foto profil user |
| created_at | DATETIME | Waktu pembuatan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| updated_at | DATETIME | Waktu pembaruan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP |

Tabel user berfungsi untuk menyimpan informasi pengguna yang terdaftar dalam sistem. Atribut utamanya adalah id sebagai Primary Key yang berfungsi sebagai identitas unik setiap pengguna. Kolom name menyimpan nama lengkap user, sedangkan email digunakan untuk autentikasi dan harus bersifat unik. Kolom email_verified menandakan apakah email user sudah terverifikasi. Kolom image menyimpan URL foto profil user. Kolom created_at dan updated_at mencatat waktu pembuatan dan pembaruan data menggunakan format DATETIME MySQL dengan DEFAULT CURRENT_TIMESTAMP dan ON UPDATE CURRENT_TIMESTAMP.

**b. Tabel Session**

Tabel 3.x.2 Daftar Kolom Tabel Session

| Nama Kolom | Tipe Data | Keterangan |
|------------|-----------|------------|
| id | VARCHAR(36) | Primary key |
| expires_at | DATETIME | Waktu kedaluwarsa session, NOT NULL |
| token | VARCHAR(255) | Token session, NOT NULL, UNIQUE |
| created_at | DATETIME | Waktu pembuatan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| updated_at | DATETIME | Waktu pembaruan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP |
| ip_address | VARCHAR(255) | Alamat IP user |
| user_agent | TEXT | Informasi browser/user agent |
| user_id | VARCHAR(36) | Foreign key ke tabel user, NOT NULL |

Tabel session berfungsi untuk mengelola sesi login pengguna dalam sistem. Atribut utamanya adalah id sebagai Primary Key, token yang berisi token session unik untuk autentikasi, dan expires_at yang menentukan waktu kedaluwarsa session. Kolom user_id merupakan Foreign Key yang mereferensi ke tabel user dengan constraint ON DELETE CASCADE sehingga session akan terhapus otomatis jika user dihapus. Kolom ip_address dan user_agent menyimpan informasi teknis perangkat user untuk keamanan. Kolom created_at dan updated_at mencatat waktu pembuatan dan pembaruan session menggunakan format DATETIME MySQL dengan DEFAULT CURRENT_TIMESTAMP dan ON UPDATE CURRENT_TIMESTAMP.

**c. Tabel Account**

Tabel 3.x.3 Daftar Kolom Tabel Account

| Nama Kolom | Tipe Data | Keterangan |
|------------|-----------|------------|
| id | VARCHAR(36) | Primary key |
| account_id | VARCHAR(255) | ID akun dari provider OAuth, NOT NULL |
| provider_id | VARCHAR(255) | Nama provider OAuth, NOT NULL |
| user_id | VARCHAR(36) | Foreign key ke tabel user, NOT NULL |
| access_token | TEXT | Token akses OAuth |
| refresh_token | TEXT | Token refresh OAuth |
| id_token | TEXT | ID token dari OAuth |
| access_token_expires_at | DATETIME | Waktu kedaluwarsa access token |
| refresh_token_expires_at | DATETIME | Waktu kedaluwarsa refresh token |
| scope | TEXT | Scope/izin akses OAuth |
| password | VARCHAR(255) | Password terenkripsi (untuk login email/password) |
| created_at | DATETIME | Waktu pembuatan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| updated_at | DATETIME | Waktu pembaruan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP |

Tabel account berfungsi untuk menyimpan informasi akun OAuth dan kredensial login pengguna. Atribut utamanya adalah id sebagai Primary Key, user_id sebagai Foreign Key ke tabel user dengan constraint ON DELETE CASCADE, account_id dan provider_id yang mengidentifikasi akun di provider OAuth seperti Google atau GitHub. Kolom access_token, refresh_token, dan id_token menyimpan token autentikasi dari provider OAuth. Kolom access_token_expires_at dan refresh_token_expires_at mencatat waktu kedaluwarsa token. Kolom password digunakan untuk menyimpan password terenkripsi jika user menggunakan metode login email/password. Kolom created_at dan updated_at mencatat waktu pembuatan dan pembaruan akun menggunakan format DATETIME MySQL dengan DEFAULT CURRENT_TIMESTAMP dan ON UPDATE CURRENT_TIMESTAMP.

**d. Tabel Verification**

Tabel 3.x.4 Daftar Kolom Tabel Verification

| Nama Kolom | Tipe Data | Keterangan |
|------------|-----------|------------|
| id | VARCHAR(36) | Primary key |
| identifier | VARCHAR(255) | Identifier email/telepon, NOT NULL |
| value | VARCHAR(255) | Kode OTP/token verifikasi, NOT NULL |
| expires_at | DATETIME | Waktu kedaluwarsa verifikasi, NOT NULL |
| created_at | DATETIME | Waktu pembuatan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| updated_at | DATETIME | Waktu pembaruan record, NOT NULL, DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP |

Tabel verification berfungsi untuk menyimpan data verifikasi email atau nomor telepon pengguna. Atribut utamanya adalah id sebagai Primary Key, identifier yang berisi email atau nomor telepon yang akan diverifikasi, dan value yang menyimpan kode OTP atau token verifikasi. Kolom expires_at menentukan batas waktu berlaku kode verifikasi agar tidak dapat digunakan setelah waktu tertentu. Kolom created_at dan updated_at mencatat waktu pembuatan dan pembaruan data verifikasi menggunakan format DATETIME MySQL dengan DEFAULT CURRENT_TIMESTAMP dan ON UPDATE CURRENT_TIMESTAMP. Tabel ini mendukung proses verifikasi identitas user saat registrasi atau perubahan data kontak.

---

##### B. Tabel Custom UCTP (Master Data)

**Tabel 3.x.5 - Tabel ProgramStudi**

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | code | VARCHAR(10) | UNIQUE, NOT NULL | Kode program studi |
| 3 | name | VARCHAR(255) | NOT NULL | Nama program studi |
| 4 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |
| 5 | updatedAt | DATETIME | DEFAULT NOW() | Tanggal update |

Tabel ProgramStudi berfungsi untuk mengelola data program studi yang ada di universitas. Atribut utamanya adalah id sebagai Primary Key yang berfungsi sebagai identitas unik setiap program studi. Kolom code menyimpan kode unik program studi seperti TI untuk Teknik Informatika, SI untuk Sistem Informasi, dan harus bersifat unik. Kolom name berisi nama lengkap program studi. Kolom createdAt dan updatedAt mencatat waktu pembuatan dan pembaruan data menggunakan format DATETIME MySQL dengan DEFAULT NOW(). Tabel ini menjadi referensi utama untuk tabel-tabel lain seperti Course dan Lecturer.

**b. Tabel Course**

Tabel 3.x.6 Daftar Kolom Tabel Course

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | prodiId | VARCHAR(36) | FOREIGN KEY - ProgramStudi.id | Program studi pemilik MK |
| 3 | kelas | VARCHAR(20) | NOT NULL | Kelas (A, B, Reguler) |
| 4 | code | VARCHAR(20) | NOT NULL | Kode mata kuliah |
| 5 | name | VARCHAR(255) | NOT NULL | Nama mata kuliah |
| 6 | sks | INT | NOT NULL | Jumlah SKS (1-6) |
| 7 | jenis | ENUM('WAJIB', 'PILIHAN') | DEFAULT 'WAJIB' | Jenis mata kuliah |
| 8 | peserta | INT | NOT NULL | Jumlah peserta/pendaftar |
| 9 | classType | ENUM('PAGI', 'SORE') | DEFAULT 'PAGI' | Tipe kelas |
| 10 | shouldOnTheLab | BOOLEAN | DEFAULT FALSE | Apakah memerlukan lab |
| 11 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |
| 12 | updatedAt | DATETIME | DEFAULT NOW() | Tanggal update |
| 13 | createdBy | VARCHAR(36) | FOREIGN KEY - User.id | User yang membuat |
| 14 | updatedBy | VARCHAR(36) | FOREIGN KEY - User.id | User yang terakhir update |

Tabel Course berfungsi untuk mengelola data mata kuliah yang ditawarkan oleh setiap program studi. Atribut utamanya adalah id sebagai Primary Key yang berfungsi sebagai identitas unik setiap mata kuliah. Kolom prodiId merupakan Foreign Key yang mereferensi ke tabel ProgramStudi untuk mengetahui program studi pemilik mata kuliah tersebut. Kolom kelas menyimpan informasi kelas seperti A, B, atau Reguler. Kolom code berisi kode mata kuliah yang bersifat unik dalam satu program studi. Kolom name menyimpan nama lengkap mata kuliah. Kolom sks menunjukkan jumlah SKS mata kuliah (1-6). Kolom jenis menggunakan ENUM dengan nilai WAJIB atau PILIHAN untuk mengkategorikan jenis mata kuliah. Kolom peserta menyimpan jumlah mahasiswa yang mendaftar mata kuliah tersebut. Kolom classType menggunakan ENUM dengan nilai PAGI atau SORE untuk menentukan shift kelas. Kolom shouldOnTheLab bertipe BOOLEAN dengan DEFAULT FALSE untuk menandai apakah mata kuliah memerlukan ruangan laboratorium. Kolom createdBy dan updatedBy merupakan Foreign Key ke tabel User untuk melacak siapa yang membuat dan memperbarui data.

**c. Tabel Lecturer**

Tabel 3.x.7 Daftar Kolom Tabel Lecturer

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | code | VARCHAR(20) | UNIQUE, NOT NULL | Kode dosen (DS001) |
| 3 | name | VARCHAR(255) | NOT NULL | Nama lengkap dosen |
| 4 | prodiId | VARCHAR(36) | FOREIGN KEY - ProgramStudi.id | Homebase prodi |
| 5 | transitTime | INT | DEFAULT 0 | Waktu transit (menit) |
| 6 | maxDailyPeriods | INT | DEFAULT 8 | Maksimum slot per hari |
| 7 | preferredRoom | VARCHAR(255) | NULL | Kode ruangan preferensi |
| 8 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |
| 9 | updatedAt | DATETIME | DEFAULT NOW() | Tanggal update |
| 10 | createdBy | VARCHAR(36) | FOREIGN KEY - User.id | User yang membuat |
| 11 | updatedBy | VARCHAR(36) | FOREIGN KEY - User.id | User yang terakhir update |

Tabel Lecturer berfungsi untuk mengelola data dosen yang mengajar di universitas. Atribut utamanya adalah id sebagai Primary Key yang berfungsi sebagai identitas unik setiap dosen. Kolom code berisi kode dosen yang bersifat unik seperti DS001, DS002, dan digunakan sebagai identifier. Kolom name menyimpan nama lengkap dosen. Kolom prodiId merupakan Foreign Key yang mereferensi ke tabel ProgramStudi untuk mengetahui homebase program studi dosen tersebut. Kolom transitTime bertipe INT dengan DEFAULT 0 untuk menyimpan waktu transit antar kampus dalam menit. Kolom maxDailyPeriods bertipe INT dengan DEFAULT 8 untuk membatasi jumlah slot waktu mengajar maksimum per hari bagi dosen tersebut. Kolom preferredRoom menyimpan kode ruangan preferensi dosen jika ada. Kolom createdBy dan updatedBy merupakan Foreign Key ke tabel User untuk melacak siapa yang membuat dan memperbarui data.

**d. Tabel Room**

Tabel 3.x.8 Daftar Kolom Tabel Room

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | code | VARCHAR(20) | UNIQUE, NOT NULL | Kode ruangan (R101) |
| 3 | name | VARCHAR(255) | NOT NULL | Nama ruangan |
| 4 | type | ENUM('THEORY', 'LAB_MULTIMEDIA') | DEFAULT 'THEORY' | Tipe ruangan |
| 5 | capacity | INT | NOT NULL | Kapasitas mahasiswa |
| 6 | isActive | BOOLEAN | DEFAULT TRUE | Status aktif ruangan |
| 7 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |
| 8 | updatedAt | DATETIME | DEFAULT NOW() | Tanggal update |
| 9 | createdBy | VARCHAR(36) | FOREIGN KEY - User.id | User yang membuat |
| 10 | updatedBy | VARCHAR(36) | FOREIGN KEY - User.id | User yang terakhir update |

Tabel Room berfungsi untuk mengelola data ruangan yang digunakan untuk kegiatan perkuliahan. Atribut utamanya adalah id sebagai Primary Key yang berfungsi sebagai identitas unik setiap ruangan. Kolom code berisi kode ruangan yang bersifat unik seperti R101, R102, atau LAB01. Kolom name menyimpan nama lengkap ruangan. Kolom type menggunakan ENUM dengan nilai THEORY untuk ruang teori atau LAB_MULTIMEDIA untuk laboratorium multimedia. Kolom capacity bertipe INT untuk menyimpan kapasitas maksimum mahasiswa yang dapat menempati ruangan tersebut. Kolom isActive bertipe BOOLEAN dengan DEFAULT TRUE untuk mengindikasikan status aktif atau non-aktif ruangan. Kolom createdBy dan updatedBy merupakan Foreign Key ke tabel User untuk melacak siapa yang membuat dan memperbarui data.

---

##### C. Tabel Preferensi dan Batasan

**a. Tabel LecturerResearchDay**

Tabel 3.x.9 Daftar Kolom Tabel LecturerResearchDay

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | lecturerId | VARCHAR(36) | FOREIGN KEY - Lecturer.id | Referensi ke dosen |
| 3 | day | ENUM | NOT NULL | Hari riset |
| 4 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |

Tabel LecturerResearchDay berfungsi untuk menyimpan hari-hari riset atau hari di mana dosen tidak dapat mengajar untuk setiap dosen. Atribut utamanya adalah id sebagai Primary Key yang berfungsi sebagai identitas unik setiap record. Kolom lecturerId merupakan Foreign Key yang mereferensi ke tabel Lecturer untuk mengetahui dosen yang bersangkutan. Kolom day menggunakan ENUM untuk menyimpan nama hari seperti SENIN, SELASA, RABU, KAMIS, JUMAT, SABTU, atau MINGGU yang merupakan hari riset dosen tersebut. Kolom createdAt mencatat waktu pembuatan data menggunakan format DATETIME MySQL dengan DEFAULT NOW(). Tabel ini digunakan sebagai hard constraint dalam algoritma penjadwalan untuk memastikan dosen tidak dijadwalkan mengajar pada hari riset mereka.

**b. Tabel LecturerPreferredTime**

Tabel 3.x.10 Daftar Kolom Tabel LecturerPreferredTime

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | lecturerId | VARCHAR(36) | FOREIGN KEY - Lecturer.id | Referensi ke dosen |
| 3 | day | ENUM | NOT NULL | Hari |
| 4 | startTime | TIME | NOT NULL | Jam mulai preferensi |
| 5 | endTime | TIME | NOT NULL | Jam selesai preferensi |
| 6 | preferenceLevel | ENUM('HIGH', 'MEDIUM', 'LOW') | DEFAULT 'HIGH' | Level preferensi |
| 7 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |

Tabel LecturerPreferredTime berfungsi untuk menyimpan preferensi waktu mengajar dosen dalam bentuk slot waktu tertentu. Atribut utamanya adalah id sebagai Primary Key yang berfungsi sebagai identitas unik setiap record. Kolom lecturerId merupakan Foreign Key yang mereferensi ke tabel Lecturer untuk mengetahui dosen yang bersangkutan. Kolom day menggunakan ENUM untuk menyimpan nama hari preferensi. Kolom startTime dan endTime bertipe TIME untuk menentukan rentang waktu preferensi mengajar. Kolom preferenceLevel menggunakan ENUM dengan nilai HIGH, MEDIUM, atau LOW untuk menentukan tingkat prioritas preferensi tersebut. Kolom createdAt mencatat waktu pembuatan data menggunakan format DATETIME MySQL dengan DEFAULT NOW(). Tabel ini digunakan sebagai soft constraint dalam algoritma penjadwalan untuk mengoptimalkan penempatan jadwal sesuai keinginan dosen.

---

##### D. Tabel Junction (Many-to-Many)

**a. Tabel CourseLecturer**

Tabel 3.x.11 Daftar Kolom Tabel CourseLecturer

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | courseId | VARCHAR(36) | FOREIGN KEY - Course.id | Referensi ke mata kuliah |
| 3 | lecturerId | VARCHAR(36) | FOREIGN KEY - Lecturer.id | Referensi ke dosen |
| 4 | lecturerType | ENUM | NOT NULL | Tipe pengajar |
| 5 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |

Tabel CourseLecturer berfungsi sebagai tabel junction untuk menangani relasi many-to-many antara tabel Course dan Lecturer, yang memungkinkan satu mata kuliah dapat diajar oleh beberapa dosen dan satu dosen dapat mengajar beberapa mata kuliah. Atribut utamanya adalah id sebagai Primary Key. Kolom courseId merupakan Foreign Key yang mereferensi ke tabel Course untuk mengetahui mata kuliah yang bersangkutan. Kolom lecturerId merupakan Foreign Key yang mereferensi ke tabel Lecturer untuk mengetahui dosen pengajar. Kolom lecturerType menggunakan ENUM dengan nilai PRIMARY_1, PRIMARY_2, EXTERNAL_1, atau EXTERNAL_2 untuk mengidentifikasi tipe pengajar dan urutan prioritasnya. Terdapat UNIQUE constraint pada kombinasi courseId, lecturerId, dan lecturerType untuk mencegah duplikasi data. Kolom createdAt mencatat waktu pembuatan data menggunakan format DATETIME MySQL dengan DEFAULT NOW().

**b. Tabel CourseRoom**

Tabel 3.x.12 Daftar Kolom Tabel CourseRoom

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | courseId | VARCHAR(36) | FOREIGN KEY - Course.id | Referensi ke mata kuliah |
| 3 | roomId | VARCHAR(36) | FOREIGN KEY - Room.id | Referensi ke ruangan |
| 4 | priority | INT | DEFAULT 1 | Prioritas ruangan (1-5) |
| 5 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |

Tabel CourseRoom berfungsi sebagai tabel junction untuk menangani relasi many-to-many antara tabel Course dan Room, yang memungkinkan satu mata kuliah dapat menggunakan beberapa ruangan alternatif dengan tingkat prioritas berbeda. Atribut utamanya adalah id sebagai Primary Key. Kolom courseId merupakan Foreign Key yang mereferensi ke tabel Course untuk mengetahui mata kuliah yang bersangkutan. Kolom roomId merupakan Foreign Key yang mereferensi ke tabel Room untuk mengetahui ruangan yang tersedia. Kolom priority bertipe INT dengan DEFAULT 1 untuk menentukan prioritas ruangan, dimana nilai lebih rendah menunjukkan prioritas lebih tinggi (skala 1-5). Terdapat UNIQUE constraint pada kombinasi courseId dan roomId untuk mencegah duplikasi data. Kolom createdAt mencatat waktu pembuatan data menggunakan format DATETIME MySQL dengan DEFAULT NOW(). Tabel ini digunakan oleh algoritma optimasi untuk memilih ruangan terbaik berdasarkan kapasitas dan prioritas.

---

##### E. Tabel Jadwal dan Optimisasi

**a. Tabel ScheduleEntry**

Tabel 3.x.13 Daftar Kolom Tabel ScheduleEntry

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | courseId | VARCHAR(36) | FOREIGN KEY - Course.id | Referensi ke mata kuliah |
| 3 | lecturerId | VARCHAR(36) | FOREIGN KEY - Lecturer.id | Dosen yang mengajar |
| 4 | roomId | VARCHAR(36) | FOREIGN KEY - Room.id | Ruangan |
| 5 | day | ENUM | NOT NULL | Hari |
| 6 | startTime | TIME | NOT NULL | Jam mulai |
| 7 | endTime | TIME | NOT NULL | Jam selesai |
| 8 | isOptimized | BOOLEAN | DEFAULT TRUE | Dari hasil optimasi atau manual |
| 9 | isManualEdit | BOOLEAN | DEFAULT FALSE | Sudah diedit manual |
| 10 | optimizationId | VARCHAR(36) | FOREIGN KEY - OptimizationResult.id | Sumber optimasi |
| 11 | conflictInfo | JSON | NULL | Info konflik (jika ada) |
| 12 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |
| 13 | updatedAt | DATETIME | DEFAULT NOW() | Tanggal update |
| 14 | createdBy | VARCHAR(36) | FOREIGN KEY - User.id | User pembuat |
| 15 | updatedBy | VARCHAR(36) | FOREIGN KEY - User.id | User update |

**Indeks:**
- `idx_schedule_course` pada `courseId`
- `idx_schedule_lecturer` pada `lecturerId`
- `idx_schedule_room` pada `roomId`
- `idx_schedule_day` pada `day`
- `idx_schedule_time` pada (`day`, `startTime`, `endTime`)
- `idx_schedule_optimized` pada `isOptimized`

**Relasi:**
- Many-to-One dengan `Course`
- Many-to-One dengan `Lecturer`
- Many-to-One dengan `Room`
- Many-to-One dengan `OptimizationResult`
- Many-to-One dengan `User` (createdBy, updatedBy)

Tabel ScheduleEntry berfungsi untuk menyimpan entry jadwal kuliah yang telah di-assign baik secara manual oleh admin maupun hasil dari proses optimasi algoritma. Atribut utamanya adalah id sebagai Primary Key. Kolom courseId merupakan Foreign Key ke tabel Course untuk mengetahui mata kuliah yang dijadwalkan. Kolom lecturerId merupakan Foreign Key ke tabel Lecturer untuk mengetahui dosen pengajar. Kolom roomId merupakan Foreign Key ke tabel Room untuk mengetahui ruangan yang digunakan. Kolom day menggunakan ENUM untuk menyimpan hari perkuliahan. Kolom startTime dan endTime bertipe TIME untuk menentukan rentang waktu perkuliahan. Kolom isOptimized bertipe BOOLEAN dengan DEFAULT TRUE untuk menandai apakah jadwal berasal dari hasil optimasi atau input manual. Kolom isManualEdit bertipe BOOLEAN dengan DEFAULT FALSE untuk menandai apakah jadwal sudah pernah diubah secara manual setelah optimasi. Kolom optimizationId merupakan Foreign Key ke tabel OptimizationResult untuk melacak sumber optimasi. Kolom conflictInfo bertipe JSON untuk menyimpan informasi konflik jika terjadi bentrok jadwal. Kolom createdBy dan updatedBy merupakan Foreign Key ke tabel User untuk melacak siapa yang membuat dan memperbarui data.

**b. Tabel OptimizationResult**

Tabel 3.x.14 Daftar Kolom Tabel OptimizationResult

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | userId | VARCHAR(36) | FOREIGN KEY - User.id | User yang menjalankan |
| 3 | name | VARCHAR(255) | NOT NULL | Nama/keterangan optimasi |
| 4 | algorithmType | ENUM('SA', 'TS', 'HYBRID') | DEFAULT 'HYBRID' | Tipe algoritma |
| 5 | parameters | JSON | NOT NULL | Parameter optimasi |
| 6 | initialCost | DECIMAL(10,4) | NULL | Cost awal |
| 7 | finalCost | DECIMAL(10,4) | NULL | Cost akhir |
| 8 | improvement | DECIMAL(5,2) | NULL | Persentase perbaikan |
| 9 | hardViolations | INT | DEFAULT 0 | Jumlah hard constraint violation |
| 10 | softViolations | INT | DEFAULT 0 | Jumlah soft constraint violation |
| 11 | executionTime | INT | NULL | Waktu eksekusi (ms) |
| 12 | iterations | INT | NULL | Total iterasi |
| 13 | status | ENUM | DEFAULT 'RUNNING' | Status optimasi |
| 14 | errorMessage | TEXT | NULL | Pesan error (jika gagal) |
| 15 | appliedToSchedule | BOOLEAN | DEFAULT FALSE | Sudah diterapkan ke jadwal |
| 16 | appliedAt | DATETIME | NULL | Waktu diterapkan |
| 17 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |
| 18 | updatedAt | DATETIME | DEFAULT NOW() | Tanggal update |

**Indeks:**
- `idx_opt_user` pada `userId`
- `idx_opt_status` pada `status`
- `idx_opt_algorithm` pada `algorithmType`
- `idx_opt_applied` pada `appliedToSchedule`

**Relasi:**
- Many-to-One dengan `User`
- One-to-Many dengan `OptimizationIteration`
- One-to-Many dengan `ScheduleEntry`

Tabel OptimizationResult berfungsi untuk menyimpan hasil dan konfigurasi proses optimasi jadwal kuliah yang dilakukan menggunakan algoritma Simulated Annealing, Tabu Search, atau Hybrid. Atribut utamanya adalah id sebagai Primary Key. Kolom userId merupakan Foreign Key ke tabel User untuk melacat siapa yang menjalankan proses optimasi. Kolom name berisi nama atau keterangan dari proses optimasi tersebut. Kolom algorithmType menggunakan ENUM dengan nilai SA (Simulated Annealing), TS (Tabu Search), atau HYBRID untuk menentukan tipe algoritma yang digunakan. Kolom parameters bertipe JSON untuk menyimpan parameter konfigurasi algoritma seperti temperature awal, cooling rate, dan tabu list size. Kolom initialCost dan finalCost bertipe DECIMAL untuk menyimpan nilai cost sebelum dan sesudah optimasi. Kolom improvement bertipe DECIMAL untuk menyimpan persentase perbaikan cost. Kolom hardViolations dan softViolations bertipe INT untuk menghitung jumlah pelanggaran hard constraint dan soft constraint. Kolom executionTime bertipe INT untuk mencatat waktu eksekusi dalam milidetik. Kolom iterations bertipe INT untuk mencatat total iterasi yang dijalankan. Kolom status menggunakan ENUM dengan nilai RUNNING, COMPLETED, FAILED, atau CANCELLED untuk mengetahui status proses optimasi. Kolom errorMessage bertipe TEXT untuk menyimpan pesan error jika optimasi gagal. Kolom appliedToSchedule bertipe BOOLEAN dengan DEFAULT FALSE untuk menandai apakah hasil optimasi sudah diterapkan ke jadwal. Kolom appliedAt bertipe DATETIME untuk mencatat waktu penerapan hasil optimasi.

**c. Tabel OptimizationIteration**

Tabel 3.x.15 Daftar Kolom Tabel OptimizationIteration

| No | Field | Tipe Data | Constraint | Keterangan |
|----|-------|-----------|------------|------------|
| 1 | id | VARCHAR(36) | PRIMARY KEY, NOT NULL | UUID unique identifier |
| 2 | optimizationId | VARCHAR(36) | FOREIGN KEY - OptimizationResult.id | Referensi ke hasil |
| 3 | iteration | INT | NOT NULL | Nomor iterasi |
| 4 | cost | DECIMAL(10,4) | NOT NULL | Cost pada iterasi ini |
| 5 | temperature | DECIMAL(10,4) | NULL | Temperature (untuk SA) |
| 6 | hardViolations | INT | DEFAULT 0 | Hard violations |
| 7 | softViolations | INT | DEFAULT 0 | Soft violations |
| 8 | tabuHits | INT | DEFAULT 0 | Tabu list hits |
| 9 | acceptedMove | BOOLEAN | NULL | Apakah move diterima |
| 10 | moveType | VARCHAR(50) | NULL | Tipe move yang dilakukan |
| 11 | createdAt | DATETIME | DEFAULT NOW() | Tanggal pembuatan |

**Indeks:**
- `idx_iter_optimization` pada `optimizationId`
- `idx_iter_number` pada `iteration`
- UNIQUE constraint pada kombinasi (`optimizationId`, `iteration`)

**Relasi:**
- Many-to-One dengan `OptimizationResult`

Tabel OptimizationIteration berfungsi untuk menyimpan data per iterasi selama proses optimasi berlangsung, yang digunakan untuk visualisasi grafik konvergensi algoritma dan analisis performa. Atribut utamanya adalah id sebagai Primary Key. Kolom optimizationId merupakan Foreign Key ke tabel OptimizationResult untuk menghubungkan iterasi dengan proses optimasi tertentu. Kolom iteration bertipe INT untuk menyimpan nomor iterasi saat ini. Kolom cost bertipe DECIMAL untuk mencatat nilai cost pada iterasi tersebut. Kolom temperature bertipe DECIMAL untuk mencatat nilai temperature saat ini (khusus untuk algoritma Simulated Annealing). Kolom hardViolations dan softViolations bertipe INT untuk mencatat jumlah pelanggaran pada iterasi tersebut. Kolom tabuHits bertipe INT untuk mencatat berapa kali move terkena tabu list (khusus untuk algoritma Tabu Search). Kolom acceptedMove bertipe BOOLEAN untuk menandai apakah move pada iterasi tersebut diterima atau ditolak. Kolom moveType bertipe VARCHAR untuk menyimpan tipe move yang dilakukan seperti swap, move, atau insert. Terdapat UNIQUE constraint pada kombinasi optimizationId dan iteration untuk memastikan tidak ada duplikasi nomor iterasi. Tabel ini memungkinkan analisis detail terhadap perilaku algoritma dan membantu dalam tuning parameter.

---

#### 3.x.4 Schema Prisma Lengkap

```prisma
// prisma/schema.prisma

// ===================== GENERATOR & DATASOURCE =====================

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

// ===================== BETTER AUTH CORE TABLES =====================

model User {
  id            String    @id @default(uuid()) @db.VarChar(36)
  name          String    @db.VarChar(255)
  email         String    @unique @db.VarChar(255)
  emailVerified Boolean   @default(false)
  image         String?   @db.Text
  role          String    @default("user") @db.VarChar(50)
  banned        Boolean   @default(false)
  banReason     String?   @db.Text
  banExpires    DateTime? @db.DateTime(0)
  createdAt     DateTime  @default(now()) @db.DateTime(0)
  updatedAt     DateTime  @updatedAt @db.DateTime(0)

  // Relations
  sessions            Session[]
  accounts            Account[]
  programStudis       ProgramStudi[] @relation("ProdiCreatedBy")
  programStudisUpdate ProgramStudi[] @relation("ProdiUpdatedBy")
  courses             Course[]       @relation("CourseCreatedBy")
  coursesUpdate       Course[]       @relation("CourseUpdatedBy")
  lecturers           Lecturer[]     @relation("LecturerCreatedBy")
  lecturersUpdate     Lecturer[]     @relation("LecturerUpdatedBy")
  rooms               Room[]         @relation("RoomCreatedBy")
  roomsUpdate         Room[]         @relation("RoomUpdatedBy")
  scheduleEntries     ScheduleEntry[] @relation("ScheduleCreatedBy")
  scheduleEntriesUpdate ScheduleEntry[] @relation("ScheduleUpdatedBy")
  optimizationResults OptimizationResult[]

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

// ===================== UCTP MASTER DATA TABLES =====================

model ProgramStudi {
  id        String   @id @default(uuid()) @db.VarChar(36)
  code      String   @unique @db.VarChar(10)
  name      String   @db.VarChar(255)
  createdAt DateTime @default(now()) @db.DateTime(0)
  updatedAt DateTime @updatedAt @db.DateTime(0)
  createdBy String?  @db.VarChar(36)
  updatedBy String?  @db.VarChar(36)

  creator   User?     @relation("ProdiCreatedBy", fields: [createdBy], references: [id])
  updater   User?     @relation("ProdiUpdatedBy", fields: [updatedBy], references: [id])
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

  prodi         ProgramStudi    @relation(fields: [prodiId], references: [id], onDelete: Cascade)
  creator       User?           @relation("CourseCreatedBy", fields: [createdBy], references: [id])
  updater       User?           @relation("CourseUpdatedBy", fields: [updatedBy], references: [id])
  lecturers     CourseLecturer[]
  rooms         CourseRoom[]
  scheduleEntries ScheduleEntry[]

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
  researchDays    LecturerResearchDay[]
  preferredTimes  LecturerPreferredTime[]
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
  courses         CourseRoom[]
  scheduleEntries ScheduleEntry[]

  @@index([code])
  @@index([type])
  @@index([capacity])
  @@map("rooms")
}


// ===================== PREFERENSI & BATASAN =====================

model LecturerResearchDay {
  id         String   @id @default(uuid()) @db.VarChar(36)
  lecturerId String   @db.VarChar(36)
  day        DayOfWeek
  createdAt  DateTime @default(now()) @db.DateTime(0)

  lecturer Lecturer @relation(fields: [lecturerId], references: [id], onDelete: Cascade)

  @@index([lecturerId])
  @@index([day])
  @@map("lecturer_research_days")
}

model LecturerPreferredTime {
  id              String           @id @default(uuid()) @db.VarChar(36)
  lecturerId      String           @db.VarChar(36)
  day             DayOfWeek
  startTime       DateTime         @db.Time(0)
  endTime         DateTime         @db.Time(0)
  preferenceLevel PreferenceLevel  @default(HIGH)
  createdAt       DateTime         @default(now()) @db.DateTime(0)

  lecturer Lecturer @relation(fields: [lecturerId], references: [id], onDelete: Cascade)

  @@index([lecturerId])
  @@index([day])
  @@map("lecturer_preferred_times")
}

// ===================== JUNCTION TABLES =====================

model CourseLecturer {
  id           String        @id @default(uuid()) @db.VarChar(36)
  courseId     String        @db.VarChar(36)
  lecturerId   String        @db.VarChar(36)
  lecturerType LecturerType
  createdAt    DateTime      @default(now()) @db.DateTime(0)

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
  priority  Int      @default(1)
  createdAt DateTime @default(now()) @db.DateTime(0)

  course Course @relation(fields: [courseId], references: [id], onDelete: Cascade)
  room   Room   @relation(fields: [roomId], references: [id], onDelete: Cascade)

  @@unique([courseId, roomId])
  @@index([courseId])
  @@index([roomId])
  @@map("course_rooms")
}

// ===================== SCHEDULE & OPTIMIZATION =====================

model ScheduleEntry {
  id             String   @id @default(uuid()) @db.VarChar(36)
  courseId       String   @db.VarChar(36)
  lecturerId     String   @db.VarChar(36)
  roomId         String   @db.VarChar(36)
  day            DayOfWeek
  startTime      DateTime @db.Time(0)
  endTime        DateTime @db.Time(0)
  isOptimized    Boolean  @default(true)
  isManualEdit   Boolean  @default(false)
  optimizationId String?  @db.VarChar(36)
  conflictInfo   Json?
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
  @@index([optimizationId])
  @@index([isOptimized])
  @@map("schedule_entries")
}

model OptimizationResult {
  id                String              @id @default(uuid()) @db.VarChar(36)
  userId            String              @db.VarChar(36)
  name              String              @db.VarChar(255)
  algorithmType     AlgorithmType       @default(HYBRID)
  parameters        Json
  initialCost       Decimal?            @db.Decimal(10, 4)
  finalCost         Decimal?            @db.Decimal(10, 4)
  improvement       Decimal?            @db.Decimal(5, 2)
  hardViolations    Int                 @default(0)
  softViolations    Int                 @default(0)
  executionTime     Int?
  iterations        Int?
  status            OptimizationStatus  @default(RUNNING)
  errorMessage      String?             @db.Text
  appliedToSchedule Boolean             @default(false)
  appliedAt         DateTime?           @db.DateTime(0)
  createdAt         DateTime            @default(now()) @db.DateTime(0)
  updatedAt         DateTime            @updatedAt @db.DateTime(0)

  user        User                    @relation(fields: [userId], references: [id], onDelete: Cascade)
  iterationsData OptimizationIteration[]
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
  temperature    Decimal? @db.Decimal(10, 4)
  hardViolations Int      @default(0)
  softViolations Int      @default(0)
  tabuHits       Int      @default(0)
  acceptedMove   Boolean?
  moveType       String?  @db.VarChar(50)
  createdAt      DateTime @default(now()) @db.DateTime(0)

  optimization OptimizationResult @relation(fields: [optimizationId], references: [id], onDelete: Cascade)

  @@unique([optimizationId, iteration])
  @@index([optimizationId])
  @@map("optimization_iterations")
}

// ===================== ENUMS =====================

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

#### 3.x.5 Penjelasan Relasi Antar Tabel

**1. Better Auth Relations:**
- `User` 1:N `Session` - Satu user bisa memiliki banyak session
- `User` 1:N `Account` - Satu user bisa memiliki banyak account OAuth
- `User` 1:N `User` (createdBy, updatedBy) - Track siapa yang create/update data

**2. Master Data Relations:**
- `ProgramStudi` 1:N `Course` - Satu prodi punya banyak mata kuliah
- `ProgramStudi` 1:N `Lecturer` - Satu prodi punya banyak dosen (homebase)
- `Course` M:N `Lecturer` via `CourseLecturer` - Satu MK bisa diajar banyak dosen
- `Course` M:N `Room` via `CourseRoom` - Satu MK bisa punya preferensi banyak ruangan

**3. Preferensi Relations:**
- `Lecturer` 1:N `LecturerResearchDay` - Satu dosen punya banyak hari riset
- `Lecturer` 1:N `LecturerPreferredTime` - Satu dosen punya banyak preferensi waktu

**4. Schedule Relations:**
- `ScheduleEntry` N:1 `Course` - Entry jadwal mereferensi satu mata kuliah
- `ScheduleEntry` N:1 `Lecturer` - Entry jadwal mereferensi satu dosen
- `ScheduleEntry` N:1 `Room` - Entry jadwal mereferensi satu ruangan
- `ScheduleEntry` N:1 `OptimizationResult` - Entry bisa berasal dari optimasi

**5. Optimization Relations:**
- `User` 1:N `OptimizationResult` - User bisa menjalankan banyak optimasi
- `OptimizationResult` 1:N `OptimizationIteration` - Satu optimasi punya banyak iterasi
- `OptimizationResult` 1:N `ScheduleEntry` - Hasil optimasi menghasilkan banyak entry jadwal

---

#### 3.x.6 Normalisasi Database

Database ini dirancang mengikuti **3NF (Third Normal Form)**:

**1NF (First Normal Form):**
- Semua tabel memiliki primary key
- Semua atribut bersifat atomic (tidak ada repeating groups)

**2NF (Second Normal Form):**
- Semua non-key attributes fully dependent pada primary key
- Contoh: Data mata kuliah (sks, jenis) tidak ada di tabel ScheduleEntry

**3NF (Third Normal Form):**
- Tidak ada transitive dependencies
- Semua foreign key hanya mereferensi primary key tabel lain

---

#### 3.x.7 Indexing Strategy

Index dibuat untuk optimasi query pada kolom yang sering digunakan dalam:
- **WHERE clauses**: `code`, `email`, `status`
- **JOIN operations**: Foreign keys
- **ORDER BY**: `createdAt`, `iteration`

---

#### 3.x.8 Migration dan Seeding

**Generate Schema Prisma:**
```bash
# Generate schema Better Auth
npx @better-auth/cli@latest generate

# Generate Prisma Client
npx prisma generate
```

**Migration:**
```bash
# Create migration
npx prisma migrate dev --name init

# Apply migration
npx prisma migrate deploy
```

**Seeding:**
```bash
# Seed data awal
npx prisma db seed
```

---

#### 3.x.9 Environment Variables

```env
# Database
DATABASE_URL="mysql://root:password@localhost:3306/uctp_db"

# Better Auth
BETTER_AUTH_SECRET="your-secret-key-min-32-characters"
BETTER_AUTH_URL="http://localhost:3000"
```

---

#### 3.x.10 Kesimpulan

Desain database ini mendukung:
1. **Autentikasi** dengan Better Auth (User, Session, Account)
2. **Master Data** CRUD lengkap (Prodi, Course, Lecturer, Room)
3. **Preferensi dan Constraints** (Research Day, Preferred Time)
4. **Penjadwalan** dengan dukungan drag-drop reschedule
5. **Optimisasi** dengan tracking lengkap per iterasi
6. **Audit Trail** dengan createdBy/updatedBy

**Total tabel: 20 tabel** (4 Better Auth + 16 Custom UCTP)

