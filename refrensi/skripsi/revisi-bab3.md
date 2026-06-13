# BAB 3 METODE PENELITIAN — REVISI

> **Dokumen revisi** untuk menyelaraskan **BAB 3** skripsi dengan implementasi basis data aktual pada `packages/database/prisma/schema.prisma`. Prinsip revisi: **schema adalah sumber kebenaran (source of truth)**. Bagian yang tidak berubah disalin verbatim dari skripsi asli dan diberi penanda **(TETAP)**; bagian yang direvisi diberi penanda **(REVISI)**.

---

## Catatan Revisi

### Ruang Lingkup Perubahan
- **Sub-bab 3.4 Pembuatan Database** direvisi penuh. Jumlah tabel dokumentasi berubah dari **15 tabel (3.2 – 3.16)** menjadi **22 tabel (3.2 – 3.23)**.
- **Tabel 3.1 Kebutuhan Fungsional** direvisi pada baris KF-03 (Manajemen Data Dosen) dan KF-04 (Manajemen Data Mata Kuliah) agar selaras dengan field aktual pada schema, serta ditambahkan KF-19 dan KF-20 untuk fitur yang muncul di schema.
- Sub-bab 3.1, narasi 3.3, 3.5, dan 3.6 tidak berubah secara substansial (TETAP).

### Ringkasan Perubahan Kunci pada 3.4
| Aspek | Sebelum | Sesudah (Revisi) |
|---|---|---|
| Jumlah tabel | 15 | 22 |
| Scoping semester | Tidak ada | Tabel baru **`AcademicVersion`** (3.7) — semua master data & jadwal ber-FK ke sini |
| Konfigurasi aplikasi | Tidak ada | Tabel baru **`AppSetting`** (3.6) — global config & API key |
| Relasi Course–Prodi | FK langsung `prodiId` | Junction **`CourseClass`** (3.10) — relasi M:N |
| Kode dosen/ruangan | Unique global | Unique per `versionId` |
| Unavailability dosen | 2 tabel (`LecturerResearchDay` + `LecturerPreferredTime`) | 1 tabel **`LecturerUnavailability`** (3.13) berbasis slot (1–11) |
| Tipe pengajar | ENUM `lecturerType` | Field `position` (INT) di `CourseLecturer` (3.14) |
| Prioritas ruangan | Field `priority` di `CourseRoom` | Dihapus — semua ruangan setara (3.15) |
| Penjadwalan | `startTime`/`endTime` TIME | `startSlot`/`duration` + `startTime`/`endTime` VARCHAR(10) (3.16) |
| Kode orijinal Excel | Tidak disimpan | `courseCode`/`lecturerCode`/`roomCode` di `ScheduleEntry` (3.16) |
| Status penerapan hasil | `appliedToSchedule`/`appliedAt` | Dihapus dari `OptimizationResult` (3.17) |
| Metrik Phase 5 | Tidak ada | `convergenceIteration`, `totalReheats`, `acceptedMoves`/`rejectedMoves`, `peakMemoryUsage`, `finalTemperature`, dst. (3.17, 3.18) |
| Tabel baru | — | `OptimizationOperatorStat` (3.19), `OptimizationViolation` (3.20), `OptimizationJob` (3.21), `ActivityLog` (3.22), `NotificationCursor` (3.23) |

### Tabel yang Dihapus dari Dokumentasi
- `LecturerResearchDay` (3.10 lama) → digantikan `LecturerUnavailability` (3.13 baru).
- `LecturerPreferredTime` (3.11 lama) → digantikan `LecturerUnavailability` (3.13 baru). Preferensi waktu dosen tidak disimpan secara persisten di schema; hanya ketidaktersediaan (unavailability) yang disimpan.

### Catatan Istilah
- **Audience signature** = tanda/penanda unik yang merepresentasikan satu kombinasi audiens (prodi + kelas paralel) untuk satu mata kuliah. Kolom `audienceSignature` menggantikan peran `prodiId` + `kelas` dari rancangan awal.
- **Slot** = unit waktu 50 menit. Sistem menggunakan 11 slot per hari (1–11). `startSlot` + `duration` menentukan rentang waktu konkret.
- **Academic version** = satu periode akademik (mis. "2025/2026 Genap"). Master data dan jadwal selalu terikat pada satu versi.

---

## 3.1 Identifikasi Masalah **(TETAP)**

Tahap identifikasi masalah dilakukan untuk memahami kondisi riil di lapangan serta memetakan kendala yang memerlukan solusi teknis. Langkah awal yang dilakukan adalah observasi terhadap objek penelitian guna memperoleh gambaran komprehensif mengenai alur kerja yang sedang berjalan.

Observasi dilaksanakan dengan menganalisis sistem informasi pada portal Gapura Universitas Internasional Semen Indonesia (UISI), khususnya Sistem Informasi Akademik (Siakad) dan sistem peminjaman ruangan. Melalui pengamatan ini, diperoleh data mengenai mekanisme penjadwalan yang sedang berjalan, pola penggunaan ruangan, serta ketersediaan dataset yang dapat dimanfaatkan. Hal ini memungkinkan penulis untuk mengidentifikasi kesenjangan kebutuhan serta potensi optimalisasi pada sistem yang ada.

Guna memperkuat data hasil observasi, penulis juga melakukan wawancara mendalam dengan Ibu Ayu Ningsih selaku Administrator Akademik. Wawancara ini bertujuan untuk menggali permasalahan operasional secara lebih terperinci, menentukan kebutuhan fungsional sistem, serta memahami ekspektasi pengguna terhadap sistem yang akan dikembangkan. Hasil wawancara menegaskan bahwa diperlukannya sistem penjadwalan yang lebih efisien guna mengoptimalkan alokasi ruang kelas sekaligus meminimalkan terjadinya konflik jadwal.

Berdasarkan hasil observasi dan wawancara tersebut, dapat disimpulkan bahwa pihak klien membutuhkan sebuah aplikasi sistem penjadwalan yang mampu mengelola penggunaan ruangan secara otomatis, terstruktur, dan minim konflik, sebagai solusi atas permasalahan yang selama ini dihadapi.

---

## 3.2 Analisis Kebutuhan **(TETAP narasi — REVISI Tabel 3.1)**

Setelah melalui tahapan observasi, wawancara, dan studi literatur mengenai metode optimasi serta sistem penjadwalan, langkah krusial berikutnya adalah melakukan analisis kebutuhan sistem. Tahap ini bertujuan untuk memetakan kebutuhan fungsional yang selaras dengan ekspektasi calon pengguna, yakni bagian administrasi akademik dan admin program studi.

Dalam kerangka metodologi Software Development Life Cycle (SDLC) model Prototyping, analisis kebutuhan berperan sebagai fondasi utama sebelum proses perancangan prototype awal dilakukan. Mengingat sifatnya yang iteratif, kebutuhan yang diidentifikasi pada tahap ini akan menjadi acuan dalam membangun model sistem yang kemudian akan dievaluasi dan disempurnakan berdasarkan umpan balik pengguna hingga mencapai spesifikasi akhir yang optimal.

### Tabel 3.1 Daftar Kebutuhan Fungsional **(REVISI)**

| No | Kode | Fungsionalitas | Keterangan |
|----|------|----------------|------------|
| 1 | KF-01 | Autentikasi Pengguna | Sistem harus menyediakan fitur login bagi pengguna (administrator akademik) untuk mengakses sistem dengan keamanan yang memadai. |
| 2 | KF-02 | Dashboard Sistem | Sistem harus menampilkan dashboard yang berisi ringkasan statistik seperti jumlah dosen, mata kuliah, ruangan, dan jadwal yang telah dibuat serta visualisasi data dalam bentuk grafik. |
| 3 | **KF-03** | **Manajemen Data Dosen** | **Administrator dapat mengelola data dosen meliputi penambahan, pengeditan, dan penghapusan data dosen. Data dosen mencakup kode dosen, nama lengkap, program studi homebase, serta slot-slot waktu ketidaktersediaan (unavailability) dosen yang dapat didefinisikan per hari (1–11 slot @ 50 menit).** |
| 4 | **KF-04** | **Manajemen Data Mata Kuliah** | **Administrator dapat mengelola data mata kuliah meliputi penambahan, pengeditan, dan penghapusan data. Data mata kuliah mencakup kode mata kuliah, nama mata kuliah, audience signature (penanda unik kombinasi prodi & kelas paralel), SKS, jenis (wajib/pilihan), jumlah peserta, tipe kelas (pagi/sore), kebutuhan laboratorium, daftar dosen pengampu (1–N) beserta urutan/posisinya, daftar ruangan kandidat (1–N), serta daftar kelas/prodi yang mengambil (M:N via CourseClass).** |
| 5 | KF-05 | Manajemen Data Ruangan | Administrator dapat mengelola data ruangan meliputi penambahan, pengeditan, dan penghapusan data ruangan. Data ruangan mencakup kode ruangan, nama ruangan, tipe ruangan (teori/laboratorium), lokasi gedung (A/B), dan kapasitas ruangan. |
| 6 | KF-06 | Import Data dari Excel | Sistem harus menyediakan fitur import data massal untuk dosen, mata kuliah, dan ruangan dari file Excel (.xlsx) untuk mempermudah pengisian data awal dengan format yang sudah ditentukan. |
| 7 | KF-07 | Export Data | Sistem harus dapat mengeksport data dosen, mata kuliah, dan ruangan ke dalam format Excel untuk keperluan dokumentasi dan backup. |
| 8 | KF-08 | Penyusunan Jadwal Manual | Administrator dapat menyusun jadwal perkuliahan secara manual dengan fitur drag-and-drop untuk menempatkan mata kuliah ke slot waktu tertentu dengan visualisasi grid jadwal harian. |
| 9 | KF-09 | Deteksi Konflik Jadwal | Sistem harus dapat mendeteksi dan memberikan peringatan adanya konflik jadwal seperti bentrok waktu dosen, bentrok ruangan, atau kapasitas ruangan yang tidak mencukupi secara real-time. |
| 10 | KF-10 | Optimisasi Jadwal Otomatis | Sistem harus dapat melakukan optimisasi jadwal secara otomatis menggunakan algoritma metaheuristik hibrid (Simulated Annealing dan Tabu Search) untuk menghasilkan jadwal yang optimal dengan mempertimbangkan hard constraints dan soft constraints. |
| 11 | KF-11 | Konfigurasi Parameter Optimisasi | Administrator dapat mengkonfigurasi parameter algoritma optimisasi seperti suhu awal, cooling rate, jumlah iterasi maksimum, dan parameter Tabu Search lainnya sebelum menjalankan proses optimisasi. |
| 12 | KF-12 | Monitoring Proses Optimisasi | Sistem harus menampilkan progress dan status proses optimisasi secara real-time termasuk grafik perkembangan fitness value, suhu, dan jumlah constraint violations. |
| 13 | KF-13 | Riwayat Optimisasi | Sistem harus menyimpan riwayat hasil optimisasi yang telah dilakukan beserta konfigurasi parameternya untuk dapat dibandingkan atau dijalankan ulang. |
| 14 | KF-14 | Monitoring Performa Sistem | Sistem harus menyediakan halaman monitoring yang menampilkan statistik penggunaan CPU, memory, dan riwayat proses optimisasi yang telah dilakukan. |
| 15 | KF-15 | Konfigurasi Aplikasi | Administrator dapat melakukan konfigurasi aplikasi seperti pengaturan tema tampilan (light/dark/system). |
| 16 | KF-16 | Validasi Jadwal | Sistem harus melakukan validasi jadwal untuk memastikan tidak ada konflik sebelum jadwal disimpan atau dirubah. |
| 17 | KF-17 | Preview Jadwal | Sistem harus menyediakan fitur preview jadwal pada dashboard untuk melihat gambaran umum jadwal yang telah dibuat terakhir kali/yang terpilih terakhir kali. |
| 18 | KF-18 | Navigasi Sidebar | Sistem harus menyediakan navigasi sidebar yang memudahkan pengguna berpindah antar modul (Dashboard, Dosen, Mata Kuliah, Ruangan, Jadwal, Optimisasi, Monitoring, dan Pengaturan). |
| 19 | **KF-19** | **Manajemen Versi Akademik** | **Administrator dapat mengelola versi akademik (semester) yang menjadi scope master data dan jadwal. Setiap versi mengidentifikasi tahun akademik (mis. 2025/2026) dan tipe semester (GANJIL/GENAP). Versi aktif tunggal akan digunakan sebagai konteks kerja default sistem.** |
| 20 | **KF-20** | **Manajemen Activity Log & Notifikasi** | **Sistem secara otomatis mencatat seluruh aktivitas signifikan (login/logout, perubahan data master, eksekusi optimasi, deteksi konflik, import/export) ke dalam Activity Log, dan menyediakan penanda "sudah dibaca" per pengguna melalui NotificationCursor untuk mendukung pusat notifikasi (notification center).** |

### A. Use Case Diagram **(TETAP)**

Use case diagram pada sistem ini menggambarkan fungsionalitas sistem yang berpusat pada satu aktor utama, yaitu Administrator. Diagram ini menunjukkan bagaimana Administrator berinteraksi dengan modul manajemen data, mesin penjadwalan, dan kontrol sistem untuk menghasilkan jadwal perkuliahan yang optimal. Berikut Gambar 3.2 terkait use case diagram pada system tersebut.

> [Gambar 3.2 Use Case Diagram]

### B. Flowchart Proses **(TETAP)**

Untuk memberikan gambaran yang lebih jelas mengenai alur interaksi pengguna dengan sistem yang dikembangkan, berikut disajikan diagram alur (flowchart) yang menggambarkan proses utama dalam penggunaan Sistem Informasi Penjadwalan UISI. Flowchart ini memvisualisasikan langkah-langkah yang dilalui oleh pengguna dalam mengoperasikan sistem, mulai dari proses autentikasi, pengelolaan data master, hingga proses inti optimasi jadwal menggunakan algoritma Simulated Annealing.

Gambar 3.3 merupakan diagram yang menunjukkan alur aktivitas pengguna secara umum di dalam sistem. Proses dimulai dengan halaman login, di mana sistem akan melakukan autentikasi kredensial pengguna. Jika autentikasi berhasil, pengguna akan diarahkan ke halaman Dashboard yang menjadi pusat navigasi untuk mengakses berbagai fitur utama sistem.

> [Gambar 3.3 Flowchart Proses Website]

Dalam sistem ini, terdapat beberapa modul utama yang dapat diakses oleh pengguna untuk menyusun jadwal perkuliahan yang optimal:

a. **Manajemen Data Master & Import**: Pengguna dapat mengelola data entitas pendidikan yang meliputi data Dosen, Mata Kuliah, dan Ruangan melalui fungsi CRUD (Create, Read, Update, Delete). Selain input manual, sistem juga menyediakan fitur Import Data Excel untuk mempercepat proses penginputan data dalam jumlah besar ke dalam basis data. **Setiap entitas master terikat pada satu versi akademik (KF-19) sehingga dataset untuk semester Ganjil 2025/2026 tidak bercampur dengan Genap 2025/2026.**

b. **Proses Penyusunan Jadwal (Optimasi)**: Ini merupakan fitur inti dari sistem di mana pengguna melakukan konfigurasi parameter untuk menjalankan algoritma Simulated Annealing. Setelah algoritma selesai memproses data untuk meminimalkan clash atau pelanggaran batasan (constraints), sistem akan menampilkan hasil jadwal otomatis.

c. **Intervensi Manual**: Meskipun jadwal dihasilkan secara otomatis, sistem memberikan fleksibilitas bagi pengguna untuk melakukan penyesuaian melalui fitur Susun Manual dengan antarmuka drag-and-drop. Setiap perubahan manual akan disimpan kembali ke dalam sistem untuk memastikan data jadwal tetap sinkron.

d. **Monitoring dan Pengaturan**: Pengguna dapat melakukan pemantauan sistem secara berkala melalui menu Monitoring serta menyesuaikan preferensi aplikasi pada menu Settings, **termasuk mengelola versi akademik aktif dan melakukan audit trail aktivitas sistem (KF-19, KF-20).**

Seluruh aktivitas ini bersifat repetitif di mana pengguna dapat berpindah antar menu selama sesi masih aktif. Proses berakhir ketika pengguna memilih untuk melakukan Logout, yang secara aman akan mengakhiri sesi akses pada website.

---

## 3.3 Pembuatan Prototipe **(TETAP narasi — koreksi minor pada sub-bab Manajemen Dosen)**

Proses pembuatan prototype dilakukan untuk mentransformasikan kebutuhan sistem ke dalam rancangan antarmuka pengguna yang menggambarkan visualisasi operasional sistem. Tahapan ini bertujuan untuk menentukan arah pengembangan sistem serta memberikan gambaran jelas mengenai interaksi pengguna di setiap halaman yang tersedia, mulai dari proses autentikasi hingga fungsionalitas utama seperti pengelolaan data dan optimasi jadwal.

Rancangan ini disusun dengan memperhatikan sudut pandang pengguna guna memastikan alur input hingga output berjalan secara intuitif. Melalui pembuatan prototype ini, pengembang dapat melakukan evaluasi dini dan penyesuaian fitur agar sesuai dengan spesifikasi teknis yang dibutuhkan sebelum masuk ke tahap implementasi kode. Berikut adalah detail rancangan antarmuka sistem yang dikembangkan.

### a. Halaman Login **(TETAP)**
Halaman login merupakan pintu masuk utama bagi pengguna untuk mengakses sistem UCTP. Halaman ini dirancang dengan tampilan yang modern dan profesional, menampilkan informasi sistem di panel kiri dan form login di panel kanan. Pada panel kiri ditampilkan statistik sistem seperti jumlah mata kuliah (150+), dosen (45), dan ruangan (28) yang tersedia. Panel kanan berisi form login dengan field email dan password, dilengkapi fitur toggle show/hide password serta checkbox untuk mengingat sesi login. Terdapat juga informasi demo credentials untuk akses percobaan sistem.

> [Gambar 3.4 Halaman Login]

### b. Halaman Dashboard **(TETAP)**
Halaman dashboard berfungsi sebagai pusat kendali utama yang ditampilkan setelah pengguna berhasil masuk ke dalam sistem. Halaman ini menyajikan ringkasan komprehensif mengenai kondisi dan statistik sistem penjadwalan dalam satu tampilan yang terintegrasi. Terdapat banner selamat datang yang menampilkan informasi semester aktif (Semester Genap 2025/2026). Bagian statistik sistem menampilkan jumlah total courses, lecturers, rooms, dan classes dalam bentuk card yang informatif. Halaman ini juga dilengkapi dengan berbagai grafik visualisasi data seperti Fitness Chart untuk melihat riwayat nilai fitness optimasi, Room Utilization Chart untuk menampilkan tingkat pemanfaatan ruangan, Weekly Distribution Chart untuk distribusi jadwal per hari, serta tabel Recent Activity yang menampilkan aktivitas terbaru dalam sistem. Schedule Preview memberikan gambaran singkat jadwal yang telah dibuat. Seluruh elemen disusun dalam layout yang responsif dengan sidebar navigasi di sisi kiri untuk memudahkan pengguna berpindah antar menu.

> [Gambar 3.5 Halaman Dashboard]

### c. Halaman View Schedule **(TETAP)**
Halaman schedule merupakan tampilan utama untuk melihat dan mengelola jadwal kuliah dalam format tabel mingguan. Halaman ini menampilkan grid jadwal yang terorganisir berdasarkan hari (Senin-Sabtu) dan slot waktu, dengan dukungan fitur drag-and-drop untuk memindahkan jadwal secara interaktif. Terdapat badge status yang menunjukkan kondisi jadwal (Validated) dan informasi semester aktif. Bagian atas halaman dilengkapi dengan info banner yang memberikan tips penggunaan fitur drag-and-drop. Tabel jadwal dapat ditampilkan dalam mode fullscreen dengan kontrol zoom in/zoom out untuk memudahkan pengguna melihat detail jadwal. Setiap cell pada grid dapat menampung informasi mata kuliah, ruangan, dan dosen yang terjadwal. Sistem secara otomatis mendeteksi konflik jadwal ketika terjadi tumpang tindih. Tombol fullscreen memungkinkan pengguna untuk melihat jadwal dalam tampilan layar penuh yang lebih luas.

> [Gambar 3.6 Halaman View Schedule]

### d. Halaman View Schedule Simple **(TETAP)**
Halaman schedule simple menyediakan tampilan jadwal yang lebih sederhana dan fokus pada per kelas. Halaman ini memungkinkan pengguna untuk memilih kelas tertentu dan melihat jadwal lengkap untuk kelas tersebut. Terdapat selector kelas yang menampilkan daftar semua kelas yang tersedia dalam sistem. Halaman ini mendukung dua mode tampilan: Grid View yang menampilkan jadwal dalam bentuk tabel interaktif dengan fitur drag-and-drop untuk mengedit jadwal, dan List View yang menampilkan jadwal dalam bentuk daftar yang terkelompok per hari. Setiap item jadwal menampilkan informasi lengkap seperti nama mata kuliah, program studi, waktu, ruangan, jumlah peserta, dan dosen pengajar. Mode Grid dilengkapi dengan color coding berdasarkan program studi untuk memudahkan identifikasi. Terdapat juga legenda program studi di bagian bawah yang menunjukkan pemetaan warna untuk setiap prodi. Fitur fullscreen dengan kontrol zoom tersedia untuk kenyamanan melihat jadwal dalam layar penuh.

> [Gambar 3.7 Halaman View Schedule Simple]

### e. Halaman Manajemen Ruangan **(TETAP)**
Halaman manajemen ruangan dirancang untuk mengelola data ruang kelas dan fasilitas yang tersedia di kampus. Halaman ini menampilkan tabel lengkap seluruh ruangan dengan informasi detail seperti kode ruangan, nama ruangan, tipe ruangan (Theory/Lab Multimedia), dan kapasitas. Setiap ruangan ditampilkan dalam card yang menampilkan ikon kapasitas dengan jumlah kursi. Terdapat fitur pencarian untuk memudahkan menemukan ruangan tertentu. Pada bagian atas halaman tersedia tombol aksi untuk Import data dari file Excel, Export data ke Excel, dan Add Room untuk menambah ruangan baru. Setiap baris tabel dilengkapi dengan tombol Edit untuk mengubah data ruangan dan Delete untuk menghapus ruangan. Halaman ini juga mendukung penghapusan bulk (multiple selection) untuk efisiensi pengelolaan data. Form tambah/edit ruangan ditampilkan dalam sheet panel samping yang berisi field kode ruangan, nama ruangan, tipe ruangan (dropdown), dan kapasitas. Dialog import Excel menyediakan template dan panduan field yang diperlukan untuk impor data massal.

> [Gambar 3.8 Halaman Manajemen Ruangan]

### f. Halaman Manajemen Dosen **(REVISI minor)**
Halaman manajemen dosen berfungsi sebagai pusat pengelolaan data tenaga pengajar atau faculty members. Halaman ini menampilkan daftar lengkap dosen dengan informasi yang komprehensif meliputi kode dosen, nama lengkap, program studi, **dan slot-slot waktu ketidaktersediaan (unavailability) per hari**. Setiap dosen ditampilkan dengan avatar yang berisi inisial nama dan informasi jumlah mata kuliah yang diampu. Terdapat fitur pencarian untuk memfilter dosen berdasarkan nama, kode, atau program studi. Bagian atas halaman menyediakan tombol Import untuk mengimpor data dosen dari Excel, Export untuk mengekspor data, dan Add Lecturer untuk menambah dosen baru. Form pengelolaan dosen mencakup field kode dosen, nama lengkap, program studi (dropdown), **serta panel khusus untuk mengelola slot ketidaktersediaan dosen (1–11 slot per hari, 1 = 07:30, 11 = 17:50)**. Setiap dosen dapat diedit atau dihapus melalui tombol aksi pada setiap baris tabel. Halaman ini memastikan data dosen terorganisir dengan baik untuk kebutuhan proses penjadwalan.

> [Gambar 3.9 Halaman Manajemen Dosen]

### g. Halaman Manajemen Mata Kuliah **(REVISI minor)**
Halaman manajemen mata kuliah merupakan tampilan untuk mengelola seluruh data mata kuliah yang tersedia dalam sistem. Halaman ini menampilkan katalog lengkap mata kuliah dengan informasi detail seperti kode mata kuliah, nama mata kuliah, program studi, kelas, jumlah SKS, jenis (wajib/pilihan), jumlah peserta, dan dosen pengajar. Setiap mata kuliah ditampilkan dengan badge kode unik dan informasi apakah mata kuliah memerlukan laboratorium. Tabel dilengkapi dengan fitur pencarian untuk memudahkan menemukan mata kuliah tertentu. Tombol aksi tersedia untuk Import data massal, Export data, dan Add Course untuk menambah mata kuliah baru. Form pengelolaan mata kuliah sangat komprehensif mencakup field program studi, kode mata kuliah, **audience signature (gabungan penanda prodi & kelas paralel)**, nama mata kuliah, SKS, jumlah peserta, tipe kelas (pagi/sore), jenis mata kuliah, checkbox kebutuhan lab, **serta section khusus untuk mengelola daftar dosen pengampu (1–N) beserta posisi/urutannya**, **section untuk ruangan kandidat (1–N)**, dan **section untuk kelas/prodi yang mengambil (relasi M:N)**. Setiap mata kuliah dapat diedit atau dihapus sesuai kebutuhan.

> [Gambar 3.10 Halaman Manajemen Mata Kuliah]

### h. Halaman Pengaturan **(REVISI minor)**
Halaman pengaturan menyediakan antarmuka untuk mengkonfigurasi berbagai aspek aplikasi sesuai kebutuhan pengguna. Halaman ini terbagi dalam beberapa section yang terorganisir. Section Appearance memungkinkan pengguna untuk memilih tema tampilan antara Light, Dark, atau System yang mengikuti pengaturan perangkat. Section General Settings berisi konfigurasi **versi akademik aktif (tahun akademik + tipe semester)** dan nama institusi. **Section Version Management memungkinkan administrator membuat, mengaktifkan, dan menonaktifkan versi akademik (KF-19).** Section Notifications mengelola preferensi notifikasi seperti auto-save schedule, email notifications, dan optimization alerts yang dapat diaktifkan/nonaktifkan melalui toggle switch. Section Schedule Constraints memungkinkan pengaturan batasan penjadwalan seperti waktu mulai terawal, waktu selesai terakhir, izin kelas berturut-turut, dan preferensi sesi pagi. Setiap section disajikan dalam card yang jelas dengan ikon dan deskripsi yang informatif. Di bagian bawah terdapat tombol Reset to Defaults untuk mengembalikan pengaturan ke nilai awal dan Save Changes untuk menyimpan perubahan konfigurasi.

> [Gambar 3.11 Halaman Pengaturan]

### i. Halaman Monitor **(TETAP)**
Halaman monitor berfungsi untuk memantau performa sistem dan riwayat proses optimasi yang telah dilakukan. Halaman ini menampilkan grid statistik sistem real-time meliputi CPU Usage dengan progress bar, Memory usage dalam MB dengan persentase penggunaan, Uptime sistem sejak terakhir restart dengan indikator status running, dan Status kesehatan sistem (Healthy). Bagian Performance Metrics menampilkan metrik performa seperti average response time, database queries per second, active connections, dan cache hit rate dalam bentuk progress bar visual. Bagian Optimization History menampilkan riwayat lengkap proses optimasi yang telah berjalan dengan informasi tanggal/waktu, jumlah iterasi/generations, nilai fitness yang dicapai, durasi proses, dan status hasil. Setiap riwayat optimasi ditampilkan dalam card dengan color coding berdasarkan nilai fitness (hijau untuk >=85%, kuning untuk 75-85%, dan oranye untuk <75%). Halaman ini membantu pengguna dalam memantau kondisi sistem dan mengevaluasi hasil-hasil optimasi yang telah dilakukan.

> [Gambar 3.12 Halaman Monitor]

### j. Halaman Optimasi **(TETAP)**
Halaman optimasi merupakan pusat kendali untuk menjalankan dan mengkonfigurasi algoritma Simulated Annealing (SA) yang dikombinasikan dengan Tabu Search. Halaman ini terbagi dalam beberapa panel yang saling terintegrasi. Panel Optimization Control berisi kontrol utama untuk memulai/menghentikan proses optimasi dengan progress bar iterasi, serta menampilkan statistik real-time seperti Best Cost, Current Cost, Temperature, Hard Violations, Soft Violations, dan Tabu Hits. Panel Algorithm Parameters menyediakan konfigurasi parameter SA yang terbagi dalam beberapa collapsible section: Core SA Parameters (initial temperature, min temperature, cooling rate, max iterations, hard constraint weight), Reheating Configuration (threshold, factor, max reheats), Tabu Search Configuration (enable/disable, tabu tenure, max tabu list size, aspiration), dan Intensification Configuration. Panel Charts menampilkan visualisasi grafik proses optimasi dengan tab Cost, Temperature, Violations, dan Tabu yang diupdate secara real-time. Bagian bawah terdapat Results Table yang menampilkan riwayat hasil optimasi dengan kemampuan untuk memilih, menghapus, menjalankan ulang, dan mengekspor hasil ke format CSV atau JSON. Setiap hasil optimasi menampilkan metrik lengkap seperti final cost, improvement percentage, hard/soft violations, total iterations, dan duration.

> [Gambar 3.13 Halaman Optimasi]

---

## 3.4 Pembuatan Database **(REVISI PENUH)**

Sub-bab ini menjelaskan rancangan basis data Sistem Informasi Penjadwalan UISI yang diimplementasikan menggunakan **MySQL** dengan **Prisma ORM** sebagai lapisan akses data. Rancangan basis data dirancang untuk:

1. Mendukung **isolasi data per versi akademik** (semester) — sehingga dataset Ganjil 2025/2026 tidak bercampur dengan Genap 2025/2026.
2. Mendukung **multi-actor** dengan audit trail (createdBy/updatedBy di hampir semua tabel master).
3. Mendukung **penjadwalan berbasis slot 50-menit** (1–11 slot per hari) yang fleksibel untuk durasi 50–200 menit.
4. Mendukung **optimasi hybrid SA + TS** dengan pelacakan metrik detail per iterasi untuk analisis konvergensi.
5. Mendukung **job queue asinkron** sehingga optimasi berjalan di worker terpisah dari request API.
6. Mendukung **autentikasi modern** (Better Auth) dengan akun OAuth dan password.

### 1) Gambaran Umum & Skema Relasi

Basis data terdiri dari **22 tabel** yang dikelompokkan menjadi:

- **Tabel Autentikasi (3.2 – 3.5)** — User, Session, Account, Verification. Tabel-tabel ini mengikuti konvensi Better Auth.
- **Tabel Konfigurasi Global (3.6 – 3.7)** — AppSetting, AcademicVersion.
- **Tabel Master (3.8 – 3.12)** — ProgramStudi, Course, CourseClass, Lecturer, Room.
- **Tabel Constraints (3.13)** — LecturerUnavailability.
- **Tabel Junction (3.14 – 3.15)** — CourseLecturer, CourseRoom.
- **Tabel Jadwal (3.16)** — ScheduleEntry.
- **Tabel Optimasi (3.17 – 3.21)** — OptimizationResult, OptimizationIteration, OptimizationOperatorStat, OptimizationViolation, OptimizationJob.
- **Tabel Operasional (3.22 – 3.23)** — ActivityLog, NotificationCursor.

**Relasi utama:**

- `AcademicVersion` adalah **induk scoping** untuk seluruh master data dan jadwal. Setiap `Course`, `Lecturer`, `Room`, `ScheduleEntry`, dan `OptimizationResult` **wajib** ber-FK ke satu `AcademicVersion`.
- `ProgramStudi` adalah entitas **global** (tidak terikat `AcademicVersion`) — program studi relatif stabil lintas semester.
- `Course` berelasi M:N ke `ProgramStudi` melalui `CourseClass` (per kelas paralel yang mengambil). `Course` juga berelasi M:N ke `Lecturer` melalui `CourseLecturer` (per dosen pengampu + posisi) dan M:N ke `Room` melalui `CourseRoom` (per ruangan kandidat).
- `ScheduleEntry` merujuk tepat satu `Course`, satu `Lecturer`, satu `Room`, dan (opsional) satu `OptimizationResult`.
- `OptimizationResult` memiliki banyak `OptimizationIteration` (history per iterasi) dan banyak `ScheduleEntry` (entry jadwal yang dihasilkan).
- `User` menjadi referensi audit (`createdBy`/`updatedBy`) di seluruh master data dan `ActivityLog` untuk jejak aktivitas.

### 2) Daftar Enum **(BARU)**

| Enum | Nilai | Digunakan di |
|------|-------|--------------|
| `SemesterType` | `GANJIL`, `GENAP` | `AcademicVersion.semesterType` |
| `CourseJenis` | `WAJIB`, `PILIHAN` | `Course.jenis` |
| `ClassType` | `PAGI`, `SORE` | `Course.classType` |
| `RoomType` | `THEORY`, `LAB_MULTIMEDIA` | `Room.type` |
| `RoomLocation` | `A`, `B` | `Room.location` |
| `DayOfWeek` | `MONDAY`, `TUESDAY`, `WEDNESDAY`, `THURSDAY`, `FRIDAY`, `SATURDAY`, `SUNDAY` | `ScheduleEntry.day`, `LecturerUnavailability.day` |
| `AlgorithmType` | `SA`, `TS`, `HYBRID` | `OptimizationResult.algorithmType` |
| `OptimizationStatus` | `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED` | `OptimizationResult.status` |
| `JobStatus` | `PENDING`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`, `RETRYING` | `OptimizationJob.status` |
| `ActivityType` | 26 nilai: `OPTIMIZATION_STARTED`, `OPTIMIZATION_COMPLETED`, `OPTIMIZATION_FAILED`, `OPTIMIZATION_CANCELLED`, `OPTIMIZATION_RETRIED`, `OPTIMIZATION_APPLIED`, `OPTIMIZATION_DELETED`, `CONFLICT_DETECTED`, `COURSE_CREATED`/`UPDATED`/`DELETED`, `LECTURER_CREATED`/`UPDATED`/`DELETED`, `ROOM_CREATED`/`UPDATED`/`DELETED`, `SETTINGS_UPDATED`, `SCHEDULE_CREATED`/`UPDATED`/`DELETED`/`BULK_UPDATED`/`CLEARED`, `IMPORT_COMPLETED`, `EXPORT_COMPLETED`, `AUTH_LOGIN`, `AUTH_LOGOUT`, `SYSTEM_ERROR` | `ActivityLog.type` |

---

### a. Tabel User

**Tabel 3.2 Tabel User**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik untuk identitas user |
| `name` | `VARCHAR(255)` | NOT NULL | Nama lengkap user |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL | Alamat email user (untuk login) |
| `emailVerified` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Status verifikasi email |
| `image` | `TEXT` | NULL | URL foto profil user |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `users`
- Tabel ini adalah **tabel inti autentikasi** yang mengikuti konvensi Better Auth. User dapat melakukan login menggunakan email/password atau melalui provider OAuth (lihat Tabel 3.4 Account).

Tabel `User` berfungsi untuk menyimpan informasi pengguna yang terdaftar dalam sistem. Atribut utamanya adalah `id` sebagai Primary Key yang berfungsi sebagai identitas unik setiap pengguna. Kolom `name` menyimpan nama lengkap user, sedangkan `email` digunakan untuk autentikasi dan harus bersifat unik. Kolom `emailVerified` menandakan apakah email user sudah terverifikasi. Kolom `image` menyimpan URL foto profil user. Kolom `createdAt` dan `updatedAt` mencatat waktu pembuatan dan pembaruan data menggunakan format `DATETIME(0)` MySQL. **User juga menjadi referensi audit (`createdBy`/`updatedBy`) di hampir semua tabel master dan sumber `userId` untuk `ActivityLog` serta `OptimizationResult`.**

---

### b. Tabel Session

**Tabel 3.3 Tabel Session**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik untuk identitas sesi |
| `userId` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NOT NULL, ON DELETE CASCADE | Referensi ke user pemilik sesi |
| `token` | `VARCHAR(255)` | UNIQUE, NOT NULL | Token sesi untuk autentikasi |
| `expiresAt` | `DATETIME(0)` | NOT NULL | Waktu kedaluwarsa sesi |
| `ipAddress` | `VARCHAR(255)` | NULL | Alamat IP user saat login |
| `userAgent` | `TEXT` | NULL | Informasi browser/user agent |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `sessions`
- Index: `idx_sessions_userId` pada `userId`.

Tabel `Session` berfungsi untuk mengelola sesi login pengguna dalam sistem. Atribut utamanya adalah `id` sebagai Primary Key, `token` yang berisi token sesi unik untuk autentikasi, dan `expiresAt` yang menentukan waktu kedaluwarsa sesi. Kolom `userId` merupakan Foreign Key yang mereferensi ke tabel `User` dengan constraint `ON DELETE CASCADE` sehingga sesi akan terhapus otomatis jika user dihapus. Kolom `ipAddress` dan `userAgent` menyimpan informasi teknis perangkat user untuk keamanan dan audit. Kolom `createdAt` dan `updatedAt` mencatat waktu pembuatan dan pembaruan sesi.

---

### c. Tabel Account

**Tabel 3.4 Tabel Account**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik untuk identitas akun |
| `userId` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NOT NULL, ON DELETE CASCADE | Referensi ke user pemilik akun |
| `accountId` | `VARCHAR(255)` | NOT NULL | ID akun dari provider OAuth |
| `providerId` | `VARCHAR(255)` | NOT NULL | Nama provider OAuth (Google, GitHub, credential) |
| `accessToken` | `TEXT` | NULL | Token akses OAuth |
| `refreshToken` | `TEXT` | NULL | Token refresh OAuth |
| `idToken` | `TEXT` | NULL | ID token dari OAuth |
| `accessTokenExpiresAt` | `DATETIME(0)` | NULL | Waktu kedaluwarsa access token |
| `refreshTokenExpiresAt` | `DATETIME(0)` | NULL | Waktu kedaluwarsa refresh token |
| `scope` | `TEXT` | NULL | Scope/izin akses OAuth |
| `password` | `VARCHAR(255)` | NULL | Password terenkripsi (untuk login email/password) |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `accounts`
- Index: `idx_accounts_userId` pada `userId`.

Tabel `Account` berfungsi untuk menyimpan informasi akun OAuth dan kredensial login pengguna. Atribut utamanya adalah `id` sebagai Primary Key, `userId` sebagai Foreign Key ke tabel `User` dengan constraint `ON DELETE CASCADE`, `accountId` dan `providerId` yang mengidentifikasi akun di provider OAuth seperti Google atau GitHub (atau `credential` untuk akun email/password). Kolom `accessToken`, `refreshToken`, dan `idToken` menyimpan token autentikasi dari provider OAuth. Kolom `accessTokenExpiresAt` dan `refreshTokenExpiresAt` mencatat waktu kedaluwarsa token. Kolom `password` digunakan untuk menyimpan password terenkripsi (bcrypt) jika user menggunakan metode login email/password. Kolom `createdAt` dan `updatedAt` mencatat waktu pembuatan dan pembaruan akun.

---

### d. Tabel Verification

**Tabel 3.5 Tabel Verification**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik untuk record verifikasi |
| `identifier` | `VARCHAR(255)` | NOT NULL | Identifier (email/telepon) yang akan diverifikasi |
| `value` | `VARCHAR(255)` | NOT NULL | Kode OTP atau token verifikasi |
| `expiresAt` | `DATETIME(0)` | NOT NULL | Waktu kedaluwarsa kode verifikasi |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `verifications`
- Index: `idx_verifications_identifier` pada `identifier`.

Tabel `Verification` berfungsi untuk menyimpan data verifikasi email atau nomor telepon pengguna. Atribut utamanya adalah `id` sebagai Primary Key, `identifier` yang berisi email atau nomor telepon yang akan diverifikasi, dan `value` yang menyimpan kode OTP atau token verifikasi. Kolom `expiresAt` menentukan batas waktu berlaku kode verifikasi agar tidak dapat digunakan setelah waktu tertentu. Tabel ini mendukung proses verifikasi identitas user saat registrasi atau perubahan data kontak (alur Better Auth).

---

### e. Tabel AppSetting **(BARU)**

**Tabel 3.6 Tabel AppSetting**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(50)` | PRIMARY KEY, NOT NULL | Identifier app setting (baris singleton) |
| `activeVersionId` | `VARCHAR(36)` | FOREIGN KEY → `AcademicVersion.id`, NOT NULL | Versi akademik yang sedang aktif |
| `defaultOptimizationPreset` | `VARCHAR(10)` | NOT NULL, DEFAULT `'FAST'` | Preset parameter optimasi default |
| `askOptimizationPresetBeforeStart` | `BOOLEAN` | NOT NULL, DEFAULT `TRUE` | Apakah user diminta memilih preset saat mulai optimasi |
| `optimizationAdvancedOverrides` | `JSON` | NULL | Override parameter advanced optimasi |
| `integrationApiKeyHash` | `VARCHAR(64)` | NULL | Hash SHA-256 API key integrasi eksternal |
| `integrationApiKeyPrefix` | `VARCHAR(24)` | NULL | Prefix API key untuk ditampilkan di UI |
| `integrationApiKeyLastFour` | `VARCHAR(4)` | NULL | 4 karakter terakhir API key untuk identifikasi |
| `integrationApiKeyCreatedAt` | `DATETIME(0)` | NULL | Waktu API key dibuat |
| `integrationApiKeyLastUsedAt` | `DATETIME(0)` | NULL | Waktu API key terakhir digunakan |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `app_settings`

Tabel `AppSetting` menyimpan konfigurasi global aplikasi dalam pola **singleton row** (satu baris). Atribut `activeVersionId` menentukan versi akademik yang sedang aktif dan menjadi konteks default untuk seluruh operasi master data dan penjadwalan. Kolom `defaultOptimizationPreset` dan `askOptimizationPresetBeforeStart` mengontrol perilaku default saat menjalankan optimasi. Kolom `optimizationAdvancedOverrides` (JSON) menyimpan override parameter advanced yang akan dipakai bila user tidak memilih preset. Empat kolom `integrationApiKey*` mengimplementasikan **API key eksternal** untuk akses integrasi (mis. workflow lain di ekosistem UISI) — key disimpan dalam bentuk hash (SHA-256) untuk keamanan, sementara `prefix` dan `lastFour` ditampilkan di UI agar admin dapat mengidentifikasi key tanpa melihat nilai penuh. Kolom `createdAt` dan `updatedAt` mencatat waktu pembuatan dan pembaruan record.

---

### f. Tabel AcademicVersion **(BARU)**

**Tabel 3.7 Tabel AcademicVersion**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik versi akademik |
| `academicYear` | `VARCHAR(9)` | NOT NULL | Tahun akademik (format `YYYY/YYYY`, mis. `2025/2026`) |
| `semesterType` | `ENUM('GANJIL','GENAP')` | NOT NULL | Tipe semester |
| `isActive` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Apakah versi ini versi aktif |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `academic_versions`
- Unique: `@@unique([academicYear, semesterType])` — mencegah duplikasi kombinasi tahun + semester.
- Index: `idx_academic_versions_isActive` pada `isActive` untuk pencarian versi aktif.

Tabel `AcademicVersion` adalah **induk scoping** untuk seluruh master data dan jadwal. Setiap `Course`, `Lecturer`, `Room`, `ScheduleEntry`, dan `OptimizationResult` **wajib** ber-FK ke satu baris di tabel ini. Pendekatan ini memungkinkan sistem mengelola **beberapa periode akademik secara paralel** (mis. import data Ganjil 2025/2026 tanpa mengganggu Genap 2024/2025) dan melakukan **rollback/versioning** dengan mudah. Kolom `isActive` menandai versi yang sedang aktif dan akan otomatis di-reset ke `FALSE` ketika versi lain diaktifkan (logika aktivasi ditangani di service layer). `AppSetting.activeVersionId` menunjuk tepat satu versi aktif.

---

### g. Tabel ProgramStudi **(REVISI)**

**Tabel 3.8 Tabel ProgramStudi**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik program studi |
| `code` | `VARCHAR(10)` | UNIQUE, NOT NULL | Kode program studi (mis. `TI`, `SI`) |
| `name` | `VARCHAR(255)` | NOT NULL | Nama program studi |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |
| `createdBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang membuat record |
| `updatedBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang terakhir memperbarui record |

**Indeks & Map:**
- Map ke tabel MySQL: `program_studi`
- Unique: `@@unique([code])` — kode program studi unik secara global.
- Index: `idx_program_studi_code` pada `code`.

Tabel `ProgramStudi` berfungsi untuk mengelola data program studi yang ada di universitas. **Berbeda dengan tabel master lain, `ProgramStudi` tidak terikat `AcademicVersion` karena program studi relatif stabil lintas semester.** Atribut utamanya adalah `id` sebagai Primary Key yang berfungsi sebagai identitas unik setiap program studi. Kolom `code` menyimpan kode unik program studi seperti `TI` untuk Teknik Informatika, `SI` untuk Sistem Informasi, dan harus bersifat unik secara global. Kolom `name` berisi nama lengkap program studi. Kolom `createdBy` dan `updatedBy` merupakan Foreign Key ke tabel `User` untuk audit trail. Tabel ini menjadi referensi utama untuk `CourseClass` (kelas mana saja yang mengambil mata kuliah tertentu) dan `Lecturer` (homebase prodi dosen).

---

### h. Tabel Course **(REVISI besar)**

**Tabel 3.9 Tabel Course**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik mata kuliah |
| `versionId` | `VARCHAR(36)` | FOREIGN KEY → `AcademicVersion.id`, NOT NULL, ON DELETE CASCADE | Versi akademik pemilik record |
| `audienceSignature` | `VARCHAR(255)` | NOT NULL | Penanda unik audiens (gabungan prodi + kelas paralel) |
| `kelas` | `VARCHAR(255)` | NOT NULL | Label kelas paralel (mis. `A`, `B`, `Reguler`) |
| `code` | `VARCHAR(20)` | NOT NULL | Kode mata kuliah (mis. `IF101`, `GS13RG02`) |
| `name` | `VARCHAR(255)` | NOT NULL | Nama mata kuliah |
| `sks` | `INT` | NOT NULL | Jumlah SKS (1–6) |
| `jenis` | `ENUM('WAJIB','PILIHAN')` | NOT NULL, DEFAULT `WAJIB` | Jenis mata kuliah |
| `peserta` | `INT` | NOT NULL | Jumlah mahasiswa peserta/pendaftar |
| `classType` | `ENUM('PAGI','SORE')` | NOT NULL, DEFAULT `PAGI` | Tipe kelas (shift) |
| `shouldOnTheLab` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Apakah memerlukan ruangan laboratorium |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |
| `createdBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang membuat record |
| `updatedBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang terakhir memperbarui record |

**Indeks & Map:**
- Map ke tabel MySQL: `courses`
- Unique: `@@unique([versionId, code, audienceSignature])` — kode mata kuliah unik per versi + signature.
- Index: `idx_courses_versionId`, `idx_courses_code`, `idx_courses_audienceSignature`, `idx_courses_classType`, `idx_courses_shouldOnTheLab`.

Tabel `Course` berfungsi untuk mengelola data mata kuliah yang ditawarkan pada satu versi akademik. Atribut utamanya adalah `id` sebagai Primary Key. Kolom `versionId` merupakan Foreign Key wajib ke `AcademicVersion` sehingga data mata kuliah terisolasi per semester. **Berbeda dengan rancangan awal, `Course` tidak memiliki Foreign Key langsung ke `ProgramStudi` — relasi ke program studi dikelola secara M:N melalui tabel `CourseClass` (3.10) agar satu mata kuliah dapat diambil oleh beberapa kelas/prodi paralel.** Kolom `audienceSignature` adalah penanda string unik yang merepresentasikan satu kombinasi audiens (kombinasi prodi + kelas paralel) — dua baris `Course` dengan signature berbeda dianggap sebagai dua penugasan berbeda walaupun kode mata kuliahnya sama. Kolom `kelas` menyimpan label kelas paralel (`A`, `B`, `Reguler`, dst.). Kolom `code` berisi kode mata kuliah (mis. `IF101`). Kolom `name` menyimpan nama mata kuliah. Kolom `sks` menunjukkan jumlah SKS (1–6). Kolom `jenis` menggunakan ENUM (`WAJIB`/`PILIHAN`). Kolom `peserta` menyimpan jumlah mahasiswa. Kolom `classType` menggunakan ENUM (`PAGI`/`SORE`). Kolom `shouldOnTheLab` menandai apakah mata kuliah memerlukan laboratorium. Kolom `createdBy` dan `updatedBy` melacak siapa yang membuat dan memperbarui data. Relasi ke dosen pengampu dikelola via `CourseLecturer` (3.14), ke ruangan kandidat via `CourseRoom` (3.15), dan ke kelas/prodi pengambil via `CourseClass` (3.10).

---

### i. Tabel CourseClass **(BARU)**

**Tabel 3.10 Tabel CourseClass**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik record |
| `courseId` | `VARCHAR(36)` | FOREIGN KEY → `Course.id`, NOT NULL, ON DELETE CASCADE | Mata kuliah yang dimaksud |
| `prodiId` | `VARCHAR(36)` | FOREIGN KEY → `ProgramStudi.id`, NOT NULL, ON DELETE CASCADE | Program studi pengambil |
| `className` | `VARCHAR(20)` | NOT NULL | Nama kelas paralel (mis. `A`, `B`, `Reguler`) |
| `sortOrder` | `INT` | NOT NULL | Urutan tampil kelas di UI |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |

**Indeks & Map:**
- Map ke tabel MySQL: `course_classes`
- Unique: `@@unique([courseId, className])` — mencegah duplikasi nama kelas untuk satu course.
- Index: `idx_course_classes_courseId`, `idx_course_classes_courseId_sortOrder`, `idx_course_classes_prodiId`, `idx_course_classes_className`.

Tabel `CourseClass` adalah **tabel junction** yang merepresentasikan relasi many-to-many antara `Course` dan `ProgramStudi` — yaitu daftar kelas/prodi mana saja yang mengambil satu mata kuliah. Setiap baris menyatakan bahwa satu `Course` diambil oleh satu `ProgramStudi` pada `className` tertentu. Field `sortOrder` digunakan untuk menata urutan tampilan kelas di UI (mis. `A` lebih dulu dari `B`). Berkat tabel ini, satu `Course` (mis. Algoritma `IF101`) dapat diambil oleh beberapa kelas paralel dari prodi yang sama atau berbeda tanpa duplikasi baris `Course`.

---

### j. Tabel Lecturer **(REVISI besar)**

**Tabel 3.11 Tabel Lecturer**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik dosen |
| `versionId` | `VARCHAR(36)` | FOREIGN KEY → `AcademicVersion.id`, NOT NULL, ON DELETE CASCADE | Versi akademik pemilik record |
| `code` | `VARCHAR(20)` | NOT NULL | Kode dosen (mis. `DS001`, `NGT`) |
| `name` | `VARCHAR(255)` | NOT NULL | Nama lengkap dosen |
| `prodiId` | `VARCHAR(36)` | FOREIGN KEY → `ProgramStudi.id`, NOT NULL, ON DELETE CASCADE | Program studi homebase dosen |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |
| `createdBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang membuat record |
| `updatedBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang terakhir memperbarui record |

**Indeks & Map:**
- Map ke tabel MySQL: `lecturers`
- Unique: `@@unique([versionId, code])` — kode dosen unik per versi (tidak global agar dosen yang sama dapat muncul kembali di semester baru).
- Index: `idx_lecturers_versionId`, `idx_lecturers_code`, `idx_lecturers_prodiId`.

Tabel `Lecturer` berfungsi untuk mengelola data dosen yang mengajar pada satu versi akademik. Atribut utamanya adalah `id` sebagai Primary Key. Kolom `versionId` merupakan Foreign Key wajib ke `AcademicVersion`. **Berbeda dengan rancangan awal, kode dosen (`code`) tidak unik secara global melainkan hanya unik per `versionId` — pendekatan ini mengantisipasi skenario dosen yang sama mengajar di semester berbeda dengan kode/persetujuan yang mungkin berbeda, dan juga menyederhanakan import Excel per semester.** Kolom `name` menyimpan nama lengkap dosen. Kolom `prodiId` merupakan Foreign Key ke `ProgramStudi` untuk mengetahui homebase program studi dosen. **Tidak ada field `transitTime`, `maxDailyPeriods`, maupun `preferredRoom` di tabel ini — ketiga konsep tersebut tidak diimplementasikan sebagai field persisten; sebaliknya, preferensi/ketidaktersediaan dosen disimpan di tabel `LecturerUnavailability` (3.13) berbasis slot.** Kolom `createdBy` dan `updatedBy` melacak siapa yang membuat dan memperbarui data.

---

### k. Tabel Room **(REVISI)**

**Tabel 3.12 Tabel Room**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik ruangan |
| `versionId` | `VARCHAR(36)` | FOREIGN KEY → `AcademicVersion.id`, NOT NULL, ON DELETE CASCADE | Versi akademik pemilik record |
| `code` | `VARCHAR(20)` | NOT NULL | Kode ruangan (mis. `R101`, `G4-R3`) |
| `name` | `VARCHAR(255)` | NOT NULL | Nama ruangan |
| `location` | `ENUM('A','B')` | NOT NULL | Lokasi gedung (`A` atau `B`) |
| `type` | `ENUM('THEORY','LAB_MULTIMEDIA')` | NOT NULL, DEFAULT `THEORY` | Tipe ruangan |
| `capacity` | `INT` | NOT NULL | Kapasitas maksimum mahasiswa |
| `isActive` | `BOOLEAN` | NOT NULL, DEFAULT `TRUE` | Status aktif ruangan |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |
| `createdBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang membuat record |
| `updatedBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang terakhir memperbarui record |

**Indeks & Map:**
- Map ke tabel MySQL: `rooms`
- Unique: `@@unique([versionId, code])` — kode ruangan unik per versi.
- Index: `idx_rooms_versionId`, `idx_rooms_code`, `idx_rooms_type`, `idx_rooms_capacity`.

Tabel `Room` berfungsi untuk mengelola data ruangan yang digunakan untuk kegiatan perkuliahan pada satu versi akademik. Atribut utamanya adalah `id` sebagai Primary Key. Kolom `versionId` merupakan Foreign Key wajib ke `AcademicVersion`. **Berbeda dengan rancangan awal, kode ruangan (`code`) tidak unik secara global melainkan hanya unik per `versionId`, dan ditambahkan field `location` (ENUM `A`/`B`) untuk menandai gedung/lokasi ruangan — informasi ini digunakan oleh algoritma optimasi untuk menghitung biaya transit antar gedung.** Kolom `type` menggunakan ENUM dengan nilai `THEORY` untuk ruang teori atau `LAB_MULTIMEDIA` untuk laboratorium multimedia. Kolom `capacity` menyimpan kapasitas maksimum. Kolom `isActive` menandai status aktif/non-aktif ruangan. Kolom `createdBy` dan `updatedBy` melacak siapa yang membuat dan memperbarui data.

---

### l. Tabel LecturerUnavailability **(BARU — pengganti LecturerResearchDay + LecturerPreferredTime)**

**Tabel 3.13 Tabel LecturerUnavailability**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik record |
| `lecturerId` | `VARCHAR(36)` | FOREIGN KEY → `Lecturer.id`, NOT NULL, ON DELETE CASCADE | Dosen yang dimaksud |
| `day` | `ENUM('MONDAY',...,'SUNDAY')` | NOT NULL | Hari ketidaktersediaan |
| `startSlot` | `INT` | NOT NULL | Slot mulai (1–11, slot 1 = 07:30) |
| `endSlot` | `INT` | NOT NULL | Slot selesai (inklusif, 1–11) |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |

**Indeks & Map:**
- Map ke tabel MySQL: `lecturer_unavailabilities`
- Unique: `@@unique([lecturerId, day, startSlot, endSlot])` — mencegah duplikasi slot untuk hari yang sama.
- Index: `idx_lecturer_unavailabilities_lecturerId`, `idx_lecturer_unavailabilities_day`.

**Konversi slot → waktu (50 menit/slot, hari mulai 07:30):**
| Slot | Mulai | Selesai |
|------|-------|---------|
| 1 | 07:30 | 08:20 |
| 2 | 08:20 | 09:10 |
| 3 | 09:10 | 10:00 |
| 4 | 10:00 | 10:50 |
| 5 | 10:50 | 11:40 |
| 6 | 11:40 | 12:30 |
| 7 | 12:30 | 13:20 |
| 8 | 13:20 | 14:10 |
| 9 | 14:10 | 15:00 |
| 10 | 15:00 | 15:50 |
| 11 | 15:50 | 16:40 |

Tabel `LecturerUnavailability` berfungsi untuk menyimpan slot-slot waktu di mana dosen **tidak tersedia** untuk mengajar. Atribut utamanya adalah `id` sebagai Primary Key. Kolom `lecturerId` merupakan Foreign Key ke `Lecturer`. Kolom `day` menyimpan hari. Kolom `startSlot` dan `endSlot` menyatakan rentang slot 50-menit (1–11, inklusif di kedua ujung) di mana dosen tidak dapat dijadwalkan. **Tabel ini menggantikan rancangan awal yang memisahkan `LecturerResearchDay` (hari riset) dan `LecturerPreferredTime` (preferensi waktu) — pendekatan unified berbasis slot terbukti lebih ekspresif dan lebih sederhana untuk engine optimasi, karena satu representasi (rentang slot) cukup untuk menyatakan hari libur, hari riset, rapat fakultas, maupun preferensi waktu.** Tabel ini digunakan sebagai **hard constraint** dalam algoritma penjadwalan: move yang menempatkan dosen pada slot unavailability-nya akan langsung dikenai penalti tinggi.

---

### m. Tabel CourseLecturer **(REVISI)**

**Tabel 3.14 Tabel CourseLecturer**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik record |
| `courseId` | `VARCHAR(36)` | FOREIGN KEY → `Course.id`, NOT NULL, ON DELETE CASCADE | Mata kuliah yang dimaksud |
| `lecturerId` | `VARCHAR(36)` | FOREIGN KEY → `Lecturer.id`, NOT NULL, ON DELETE CASCADE | Dosen pengampu |
| `position` | `INT` | NOT NULL | Urutan/posisi dosen (1 = primary, 2 = secondary, dst.) |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |

**Indeks & Map:**
- Map ke tabel MySQL: `course_lecturers`
- Unique: `@@unique([courseId, position])` — satu course tidak boleh memiliki dua dosen pada posisi yang sama.
- Unique: `@@unique([courseId, lecturerId])` — mencegah duplikasi dosen pada course yang sama.
- Index: `idx_course_lecturers_courseId`, `idx_course_lecturers_lecturerId`.

Tabel `CourseLecturer` adalah **tabel junction** yang merepresentasikan relasi many-to-many antara `Course` dan `Lecturer`, sehingga satu mata kuliah dapat diajar oleh beberapa dosen dan satu dosen dapat mengajar beberapa mata kuliah. **Berbeda dengan rancangan awal yang menggunakan ENUM `lecturerType` (`PRIMARY_1`, `PRIMARY_2`, `EXTERNAL_1`, `EXTERNAL_2`), implementasi aktual menggunakan field `position` (INT) yang menyimpan urutan/posisi dosen pengampu — `1` = dosen utama (primary), `2` = dosen kedua, dst. Pendekatan ini lebih fleksibel karena tidak membatasi jumlah dosen dan tidak membedakan dosen internal/ekssternal di level skema (status tersebut dapat diturunkan dari data lain bila diperlukan).** Kolom `createdAt` mencatat waktu pembuatan record.

---

### n. Tabel CourseRoom **(REVISI)**

**Tabel 3.15 Tabel CourseRoom**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik record |
| `courseId` | `VARCHAR(36)` | FOREIGN KEY → `Course.id`, NOT NULL, ON DELETE CASCADE | Mata kuliah yang dimaksud |
| `roomId` | `VARCHAR(36)` | FOREIGN KEY → `Room.id`, NOT NULL, ON DELETE CASCADE | Ruangan kandidat |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |

**Indeks & Map:**
- Map ke tabel MySQL: `course_rooms`
- Unique: `@@unique([courseId, roomId])` — mencegah duplikasi ruangan untuk course yang sama.
- Index: `idx_course_rooms_courseId`, `idx_course_rooms_roomId`.

Tabel `CourseRoom` adalah **tabel junction** yang merepresentasikan relasi many-to-many antara `Course` dan `Room`, sehingga satu mata kuliah dapat menggunakan beberapa ruangan alternatif. **Berbeda dengan rancangan awal yang menyertakan field `priority` (INT 1–5), implementasi aktual tidak menyimpan prioritas ruangan — semua ruangan kandidat dianggap setara pada level skema, dan pemilihan ruangan akhir dilakukan oleh algoritma optimasi berdasarkan kesesuaian tipe (`THEORY` vs `LAB_MULTIMEDIA`), kapasitas vs `Course.peserta`, dan lokasi gedung.** Tabel ini digunakan oleh algoritma optimasi untuk memilih ruangan terbaik. Kolom `createdAt` mencatat waktu pembuatan record.

---

### o. Tabel ScheduleEntry **(REVISI besar)**

**Tabel 3.16 Tabel ScheduleEntry**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik entry jadwal |
| `versionId` | `VARCHAR(36)` | FOREIGN KEY → `AcademicVersion.id`, NOT NULL, ON DELETE CASCADE | Versi akademik pemilik record |
| `courseId` | `VARCHAR(36)` | FOREIGN KEY → `Course.id`, NOT NULL, ON DELETE CASCADE | Mata kuliah yang dijadwalkan |
| `courseCode` | `VARCHAR(50)` | NULL | Kode mata kuliah orijinal dari Excel (mis. `GS13RG02`) |
| `lecturerId` | `VARCHAR(36)` | FOREIGN KEY → `Lecturer.id`, NOT NULL, ON DELETE CASCADE | Dosen pengajar |
| `lecturerCode` | `VARCHAR(50)` | NULL | Kode dosen orijinal dari Excel (mis. `NGT`) |
| `roomId` | `VARCHAR(36)` | FOREIGN KEY → `Room.id`, NOT NULL, ON DELETE CASCADE | Ruangan yang digunakan |
| `roomCode` | `VARCHAR(50)` | NULL | Kode ruangan orijinal dari Excel (mis. `G4-R3`) |
| `day` | `ENUM('MONDAY',...,'SUNDAY')` | NOT NULL | Hari perkuliahan |
| `startSlot` | `INT` | NOT NULL | Slot mulai (1–11) |
| `duration` | `INT` | NOT NULL | Durasi dalam slot (1–4 → 50–200 menit) |
| `startTime` | `VARCHAR(10)` | NULL | Jam mulai konkret (mis. `07:30`) — dihitung dari `startSlot` |
| `endTime` | `VARCHAR(10)` | NULL | Jam selesai konkret (mis. `09:10`) — dihitung dari `startSlot` + `duration` |
| `isOptimized` | `BOOLEAN` | NOT NULL, DEFAULT `TRUE` | Apakah entry berasal dari hasil optimasi (FALSE = input manual) |
| `isManualEdit` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Apakah entry pernah diedit manual pasca-optimasi |
| `optimizationId` | `VARCHAR(36)` | FOREIGN KEY → `OptimizationResult.id`, NULL, ON DELETE CASCADE | Sumber optimasi (jika applicable) |
| `conflictInfo` | `JSON` | NULL | Informasi konflik (jika ada) |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |
| `createdBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User pembuat |
| `updatedBy` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL | User yang memperbarui |

**Indeks & Map:**
- Map ke tabel MySQL: `schedule_entries`
- Index: `idx_schedule_entries_versionId`, `idx_schedule_entries_courseId`, `idx_schedule_entries_courseCode`, `idx_schedule_entries_lecturerId`, `idx_schedule_entries_lecturerCode`, `idx_schedule_entries_roomId`, `idx_schedule_entries_roomCode`, `idx_schedule_entries_day`, `idx_schedule_entries_startSlot`, `idx_schedule_entries_optimizationId`, `idx_schedule_entries_isOptimized`.

Tabel `ScheduleEntry` berfungsi untuk menyimpan satu slot penugasan jadwal (course + lecturer + room + day + time) baik yang dihasilkan oleh algoritma optimasi maupun yang dimasukkan/diedit secara manual. **Berbeda dengan rancangan awal yang menyimpan `startTime`/`endTime` sebagai tipe data `TIME`, implementasi aktual menyimpan keduanya sebagai `VARCHAR(10)` (string `HH:MM`) dan menggunakan field `startSlot` (1–11) + `duration` (1–4) sebagai representasi primer — pendekatan ini menghindari konversi tipe bolak-balik di layer aplikasi dan menjamin konsistensi dengan grid 50-menit yang dipakai di seluruh sistem UI.** Kolom `versionId` menjamin isolasi jadwal per semester. Tiga kolom `*Code` (`courseCode`/`lecturerCode`/`roomCode`) menyimpan kode orijinal dari file Excel impor — field ini penting untuk **traceability** dan **reconciliation** ketika data master berganti nama/kode (mis. dosen resign, kode ruangan berubah) tetapi jadwal historis masih merujuk kode lama. Kolom `isOptimized` membedakan entry yang dihasilkan algoritma (`TRUE`) dengan input manual (`FALSE`). Kolom `isManualEdit` menandai apakah entry pernah diintervensi manual pasca-optimasi (berguna untuk analisis "berapa persen jadwal yang masih sesuai hasil optimasi"). Kolom `optimizationId` merujuk hasil optimasi sumber (jika applicable). Kolom `conflictInfo` (JSON) menyimpan informasi konflik yang terdeteksi (benturan ruangan/dosen, kapasitas tidak cukup, dst.) — field ini digunakan oleh modul deteksi konflik real-time.

---

### p. Tabel OptimizationResult **(REVISI besar)**

**Tabel 3.17 Tabel OptimizationResult**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik hasil optimasi |
| `versionId` | `VARCHAR(36)` | FOREIGN KEY → `AcademicVersion.id`, NOT NULL, ON DELETE CASCADE | Versi akademik scope optimasi |
| `userId` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NOT NULL, ON DELETE CASCADE | User yang menjalankan optimasi |
| `name` | `VARCHAR(255)` | NOT NULL | Nama/keterangan proses optimasi |
| `algorithmType` | `ENUM('SA','TS','HYBRID')` | NOT NULL, DEFAULT `HYBRID` | Tipe algoritma |
| `parameters` | `JSON` | NOT NULL | Parameter SA+TS (temperature, cooling rate, tabu tenure, dst.) |
| `initialCost` | `DECIMAL(10,4)` | NULL | Nilai cost pada solusi awal |
| `finalCost` | `DECIMAL(10,4)` | NULL | Nilai cost pada solusi akhir |
| `improvement` | `DECIMAL(5,2)` | NULL | Persentase perbaikan cost |
| `hardViolations` | `INT` | NOT NULL, DEFAULT `0` | Jumlah pelanggaran hard constraint di solusi akhir |
| `softViolations` | `INT` | NOT NULL, DEFAULT `0` | Jumlah pelanggaran soft constraint di solusi akhir |
| `executionTime` | `INT` | NULL | Waktu eksekusi total (milidetik) |
| `iterations` | `INT` | NULL | Total iterasi yang dijalankan |
| `status` | `ENUM('RUNNING','COMPLETED','FAILED','CANCELLED')` | NOT NULL, DEFAULT `RUNNING` | Status proses optimasi |
| `errorMessage` | `TEXT` | NULL | Pesan error (jika gagal) |
| `convergenceIteration` | `INT` | NULL | Iterasi tempat solusi mulai stabil |
| `totalReheats` | `INT` | NOT NULL, DEFAULT `0` | Total reheating yang terjadi |
| `acceptedMoves` | `INT` | NOT NULL, DEFAULT `0` | Total move yang diterima (kumulatif) |
| `rejectedMoves` | `INT` | NOT NULL, DEFAULT `0` | Total move yang ditolak (kumulatif) |
| `avgIterationTime` | `DECIMAL(10,2)` | NULL | Rata-rata waktu per iterasi (ms) |
| `peakMemoryUsage` | `DECIMAL(10,2)` | NULL | Peak penggunaan memori (MB) |
| `finalTemperature` | `DECIMAL(10,4)` | NULL | Temperature akhir (untuk SA) |
| `canceledAt` | `DATETIME(0)` | NULL | Waktu pembatalan |
| `canceledBy` | `VARCHAR(36)` | NULL | User yang membatalkan |
| `jobId` | `VARCHAR(36)` | FOREIGN KEY → `OptimizationJob.id`, NULL | Job queue yang memproses optimasi ini |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `optimization_results`
- Index: `idx_optimization_results_versionId`, `idx_optimization_results_userId`, `idx_optimization_results_status`, `idx_optimization_results_algorithmType`, `idx_optimization_results_createdAt`, `idx_optimization_results_status_createdAt`, `idx_optimization_results_jobId`.

Tabel `OptimizationResult` berfungsi untuk menyimpan **hasil dan konfigurasi satu proses optimasi jadwal**. Atribut utamanya adalah `id` sebagai Primary Key. Kolom `versionId` merupakan Foreign Key wajib ke `AcademicVersion` — semua Course/Lecturer/Room/ScheduleEntry yang menjadi scope optimasi harus berasal dari versi yang sama. Kolom `userId` merujuk ke user yang memicu optimasi. Kolom `name` menyimpan nama/keterangan bebas. **Berbeda dengan rancangan awal, tipe algoritma (`algorithmType` ENUM `SA`/`TS`/`HYBRID`) disimpan sebagai field dedicated (bukan hanya di narasi) sehingga UI dapat memfilter riwayat optimasi berdasarkan algoritma. Field `appliedToSchedule` dan `appliedAt` dari rancangan awal dihapus — status penerapan hasil tidak disimpan sebagai flag di tabel ini, melainkan disimpulkan dari ada/tidaknya `ScheduleEntry` yang ber-`optimizationId` ke result ini.** Field-field Phase 5 (`convergenceIteration`, `totalReheats`, `acceptedMoves`/`rejectedMoves`, `avgIterationTime`, `peakMemoryUsage`, `finalTemperature`, `canceledAt`/`canceledBy`) menyediakan metrik performa lengkap yang digunakan untuk halaman monitoring dan tuning parameter. Kolom `jobId` merujuk ke `OptimizationJob` (3.21) yang memproses optimasi ini secara asinkron di worker.

---

### q. Tabel OptimizationIteration **(REVISI besar)**

**Tabel 3.18 Tabel OptimizationIteration**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik record iterasi |
| `optimizationId` | `VARCHAR(36)` | FOREIGN KEY → `OptimizationResult.id`, NOT NULL, ON DELETE CASCADE | Optimasi induk |
| `iteration` | `INT` | NOT NULL | Nomor iterasi (1-based) |
| `cost` | `DECIMAL(10,4)` | NOT NULL | Nilai cost pada iterasi ini |
| `bestCost` | `DECIMAL(10,4)` | NULL | Best cost sampai iterasi ini (untuk grafik konvergensi) |
| `temperature` | `DECIMAL(10,4)` | NULL | Temperature saat ini (untuk SA) |
| `hardViolations` | `INT` | NOT NULL, DEFAULT `0` | Hard violations pada iterasi ini |
| `softViolations` | `INT` | NOT NULL, DEFAULT `0` | Soft violations pada iterasi ini |
| `tabuHits` | `INT` | NOT NULL, DEFAULT `0` | Jumlah move yang ditolak tabu pada iterasi ini |
| `tabuSize` | `INT` | NOT NULL, DEFAULT `0` | Ukuran tabu list saat ini |
| `tabuListSize` | `INT` | NOT NULL, DEFAULT `0` | Ukuran tabu list (legacy, diselaraskan dengan `tabuSize`) |
| `isReheating` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Apakah reheating terjadi pada iterasi ini |
| `deltaCost` | `DECIMAL(10,4)` | NULL | Perubahan cost dari iterasi sebelumnya |
| `improvement` | `DECIMAL(5,2)` | NULL | Persentase improvement pada iterasi ini |
| `coolingRate` | `DECIMAL(10,6)` | NULL | Cooling rate yang sedang berlaku |
| `acceptanceProb` | `DECIMAL(5,4)` | NULL | Probabilitas penerimaan move (0–1) |
| `acceptedMoves` | `INT` | NOT NULL, DEFAULT `0` | Kumulatif accepted moves sampai iterasi ini |
| `rejectedMoves` | `INT` | NOT NULL, DEFAULT `0` | Kumulatif rejected moves sampai iterasi ini |
| `totalReheats` | `INT` | NOT NULL, DEFAULT `0` | Total reheats sampai iterasi ini |
| `stagnationCount` | `INT` | NOT NULL, DEFAULT `0` | Counter stagnasi (untuk trigger reheating) |
| `phase` | `VARCHAR(20)` | NULL | Fase algoritma (`phase1`, `phase2`, dst.) |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu iterasi dicatat |

**Indeks & Map:**
- Map ke tabel MySQL: `optimization_iterations`
- Unique: `@@unique([optimizationId, iteration])` — mencegah duplikasi nomor iterasi per optimasi.
- Index: `idx_optimization_iterations_optimizationId`, `idx_optimization_iterations_iteration`, `idx_optimization_iterations_optimizationId_createdAt`.

Tabel `OptimizationIteration` berfungsi untuk menyimpan **snapshot per iterasi** selama proses optimasi berlangsung, yang digunakan untuk visualisasi grafik konvergensi dan analisis perilaku algoritma. **Berbeda dengan rancangan awal yang menyimpan `createdAt` sebagai `INT` (salah tipe) dan hanya memiliki `acceptedMove` (BOOLEAN) + `moveType` (VARCHAR), implementasi aktual menyimpan `createdAt` sebagai `DATETIME(0)` dan menyediakan 18 field metrik detail — `acceptedMove`/`moveType` dihapus dan digantikan oleh `acceptedMoves`/`rejectedMoves` (INT kumulatif) dan `phase` (VARCHAR 20) yang lebih informatif untuk analisis post-mortem.** Field-field `cost`, `bestCost`, `temperature` adalah data primer untuk grafik. Field `tabuHits`/`tabuSize`/`tabuListSize` mendukung analisis Tabu Search. Field `isReheating`, `totalReheats`, `stagnationCount` melacak dinamika reheating. Field `deltaCost`, `improvement`, `coolingRate`, `acceptanceProb` adalah metrik turunan yang memperkaya grafik. Tabel ini memungkinkan audit lengkap terhadap perilaku algoritma dan mendukung tuning parameter yang lebih akurat di iterasi pengembangan selanjutnya.

---

### r. Tabel OptimizationOperatorStat **(BARU)**

**Tabel 3.19 Tabel OptimizationOperatorStat**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik record |
| `optimizationId` | `VARCHAR(36)` | FOREIGN KEY → `OptimizationResult.id`, NOT NULL, ON DELETE CASCADE | Optimasi induk |
| `operatorName` | `VARCHAR(100)` | NOT NULL | Nama operator hyper-heuristic (mis. `swap`, `move`, `insert`, `relocate`) |
| `attempts` | `INT` | NOT NULL, DEFAULT `0` | Total percobaan operator |
| `improvements` | `INT` | NOT NULL, DEFAULT `0` | Percobaan yang menghasilkan perbaikan cost |
| `accepted` | `INT` | NOT NULL, DEFAULT `0` | Percobaan yang diterima |
| `successRate` | `DECIMAL(5,2)` | NOT NULL | Persentase keberhasilan (improvements / attempts) |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `optimization_operator_stats`
- Unique: `@@unique([optimizationId, operatorName])` — satu statistik per operator per optimasi.
- Index: `idx_optimization_operator_stats_optimizationId`.

Tabel `OptimizationOperatorStat` menyimpan **statistik per operator hyper-heuristic** (mis. `swap`, `move`, `insert`, `relocate`) untuk satu optimasi. Data ini digunakan oleh **Roulette Wheel Selection** untuk memilih operator secara adaptif di iterasi berikutnya — operator dengan `successRate` lebih tinggi akan mendapat bobot pemilihan lebih besar. Field `attempts`, `improvements`, `accepted`, dan `successRate` memberikan gambaran efektivitas setiap operator pada konteks data spesifik optimasi tersebut.

---

### s. Tabel OptimizationViolation **(BARU)**

**Tabel 3.20 Tabel OptimizationViolation**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik record |
| `optimizationId` | `VARCHAR(36)` | FOREIGN KEY → `OptimizationResult.id`, NOT NULL, ON DELETE CASCADE | Optimasi induk |
| `constraintType` | `VARCHAR(10)` | NOT NULL | Tipe constraint (`hard` / `soft`) |
| `constraintName` | `VARCHAR(100)` | NOT NULL | Nama constraint (mis. `lecturer_double_booking`, `room_capacity`) |
| `description` | `TEXT` | NULL | Deskripsi pelanggaran |
| `penalty` | `DECIMAL(10,4)` | NOT NULL, DEFAULT `0` | Penalty yang dikenakan untuk pelanggaran ini |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |

**Indeks & Map:**
- Map ke tabel MySQL: `optimization_violations`
- Index: `idx_optimization_violations_optimizationId`, `idx_optimization_violations_constraintType`.

Tabel `OptimizationViolation` menyimpan daftar **pelanggaran constraint** yang terdeteksi pada solusi akhir sebuah optimasi. Setiap baris mendokumentasikan satu jenis pelanggaran (mis. `lecturer_double_booking`, `room_capacity_exceeded`, `lecturer_unavailability`) beserta penalty yang dihitung. Data ini ditampilkan di halaman hasil optimasi untuk membantu admin memahami jenis konflik yang masih tersisa dan menjadi dasar untuk iterasi tuning parameter (mis. menaikkan bobot hard constraint tertentu).

---

### t. Tabel OptimizationJob **(BARU)**

**Tabel 3.21 Tabel OptimizationJob**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik job |
| `jobName` | `VARCHAR(255)` | NOT NULL | Nama job (mis. `optimization-run`) |
| `status` | `ENUM('PENDING','RUNNING','COMPLETED','FAILED','CANCELLED','RETRYING')` | NOT NULL, DEFAULT `PENDING` | Status job |
| `priority` | `INT` | NOT NULL, DEFAULT `5` | Prioritas (1–10; 1 = tertinggi) |
| `data` | `JSON` | NOT NULL | Data konfigurasi job (parameter, scope, dst.) |
| `progress` | `INT` | NOT NULL, DEFAULT `0` | Progress 0–100 |
| `progressData` | `JSON` | NULL | Detail progress (iterasi saat ini, cost, dst.) |
| `errorMessage` | `TEXT` | NULL | Pesan error (jika gagal) |
| `errorStack` | `TEXT` | NULL | Stack trace error (untuk debugging) |
| `startedAt` | `DATETIME(0)` | NULL | Waktu mulai dieksekusi |
| `completedAt` | `DATETIME(0)` | NULL | Waktu selesai |
| `failedAt` | `DATETIME(0)` | NULL | Waktu gagal |
| `attempts` | `INT` | NOT NULL, DEFAULT `0` | Jumlah percobaan |
| `maxAttempts` | `INT` | NOT NULL, DEFAULT `3` | Batas maksimal percobaan |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu pembuatan record |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan record |

**Indeks & Map:**
- Map ke tabel MySQL: `optimization_jobs`
- Index: `idx_optimization_jobs_status`, `idx_optimization_jobs_priority`, `idx_optimization_jobs_createdAt`, `idx_optimization_jobs_status_priority_createdAt` (komposit untuk antrian).

Tabel `OptimizationJob` mengimplementasikan **antrian job (job queue)** yang menjalankan proses optimasi secara asinkron di worker terpisah dari request API. Pola ini memastikan endpoint API tetap responsif meski optimasi memakan waktu lama. Field `priority` mendukung penjadwalan job (1 = tertinggi). Field `progress` dan `progressData` digunakan untuk **real-time monitoring** di UI. Field `attempts`/`maxAttempts` mengimplementasikan **retry policy** otomatis. Relasi ke `OptimizationResult` (1:N — satu job bisa memproduksi satu result) memungkinkan penelusuran balik job mana yang menghasilkan result tertentu. Tabel ini adalah bukti transisi dari eksekusi optimasi sinkron (lama) ke eksekusi asinkron (sekarang) untuk meningkatkan UX dan reliabilitas.

---

### u. Tabel ActivityLog **(BARU)**

**Tabel 3.22 Tabel ActivityLog**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `id` | `VARCHAR(36)` | PRIMARY KEY, NOT NULL | UUID unik log entry |
| `userId` | `VARCHAR(36)` | FOREIGN KEY → `User.id`, NULL, ON DELETE SET NULL | User yang melakukan aktivitas (NULL untuk event sistem) |
| `type` | `ENUM('OPTIMIZATION_STARTED', ... 'SYSTEM_ERROR')` | NOT NULL | Tipe aktivitas (26 nilai) |
| `description` | `TEXT` | NOT NULL | Deskripsi aktivitas |
| `metadata` | `JSON` | NULL | Data tambahan (ID entitas terkait, payload, dst.) |
| `createdAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW()` | Waktu aktivitas |

**Indeks & Map:**
- Map ke tabel MySQL: `activity_logs`
- Index: `idx_activity_logs_userId`, `idx_activity_logs_type`, `idx_activity_logs_createdAt`.

Tabel `ActivityLog` berfungsi sebagai **audit trail** seluruh aktivitas signifikan dalam sistem. Enum `ActivityType` mencakup 26 nilai yang mencakup domain event mulai dari siklus optimasi (`OPTIMIZATION_STARTED` → `OPTIMIZATION_COMPLETED`/`FAILED`/`CANCELLED`/`RETRIED`/`APPLIED`/`DELETED`), CRUD master data (`COURSE_*`/`LECTURER_*`/`ROOM_*`), manajemen jadwal (`SCHEDULE_*`), import/export, autentikasi (`AUTH_LOGIN`/`AUTH_LOGOUT`), hingga error sistem (`SYSTEM_ERROR`). Field `metadata` (JSON) menyimpan data terstruktur任意 (mis. `{courseId: "...", before: {...}, after: {...}}` untuk event `COURSE_UPDATED`). `ON DELETE SET NULL` pada `userId` menjamin log tetap ada walau user dihapus. Tabel ini adalah dasar untuk **notification center** (KF-20) dan halaman audit admin.

---

### v. Tabel NotificationCursor **(BARU)**

**Tabel 3.23 Tabel NotificationCursor**

| Nama Kolom | Tipe Data | Constraint | Keterangan |
|------------|-----------|------------|------------|
| `userId` | `VARCHAR(36)` | PRIMARY KEY, FOREIGN KEY → `User.id`, NOT NULL, ON DELETE CASCADE | User pemilik cursor |
| `lastReadAt` | `DATETIME(0)` | NULL | Timestamp aktivitas terakhir yang sudah dibaca user |
| `updatedAt` | `DATETIME(0)` | NOT NULL, DEFAULT `NOW() ON UPDATE NOW()` | Waktu pembaruan cursor |

**Indeks & Map:**
- Map ke tabel MySQL: `notification_cursors`

Tabel `NotificationCursor` menyimpan **penanda "sudah dibaca" per user** untuk notification center (KF-20). Berelasi 1:1 dengan `User` (`userId` sekaligus Primary Key dan Foreign Key). Kolom `lastReadAt` mencatat timestamp aktivitas terakhir yang sudah ditandai dibaca oleh user. UI notification center menghitung jumlah unread dengan `COUNT(ActivityLog WHERE createdAt > NotificationCursor.lastReadAt)`. Desain ini **scalable** — tidak perlu enumerasi setiap notifikasi per user; cukup satu timestamp per user.

---

## 3.5 Perancangan Sistem **(TETAP)**

Sistem Informasi Penjadwalan pada Kampus UISI ini dikembangkan menggunakan React 19 sebagai frontend, TanStack Start sebagai framework full-stack, serta database MySQL dengan Prisma ORM sebagai basis penyimpanan data. React 19 dipilih karena kemampuannya dalam menyediakan model pemrograman yang deklaratif dan modern, seperti concurrent rendering yang menjaga aplikasi tetap responsif, serta komponen-based architecture yang memudahkan pengembangan fitur penjadwalan yang kompleks. Dengan TanStack Start, pengembangan API dapat dilakukan secara efisien melalui server functions yang mendukung komunikasi antara frontend dan backend dengan type-safety yang ketat, sekaligus menyediakan fitur server-side rendering untuk performa loading yang optimal.

Sementara itu, untuk pengelolaan tampilan antarmuka, digunakan Tailwind CSS sebagai framework styling utility-first yang menghasilkan tampilan yang konsisten dan responsif, serta Shadcn UI yang menyediakan komponen-komponen siap pakai seperti dialog, calendar, dan table yang relevan untuk kebutuhan sistem penjadwalan. TanStack Query juga digunakan untuk manajemen data dari server secara deklaratif, mencakup caching, sinkronisasi, dan pembaruan data secara otomatis sehingga interaksi pengguna menjadi lebih responsif.

Untuk sistem basis data, MySQL dipilih karena keandalannya dalam menangani volume data yang besar serta kompatibilitasnya dengan Prisma ORM yang menyederhanakan akses dan pengelolaan database. Prisma menyediakan type-safe database client yang digenerate otomatis dari schema definition, memastikan setiap query terdokumentasi dengan baik dan menjaga integritas data penjadwalan. **Rancangan basis data mengikuti pola yang dijelaskan pada Sub-bab 3.4 — 22 tabel yang dikelompokkan ke dalam autentikasi, konfigurasi global, master data, constraints, junction, jadwal, optimasi, dan operasional — dengan Prisma sebagai single source of truth.** Selain itu, NestJS digunakan sebagai framework backend utama yang menyediakan arsitektur modular dan scalable, sementara Better Auth digunakan untuk menangani autentikasi dan otorisasi pengguna dengan mengikuti security best practices. **Worker service (`apps/worker`) menjalankan proses optimasi asinkron dengan memantau `OptimizationJob` dari antrian MySQL, sehingga endpoint API tetap responsif selama optimasi berjalan.** Dengan arsitektur teknologi ini, Sistem Informasi Penjadwalan pada Kampus UISI diharapkan dapat memberikan pengalaman pengguna yang optimal, meningkatkan efisiensi dalam proses penjadwalan, serta memastikan sistem dapat berjalan dengan performa yang tinggi dan keamanan yang terjamin.

---

## 3.6 Pengujian Sistem **(TETAP)**

Pengujian sistem dilakukan dengan menggunakan Black Box Testing dan User Acceptance Test (UAT), yang bertujuan untuk mengevaluasi apakah sistem telah memenuhi ekspektasi pengguna akhir dan dapat digunakan secara efektif dalam lingkungan yang sesungguhnya.

Black Box Testing dilakukan untuk menguji fungsionalitas sistem tanpa melihat struktur internal kode program, berfokus pada input dan output untuk memastikan setiap fitur berjalan sesuai spesifikasi yang telah ditentukan. Skenario pengujian mencakup 15 fitur utama, meliputi autentikasi, manajemen dosen, manajemen mata kuliah, manajemen ruangan, optimasi jadwal, penyusunan manual, deteksi konflik, export data, riwayat optimasi, dan konfigurasi sistem. Seluruh skenario pengujian menghasilkan status Pass sesuai hasil yang diharapkan.

Dalam proses UAT, pengguna dari bagian Administrasi Akademik UISI diberikan akses penuh ke sistem untuk menguji berbagai fitur dan fungsionalitas yang telah dikembangkan. Tahapan pengujian mencakup berbagai skenario penggunaan, mulai dari autentikasi pengguna, import data master, **manajemen versi akademik (KF-19)**, konfigurasi parameter algoritma, proses optimasi jadwal, hingga penyesuaian manual dan export hasil jadwal. Setiap skenario diuji untuk memastikan bahwa sistem merespons dengan benar terhadap input yang diberikan dan tidak mengalami kesalahan yang dapat menghambat kinerja sistem. Jika ditemukan bug atau ketidaksesuaian dengan kebutuhan pengguna, maka dilakukan perbaikan dan iterasi ulang hingga sistem dianggap stabil dan siap digunakan.
