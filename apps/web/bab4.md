# BAB 4
# IMPLEMENTASI DAN PENGUJIAN SISTEM

Bab ini menjelaskan implementasi Sistem Informasi Penjadwalan Kuliah UISI
(SIJAKU) berdasarkan rancangan yang telah disusun pada bab sebelumnya.
Pembahasan difokuskan pada arsitektur implementasi sistem dan lingkungan
implementasi yang digunakan selama proses pengembangan dan operasional sistem.
Dengan penjelasan ini, implementasi SIJAKU dapat dipahami tidak hanya dari
sisi antarmuka pengguna, tetapi juga dari hubungan antar layanan, mekanisme
pemrosesan optimasi, serta infrastruktur perangkat keras dan perangkat lunak
yang mendukung sistem.

## 4.1 Arsitektur dan Lingkungan Implementasi Sistem

Subbab ini menjelaskan bentuk implementasi nyata SIJAKU berdasarkan kode
program dan konfigurasi deployment yang digunakan. Secara umum, SIJAKU
dibangun menggunakan arsitektur client-server berbasis web yang dipisahkan
menjadi beberapa layanan utama, yaitu aplikasi frontend, layanan backend API,
worker optimasi, basis data, dan layanan antrean. Pemisahan ini dilakukan agar
proses pengelolaan data akademik dan proses optimasi jadwal dapat berjalan
secara terstruktur, modular, dan lebih mudah dipelihara.

Pada lapisan antarmuka pengguna, SIJAKU diakses melalui aplikasi web yang
dibangun menggunakan TanStack Start dan React 19. Lapisan ini bertanggung
jawab menampilkan halaman login, dashboard, pengelolaan data master, data
jadwal, monitoring proses optimasi, serta visualisasi hasil jadwal. Untuk
mendukung tampilan antarmuka yang konsisten dan responsif, frontend
memanfaatkan Tailwind CSS serta komponen UI yang terintegrasi pada aplikasi.
Frontend juga menggunakan mekanisme komunikasi HTTP untuk operasi data umum
dan WebSocket untuk menerima pembaruan progres optimasi secara real-time.

Pada lapisan layanan aplikasi, SIJAKU menggunakan NestJS sebagai backend
utama. Layanan ini menyediakan REST API untuk pengelolaan data program studi,
dosen, mata kuliah, ruangan, jadwal, pengaturan sistem, dan hasil optimasi.
Selain itu, backend juga menangani autentikasi menggunakan Better Auth,
validasi data masukan, dokumentasi API melalui Swagger, dan gateway
Socket.IO untuk distribusi progres optimasi ke pengguna. Dalam implementasi
saat ini, layanan API dijalankan pada port `3000` dan menjadi penghubung utama
antara frontend, basis data, dan worker optimasi.

Pada lapisan pemrosesan optimasi, SIJAKU menggunakan worker terpisah yang
berjalan sebagai background service berbasis Bun. Worker ini memanfaatkan
BullMQ untuk mengonsumsi antrean pekerjaan optimasi dari Redis. Setelah
menerima pekerjaan optimasi, worker akan membaca data master dari basis data,
menyusun state penjadwalan, menjalankan evaluasi constraint, memproses iterasi
optimasi, menyimpan hasil optimasi ke basis data, dan mengirimkan informasi
progres melalui infrastruktur antrean yang kemudian diteruskan ke pengguna
melalui gateway WebSocket pada layanan API. Pemisahan worker dari layanan API
dilakukan agar proses optimasi yang bersifat komputasional tidak mengganggu
responsivitas layanan utama yang digunakan pengguna.

Pada lapisan data dan infrastruktur, SIJAKU menggunakan MySQL sebagai basis
data utama dan Redis sebagai layanan pendukung antrean pekerjaan. MySQL
menyimpan data pengguna, sesi autentikasi, data akademik, entri jadwal, hasil
optimasi, statistik iterasi, pelanggaran constraint, serta log aktivitas
sistem. Redis digunakan untuk menampung antrean pekerjaan optimasi sekaligus
menjadi media pertukaran status dan progres proses optimasi secara real-time.
Akses data pada MySQL dikelola menggunakan Prisma ORM sehingga interaksi data
lebih terstruktur dan type-safe.

Untuk lingkungan produksi, arsitektur implementasi SIJAKU menggunakan Nginx
sebagai reverse proxy yang meneruskan trafik ke layanan web dan layanan API.
Berdasarkan konfigurasi deployment, aplikasi web dijalankan pada port `3001`,
sedangkan layanan API dijalankan pada port `3000`. Worker optimasi dijalankan
sebagai service terpisah dan tetap terhubung ke MySQL dan Redis. Seluruh
service produksi dikelola menggunakan `systemd`, sehingga proses start,
restart, dan monitoring dasar layanan dapat dilakukan secara terpusat pada
server.

Alur kerja implementasi sistem dimulai saat pengguna mengakses aplikasi web
SIJAKU melalui browser. Permintaan pengguna untuk membaca, menambah, mengubah,
atau menghapus data akan dikirim dari frontend ke backend API melalui HTTP.
Backend kemudian memproses permintaan tersebut dan berinteraksi dengan MySQL
untuk membaca atau menyimpan data. Ketika pengguna menjalankan optimasi
jadwal, backend API tidak memproses optimasi secara langsung, melainkan
mendaftarkan pekerjaan ke dalam antrean Redis melalui BullMQ. Worker optimasi
kemudian mengambil pekerjaan tersebut, menjalankan proses optimasi, menyimpan
hasil dan statistik iterasi ke MySQL, lalu memperbarui progres pekerjaan.
Progres ini diterima oleh layanan API dan diteruskan ke frontend melalui
WebSocket, sehingga pengguna dapat memantau perkembangan optimasi secara
real-time sampai proses selesai.

Secara ringkas, hubungan antar komponen SIJAKU dapat digambarkan sebagai:

```text
Pengguna
   |
   v
Aplikasi Web SIJAKU (TanStack Start + React)
   |
   +--> HTTP --> NestJS API --> MySQL
   |
   +--> WebSocket <-------------+
                                |
NestJS API --> Redis/BullMQ --> Worker Optimasi --> MySQL
                                |
                                +--> Progres optimasi --> Redis/API Gateway
```

Arsitektur tersebut menunjukkan bahwa SIJAKU tidak hanya berfungsi sebagai
aplikasi CRUD berbasis web, tetapi juga sebagai sistem penjadwalan yang
memisahkan layanan transaksi pengguna dari layanan komputasi optimasi. Dengan
pendekatan ini, sistem menjadi lebih modular, lebih mudah dikembangkan, dan
lebih sesuai untuk menangani proses optimasi yang membutuhkan waktu eksekusi
lebih panjang dibandingkan proses administrasi data biasa.

## 4.1.1 Lingkungan Implementasi (Spesifikasi Perangkat Keras dan Lunak)

Lingkungan implementasi SIJAKU terdiri atas dua konteks utama, yaitu
lingkungan pengembangan lokal yang digunakan selama proses implementasi dan
pengujian, serta lingkungan server produksi yang digunakan untuk menjalankan
aplikasi secara operasional. Pemisahan ini penting untuk menunjukkan bahwa
sistem diuji dan dikembangkan pada perangkat yang berbeda dengan perangkat
yang dipakai untuk deployment produksi.

Spesifikasi perangkat keras pada lingkungan pengembangan lokal disajikan pada
Tabel 4.1. Lingkungan ini digunakan untuk proses pengembangan kode, debugging,
pengujian fitur, dan build aplikasi.

| Komponen | Spesifikasi |
| --- | --- |
| Nama host | `emmanuelabayor@ade` |
| Sistem operasi | Ubuntu 24.04.4 LTS (Noble Numbat) x86_64 |
| Platform | Windows Subsystem for Linux 2 (WSL2) |
| Kernel | Linux 6.6.87.2-microsoft-standard-WSL2 |
| Prosesor | 11th Gen Intel Core i5-11400H, 12 thread, 2.69 GHz |
| GPU | NVIDIA GeForce RTX 3050 Laptop GPU dan Intel UHD Graphics |
| Memori | 15.40 GB RAM |
| Penyimpanan utama | 1006.85 GB total, 71.12 GB terpakai, format `ext4` |
| Penyimpanan tambahan | 475.52 GB total, 356.82 GB terpakai, mount `/mnt/c` |
| Resolusi layar | 1920 x 1080 piksel, 60 Hz |
| Terminal | Windows Terminal |

Tabel 4.1 Spesifikasi perangkat keras lingkungan pengembangan lokal

Spesifikasi perangkat keras pada lingkungan server produksi disajikan pada
Tabel 4.2. Lingkungan ini digunakan untuk menjalankan layanan web, API,
worker, serta dependensi infrastruktur server secara terpusat.

| Komponen | Spesifikasi |
| --- | --- |
| Nama host | `root@sijaku` |
| Sistem operasi | Ubuntu 24.04.4 LTS (Noble Numbat) x86_64 |
| Kernel | Linux 6.8.0 |
| Prosesor | AMD EPYC 7401P 24-Core, terdeteksi 4 vCPU @ 1.70 GHz |
| GPU | Mesa llvmpipe (LLVM 20.1.2, 256 bits) |
| Memori | 7.81 GB RAM |
| Penyimpanan | 98.30 GB total, 9.19 GB terpakai, format `ext4` |
| Swap | Tidak diaktifkan |
| Uptime saat observasi | 8 hari 58 menit |

Tabel 4.2 Spesifikasi perangkat keras server produksi

Selain perangkat keras, implementasi SIJAKU juga didukung oleh beberapa
perangkat lunak utama yang membentuk lingkungan pengembangan dan operasional
sistem. Spesifikasi perangkat lunak utama tersebut disajikan pada Tabel 4.3.

| Kategori | Perangkat lunak | Versi | Fungsi utama |
| --- | --- | --- | --- |
| Sistem operasi lokal | Ubuntu | 24.04.4 LTS | Lingkungan pengembangan lokal |
| Sistem operasi produksi | Ubuntu | 24.04.4 LTS | Lingkungan server produksi |
| JavaScript runtime | Bun | 1.4.0 | Menjalankan workspace monorepo dan worker |
| JavaScript runtime | Node.js | v24.11.1 | Menjalankan dependensi ekosistem JavaScript |
| Frontend framework | React | 19.2.4 | Membangun antarmuka pengguna |
| Full-stack web framework | TanStack Start | 1.167.5 | Menjalankan aplikasi web SIJAKU |
| Backend framework | NestJS | 11.1.17 | Menyediakan REST API dan WebSocket gateway |
| ORM | Prisma | 7.5.0 | Akses basis data secara type-safe |
| Sistem basis data | MySQL | 8.0.46 | Penyimpanan data utama sistem |
| In-memory data store | Redis | 7.0.15 | Antrean pekerjaan dan progres real-time |
| Autentikasi | Better Auth | 1.5.6 | Login, sesi, dan kontrol autentikasi |
| Komunikasi real-time | Socket.IO | 4.8.3 | Distribusi progres optimasi ke frontend |
| Job queue | BullMQ | 5.71.0 | Manajemen antrean optimasi |
| Reverse proxy | Nginx | Tidak dispesifikkan | Routing trafik produksi |
| Service manager | `systemd` | Tidak dispesifikkan | Menjalankan service produksi |
| Version control | Git | 2.43.0 | Pengelolaan kode sumber |

Tabel 4.3 Spesifikasi perangkat lunak lingkungan implementasi SIJAKU

Berdasarkan spesifikasi tersebut, dapat dilihat bahwa implementasi SIJAKU
memanfaatkan stack perangkat lunak modern yang saling terintegrasi. React dan
TanStack Start digunakan untuk membangun antarmuka aplikasi web, sedangkan
NestJS menangani layanan backend dan komunikasi real-time. Prisma berperan
sebagai penghubung antara aplikasi dan basis data MySQL. Redis dan BullMQ
digunakan untuk menangani antrean pekerjaan optimasi sehingga proses optimasi
dapat dipisahkan dari layanan utama. Sementara itu, Nginx dan `systemd`
digunakan pada lingkungan produksi untuk mendukung routing trafik dan
pengelolaan service secara terpusat.

Dengan lingkungan implementasi tersebut, SIJAKU memiliki fondasi teknis yang
mendukung proses pengembangan, pengujian, dan operasional sistem secara
konsisten. Perbedaan antara lingkungan lokal dan produksi juga menunjukkan
bahwa sistem dirancang agar dapat dikembangkan pada perangkat pribadi, tetapi
tetap dapat dijalankan secara stabil pada server produksi yang lebih terfokus
untuk kebutuhan layanan.

## 4.1.2 Arsitektur Sistem Berbasis REST API

Subbab ini membahas implementasi SIJAKU dari sudut pandang arsitektur layanan
berbasis REST API. Fokus pembahasan mencakup struktur endpoint pada backend
NestJS, mekanisme komunikasi asinkron menggunakan BullMQ, dan distribusi
informasi real-time melalui WebSocket. Ketiga komponen ini saling melengkapi:
REST API digunakan untuk operasi request-response, BullMQ digunakan untuk
proses komputasi yang berjalan di latar belakang, dan WebSocket digunakan
untuk mengirimkan pembaruan status tanpa menunggu permintaan baru dari
pengguna.

Pada sisi backend, SIJAKU dibangun menggunakan NestJS dengan pendekatan
modular. Setiap domain utama sistem ditempatkan pada modul tersendiri sehingga
endpoint yang dihasilkan lebih terorganisasi. Berdasarkan implementasi saat
ini, layanan API mencakup modul autentikasi, program studi, dosen, mata
kuliah, ruangan, jadwal, optimasi, dashboard, monitoring, pengaturan sistem,
import data, dan integrasi. Dengan pendekatan tersebut, setiap kelompok
endpoint memiliki tanggung jawab yang jelas dan dapat dikembangkan secara
independen tanpa mengganggu modul lainnya.

Secara fungsional, endpoint REST API pada SIJAKU dapat dikelompokkan menjadi
beberapa kategori utama. Kelompok pertama adalah endpoint autentikasi yang
berada pada prefiks `/api/auth` dan digunakan untuk login, logout, pengelolaan
sesi, perubahan profil pengguna, serta reset kata sandi. Kelompok kedua adalah
endpoint data master, yang meliputi `/program-studi`, `/lecturers`,
`/courses`, dan `/rooms`. Endpoint-endpoint ini mendukung operasi baca,
tambah, ubah, hapus, ekspor data, serta relasi antar entitas seperti dosen
pengampu, preferensi ruangan, dan waktu ketidaktersediaan dosen. Kelompok
ketiga adalah endpoint jadwal pada prefiks `/schedules`, yang mendukung
pengambilan data jadwal, pencarian berdasarkan mata kuliah, dosen, atau
ruangan, pembuatan dan pembaruan entri jadwal, serta validasi draft jadwal
melalui worker.

Kelompok endpoint yang paling penting dalam arsitektur komputasi SIJAKU adalah
endpoint optimasi pada prefiks `/optimization`. Modul ini menyediakan endpoint
untuk mengambil daftar hasil optimasi, melihat detail hasil optimasi, membaca
status antrean, membaca pekerjaan yang sedang aktif, melihat progres proses
optimasi, menjalankan optimasi baru, membatalkan optimasi, mengulang optimasi
yang gagal, menghapus hasil optimasi, dan mengekspor keluaran optimasi dalam
bentuk file. Dengan struktur ini, seluruh siklus hidup proses optimasi dapat
dikendalikan melalui API secara eksplisit dan terdokumentasi.

Secara ringkas, beberapa endpoint inti pada arsitektur REST API SIJAKU
disajikan pada Tabel 4.4.

| Kelompok layanan | Endpoint utama | Fungsi |
| --- | --- | --- |
| Autentikasi | `/api/auth/*` | Login, logout, sesi, perubahan akun, dan reset kata sandi |
| Program studi | `GET/POST/PUT/DELETE /program-studi` | Pengelolaan data program studi |
| Dosen | `GET/POST/PUT/DELETE /lecturers` | Pengelolaan data dosen dan unavailability |
| Mata kuliah | `GET/POST/PUT/DELETE /courses` | Pengelolaan data mata kuliah, dosen, dan preferensi ruang |
| Ruangan | `GET/POST/PUT/DELETE /rooms` | Pengelolaan data ruangan dan ketersediaan |
| Jadwal | `GET/POST/PUT/DELETE /schedules` | Pengelolaan entri jadwal |
| Validasi jadwal | `POST /schedules/validate-with-worker` | Validasi constraint melalui worker |
| Simpan draft jadwal | `POST /schedules/bulk-save-with-worker` | Simpan draft setelah validasi final |
| Optimasi | `GET /optimization` | Daftar hasil optimasi |
| Jalankan optimasi | `POST /optimization/run` | Membuat pekerjaan optimasi baru |
| Progres optimasi | `GET /optimization/:id/progress` | Membaca progres optimasi |
| Status antrean | `GET /optimization/queue-status` | Melihat status antrean BullMQ |
| Pekerjaan aktif | `GET /optimization/active-jobs` | Melihat job optimasi yang sedang berjalan |
| Batalkan optimasi | `POST /optimization/:id/cancel` | Membatalkan job aktif |
| Monitoring | `GET /monitor/system-metrics`, `GET /monitor/optimization-history` | Membaca metrik sistem dan riwayat optimasi |
| Dashboard | `GET /dashboard/stats`, `GET /dashboard/room-utilization`, `GET /dashboard/weekly-distribution`, `GET /dashboard/recent-activity` | Menyediakan statistik dan ringkasan dashboard |
| Pengaturan | `GET /settings/general`, `PUT /settings/optimization-preferences`, `GET/POST/PUT/DELETE /settings/versions` | Mengelola pengaturan umum, preferensi optimasi, dan versi akademik |
| Import data | `POST /import/courses`, `POST /import/lecturers`, `POST /import/rooms`, `GET /import/template/courses`, `GET /import/template/lecturers`, `GET /import/template/rooms` | Mendukung impor data dan unduh template |

Tabel 4.4 Ringkasan endpoint inti REST API SIJAKU

Implementasi REST API pada NestJS mengikuti pola request-response sinkron
untuk operasi yang dapat diselesaikan dalam waktu singkat, seperti CRUD data
master, autentikasi, pengambilan statistik, dan pembacaan data jadwal.
Namun, pendekatan sinkron tidak efisien untuk proses optimasi penjadwalan
karena proses tersebut memerlukan evaluasi constraint dan iterasi berulang yang
dapat berjalan cukup lama. Oleh sebab itu, saat endpoint
`POST /optimization/run` dipanggil, backend tidak menjalankan optimasi secara
langsung pada thread layanan API. Sebaliknya, backend membuat record hasil
optimasi, lalu mendaftarkan pekerjaan tersebut ke antrean BullMQ yang
terhubung ke Redis.

BullMQ berperan sebagai mekanisme komunikasi asinkron antara layanan API dan
worker optimasi. Pada arsitektur ini, layanan API bertindak sebagai producer,
sedangkan worker Bun bertindak sebagai consumer. Ketika pengguna memulai
optimasi melalui endpoint REST API, data konfigurasi optimasi dikirim ke
layanan optimasi NestJS, kemudian dipaketkan sebagai job pada queue bernama
`optimization`. Job tersebut disimpan oleh Redis dan menunggu untuk diambil
oleh worker. Setelah worker mengambil job, proses optimasi dijalankan di luar
konteks request HTTP sehingga layanan API tetap responsif terhadap pengguna
lain yang sedang melakukan operasi berbeda.

Selama job berjalan, worker tidak hanya menghasilkan solusi jadwal akhir, tetapi
juga memperbarui progres iterasi, status job, statistik operator, dan hasil
evaluasi constraint. Informasi ini sebagian disimpan ke MySQL sebagai riwayat
dan sebagian dipublikasikan melalui event antrean sehingga dapat dipantau
secara langsung. Di sisi API, gateway optimasi NestJS memanfaatkan `QueueEvents`
dari BullMQ untuk mendengarkan perubahan status job seperti `progress`,
`completed`, dan `failed`. Dengan demikian, backend API tidak perlu melakukan
polling terus-menerus ke worker, karena perubahan status job diterima secara
event-driven dari infrastruktur queue.

Selain REST API dan BullMQ, SIJAKU juga menggunakan WebSocket melalui
Socket.IO untuk mendukung komunikasi real-time. Implementasi gateway optimasi
berada pada namespace `/optimization` dan digunakan untuk menangani koneksi
klien, autentikasi berbasis sesi, subscription ke job optimasi tertentu, serta
pengiriman event progres. Pada saat klien berhasil terhubung, server mengirim
event `connected`. Ketika pengguna ingin memantau proses optimasi tertentu,
frontend akan mengirim event `subscribe-optimization` dengan `optimizationId`
yang relevan. Setelah itu, klien akan ditempatkan pada room khusus sehingga
pembaruan progres hanya dikirim ke pengguna yang berlangganan pada job
tersebut.

Gateway optimasi juga mendukung beberapa event dua arah lain seperti
`unsubscribe-optimization`, `get-optimizations`, `get-optimization`,
`run-optimization`, `cancel-optimization`, dan `delete-optimization`. Untuk
pengiriman status dari server ke klien, sistem menggunakan event seperti
`optimization-progress`, `optimization-completed`,
`optimization-status-changed`, dan pesan kesalahan ketika proses gagal. Dengan
mekanisme ini, frontend tidak perlu melakukan refresh halaman atau polling
endpoint secara terus-menerus hanya untuk mengetahui apakah optimasi masih
berjalan, sudah selesai, atau mengalami kegagalan.

Pola integrasi antara REST API, BullMQ, dan WebSocket pada SIJAKU dapat
dijelaskan sebagai berikut. Pertama, pengguna memanggil endpoint REST API
untuk memulai optimasi. Kedua, backend NestJS memvalidasi input, menyimpan
metadata optimasi, lalu mengirim job ke antrean BullMQ. Ketiga, worker Bun
mengambil job dan menjalankan proses optimasi secara asinkron. Keempat, selama
proses berjalan, worker memperbarui progres job dan menyimpan data hasil
sementara maupun akhir. Kelima, gateway WebSocket pada NestJS menerima event
dari BullMQ dan menyiarkannya ke klien yang telah berlangganan pada room job
yang sesuai. Keenam, frontend menampilkan progres tersebut secara real-time
kepada pengguna hingga optimasi selesai atau dibatalkan.

Dengan arsitektur tersebut, SIJAKU memperoleh pemisahan tanggung jawab yang
jelas antar mekanisme komunikasi. REST API digunakan untuk operasi bisnis yang
bersifat deterministik dan request-response. BullMQ digunakan untuk menjembatani
proses backend yang membutuhkan waktu panjang dan harus dijalankan di luar
alur HTTP biasa. WebSocket digunakan untuk menyampaikan informasi status secara
real-time kepada pengguna. Kombinasi ketiganya menjadikan SIJAKU lebih sesuai
untuk menangani kebutuhan sistem penjadwalan yang tidak hanya bergantung pada
operasi CRUD, tetapi juga pada proses optimasi yang bersifat intensif dan
berjalan bertahap.

## 4.1.3 Struktur dan Implementasi Basis Data Penjadwalan

Subbab ini menjelaskan implementasi basis data yang digunakan oleh SIJAKU
untuk mendukung penyimpanan data akademik, data penjadwalan, riwayat optimasi,
dan komunikasi status proses optimasi. Pada implementasinya, SIJAKU
menggunakan dua jenis penyimpanan data yang memiliki fungsi berbeda, yaitu
MySQL sebagai basis data relasional utama dan Redis sebagai basis data
in-memory untuk kebutuhan antrean pekerjaan dan status progres yang bersifat
sementara. Akses ke MySQL diimplementasikan melalui Prisma ORM sehingga skema
data, relasi antar tabel, dan operasi query dapat dikelola secara konsisten
di sisi aplikasi.

Pada sisi relasional, struktur basis data SIJAKU didefinisikan pada file
`schema.prisma` dengan `datasource` bertipe MySQL dan `generator` Prisma
Client. Pendekatan ini membuat definisi model basis data tidak ditulis secara
manual dalam bentuk SQL murni pada kode aplikasi, melainkan direpresentasikan
sebagai model Prisma yang kemudian diterjemahkan menjadi tabel-tabel MySQL.
Melalui pendekatan tersebut, perubahan struktur basis data dapat dikelola
melalui mekanisme migrasi, sedangkan aplikasi backend dan worker dapat
mengakses model yang sama secara type-safe.

Secara umum, struktur basis data relasional pada SIJAKU dapat dikelompokkan
menjadi lima bagian utama. Bagian pertama adalah tabel autentikasi dan
pengguna, yang meliputi `users`, `sessions`, `accounts`, dan `verifications`.
Tabel-tabel ini mendukung kebutuhan Better Auth, seperti identitas pengguna,
manajemen sesi login, akun autentikasi, dan verifikasi. Bagian kedua adalah
tabel konfigurasi dan versi akademik, yaitu `app_settings` dan
`academic_versions`, yang digunakan untuk menyimpan pengaturan global aplikasi
serta versi tahun akademik dan semester aktif yang menjadi ruang lingkup data
penjadwalan.

Bagian ketiga adalah tabel data master akademik, yaitu `program_studi`,
`courses`, `lecturers`, dan `rooms`. Tabel `program_studi` menyimpan identitas
program studi. Tabel `courses` menyimpan informasi mata kuliah seperti kode,
nama, SKS, jenis mata kuliah, jumlah peserta, tipe kelas, dan keterkaitannya
dengan versi akademik. Tabel `lecturers` menyimpan data dosen beserta relasi
ke program studi. Tabel `rooms` menyimpan data ruangan, lokasi kampus, tipe
ruangan, kapasitas, dan status aktif. Keempat tabel master ini menjadi dasar
utama dalam penyusunan jadwal dan evaluasi constraint.

Bagian keempat adalah tabel relasi dan preferensi penjadwalan. Dalam
implementasinya, SIJAKU menggunakan tabel `lecturer_unavailabilities` untuk
menyimpan waktu ketidaktersediaan dosen. Relasi many-to-many antara mata
kuliah dan dosen direpresentasikan oleh tabel `course_lecturers`, sedangkan
relasi many-to-many antara mata kuliah dan ruangan direpresentasikan oleh
tabel `course_rooms`. Selain itu, tabel `course_classes` digunakan untuk
memetakan keterkaitan suatu mata kuliah dengan kelas atau kelompok mahasiswa
berdasarkan program studi. Struktur ini diperlukan karena satu mata kuliah
dapat diajar oleh lebih dari satu dosen, dapat memiliki preferensi lebih dari
satu ruangan, dan dapat diikuti oleh lebih dari satu kelas.

Bagian kelima adalah tabel inti penjadwalan dan optimasi, yaitu
`schedule_entries`, `optimization_results`, `optimization_iterations`,
`optimization_operator_stats`, `optimization_violations`, dan
`optimization_jobs`. Tabel `schedule_entries` menyimpan hasil penempatan
jadwal aktual, termasuk relasi ke mata kuliah, dosen, ruangan, hari, slot
mulai, durasi, waktu mulai, waktu selesai, serta penanda apakah entri tersebut
berasal dari hasil optimasi atau perubahan manual. Tabel ini merupakan tabel
pusat yang merepresentasikan keluaran akhir sistem penjadwalan.

Sementara itu, tabel `optimization_results` menyimpan metadata setiap eksekusi
optimasi, seperti nama proses, algoritma yang digunakan, parameter optimasi,
nilai biaya awal dan akhir, jumlah pelanggaran constraint, waktu eksekusi,
jumlah iterasi, status proses, serta metrik tambahan seperti penggunaan
memori, jumlah reheat, dan suhu akhir. Tabel ini berfungsi sebagai ringkasan
utama setiap proses optimasi yang dijalankan pengguna.

Untuk menyimpan detail perkembangan optimasi secara lebih rinci, SIJAKU
menggunakan tabel `optimization_iterations`. Tabel ini menyimpan catatan per
iterasi, antara lain nomor iterasi, nilai cost, best cost, temperatur,
pelanggaran hard constraint, pelanggaran soft constraint, jumlah tabu hit,
ukuran tabu list, dan beberapa metrik performa tambahan. Dengan adanya tabel
ini, proses optimasi tidak hanya menghasilkan solusi akhir, tetapi juga dapat
ditelusuri sebagai histori proses yang berguna untuk monitoring, analisis
konvergensi, dan evaluasi kualitas optimasi.

Selain histori iterasi, implementasi basis data juga memuat tabel
`optimization_operator_stats` dan `optimization_violations`. Tabel
`optimization_operator_stats` digunakan untuk menyimpan statistik efektivitas
operator pencarian, seperti jumlah percobaan, jumlah perbaikan, jumlah langkah
yang diterima, dan tingkat keberhasilan. Tabel `optimization_violations`
digunakan untuk mencatat pelanggaran constraint yang ditemukan pada suatu hasil
optimasi, baik hard constraint maupun soft constraint, lengkap dengan nama
constraint, deskripsi, dan nilai penalti. Kedua tabel ini mendukung analisis
yang lebih mendalam terhadap performa algoritma optimasi.

Implementasi juga menyediakan tabel `optimization_jobs` untuk melacak status
pekerjaan optimasi dari sudut pandang manajemen job. Tabel ini menyimpan nama
job, prioritas, data konfigurasi, progres numerik, detail progres, jumlah
percobaan ulang, waktu mulai, waktu selesai, waktu gagal, dan pesan kesalahan.
Dengan tabel ini, status pekerjaan tidak hanya bergantung pada memori proses
runtime, tetapi juga terdokumentasi pada basis data relasional sehingga lebih
mudah ditelusuri kembali.

Di luar data inti akademik dan optimasi, SIJAKU juga memiliki tabel
pendukung seperti `activity_logs` dan `notification_cursors`. Tabel
`activity_logs` digunakan untuk mencatat aktivitas sistem seperti pembuatan
data master, perubahan jadwal, dan proses optimasi. Tabel
`notification_cursors` digunakan untuk melacak posisi pembacaan notifikasi
setiap pengguna. Kedua tabel ini mendukung audit trail dan pengalaman pengguna
yang lebih baik pada sisi aplikasi.

Secara konseptual, hubungan antar tabel inti basis data SIJAKU dapat
diringkas sebagai berikut. `academic_versions` menjadi acuan versi data
akademik aktif. Satu `academic_version` dapat memiliki banyak `courses`,
`lecturers`, `rooms`, `schedule_entries`, dan `optimization_results`. Setiap
`course` dapat terhubung ke banyak `lecturers` melalui `course_lecturers` dan
ke banyak `rooms` melalui `course_rooms`. Setiap `schedule_entry` menghubungkan
satu mata kuliah, satu dosen, satu ruangan, dan satu versi akademik. Setiap
`optimization_result` dapat memiliki banyak `optimization_iterations`,
`optimization_operator_stats`, `optimization_violations`, dan
`schedule_entries`. Struktur relasi tersebut menunjukkan bahwa model data
SIJAKU dirancang untuk mendukung baik proses administrasi data master maupun
analisis mendalam terhadap hasil optimasi.

Secara ringkas, tabel-tabel penting pada basis data relasional SIJAKU dapat
disajikan pada Tabel 4.5.

| Kelompok data | Tabel utama | Fungsi |
| --- | --- | --- |
| Autentikasi | `users`, `sessions`, `accounts`, `verifications` | Menyimpan data pengguna dan sesi autentikasi |
| Konfigurasi | `app_settings`, `academic_versions` | Menyimpan pengaturan sistem dan versi akademik aktif |
| Data master | `program_studi`, `courses`, `lecturers`, `rooms` | Menyimpan entitas utama penjadwalan |
| Preferensi dan relasi | `lecturer_unavailabilities`, `course_lecturers`, `course_rooms`, `course_classes` | Menyimpan preferensi, relasi, dan struktur kelas |
| Jadwal | `schedule_entries` | Menyimpan penempatan jadwal kuliah |
| Ringkasan optimasi | `optimization_results` | Menyimpan metadata dan hasil utama optimasi |
| Histori optimasi | `optimization_iterations` | Menyimpan perkembangan proses per iterasi |
| Statistik operator | `optimization_operator_stats` | Menyimpan performa operator pencarian |
| Pelanggaran constraint | `optimization_violations` | Menyimpan detail pelanggaran constraint |
| Manajemen job | `optimization_jobs` | Menyimpan status dan metadata pekerjaan optimasi |
| Audit trail | `activity_logs`, `notification_cursors` | Menyimpan log aktivitas dan status notifikasi |

Tabel 4.5 Struktur tabel utama basis data relasional SIJAKU

Berbeda dengan MySQL yang menyimpan data permanen dan terstruktur, Redis pada
SIJAKU digunakan untuk data yang bersifat sementara, cepat berubah, dan sangat
sering diakses selama proses optimasi berlangsung. Redis dipakai dalam dua
peran utama. Peran pertama adalah sebagai backend untuk BullMQ, yaitu
menyimpan antrean pekerjaan optimasi yang akan diproses oleh worker. Pada
peran ini, Redis menangani penyimpanan job queue, status pekerjaan aktif,
retry, dan event antrean yang dibaca oleh API maupun worker. Skema internal
BullMQ pada Redis tidak didefinisikan sebagai tabel seperti pada MySQL, tetapi
dibentuk secara otomatis dalam struktur key-value oleh pustaka BullMQ.

Peran kedua adalah sebagai penyimpanan progress state di luar tabel relasional.
Pada implementasi worker, progres optimasi disimpan ke Redis menggunakan pola
key `optimization:progress:{optimizationId}`. Nilai dari key tersebut berbentuk
objek JSON yang memuat data seperti nomor iterasi, nilai cost, best cost,
temperature, jumlah pelanggaran hard dan soft constraint, jumlah tabu hit,
ukuran tabu list, dan timestamp. Data ini disimpan menggunakan `setex` dengan
masa berlaku tertentu, sehingga Redis menyimpan snapshot progres terbaru tanpa
harus terus-menerus menulis setiap perubahan kecil ke MySQL.

Selain key progres, implementasi juga menggunakan key
`optimization:cancel:{optimizationId}` sebagai penanda pembatalan job
optimasi. Ketika pengguna meminta pembatalan melalui API, backend akan
menuliskan nilai tertentu pada key tersebut dengan waktu kedaluwarsa. Worker
kemudian memeriksa key ini selama proses optimasi berlangsung. Jika key
pembatalan ditemukan, worker dapat menghentikan proses optimasi secara aman.
Setelah job selesai, gagal, atau dibatalkan, key progres dan key pembatalan
akan dihapus agar tidak meninggalkan status sementara yang sudah tidak relevan.

Dengan demikian, struktur implementasi basis data SIJAKU memadukan dua model
penyimpanan yang saling melengkapi. MySQL melalui Prisma ORM digunakan untuk
menyimpan data permanen, relasional, dan historis yang memerlukan integritas
tinggi. Redis digunakan untuk penyimpanan status sementara dan infrastruktur
antrean yang membutuhkan akses cepat dan event-driven. Kombinasi ini membuat
SIJAKU mampu menangani kebutuhan CRUD akademik, penyimpanan hasil optimasi,
serta monitoring progres komputasi secara efisien dalam satu ekosistem
implementasi yang terpadu.

## 4.2 Implementasi Antarmuka dan Pengembangan Fitur Aplikasi Web

Subbab ini menjelaskan implementasi antarmuka SIJAKU pada sisi aplikasi web
berdasarkan halaman-halaman yang terdaftar pada TanStack Router. Pembahasan
dilakukan per halaman agar struktur antarmuka, fungsi utama, dan hubungan
dengan fitur sistem dapat dijelaskan secara sistematis. Secara umum, aplikasi
web SIJAKU dibangun dengan pendekatan single-page application berbasis
TanStack Start dan React, sedangkan pengelolaan navigasi dilakukan melalui
TanStack Router. Dengan pendekatan ini, setiap halaman direpresentasikan
sebagai route yang terpisah, namun tetap berada dalam satu kesatuan alur kerja
aplikasi.

Pada implementasinya, sebagian besar halaman operasional SIJAKU dibungkus oleh
`AuthenticatedLayout` sehingga hanya dapat diakses oleh pengguna yang telah
berhasil melalui proses autentikasi. Layout ini sekaligus menyediakan
kerangka antarmuka yang konsisten berupa sidebar navigasi, area konten utama,
dan mekanisme pemeriksaan sesi. Dengan demikian, pengalaman penggunaan antar
halaman tetap seragam, sementara kontrol akses tetap dijaga pada sisi klien
dan backend.

### 4.2.1 Halaman login

Halaman login merupakan gerbang awal pengguna untuk mengakses SIJAKU.
Implementasi halaman ini berada pada route `/login` dan dirancang untuk
menangani proses autentikasi sebelum pengguna memasuki area aplikasi yang
terproteksi. Pada sisi antarmuka, halaman login menampilkan formulir masukan
email dan kata sandi, kontrol untuk menampilkan atau menyembunyikan kata
sandi, serta tombol masuk yang terhubung langsung dengan mekanisme autentikasi
Better Auth.

Selain fungsi autentikasi, halaman login juga memuat elemen presentasi sistem
yang menjelaskan posisi SIJAKU sebagai platform penjadwalan akademik cerdas.
Informasi seperti validasi constraint, monitoring real-time, dan fleksibilitas
pengeditan jadwal ditampilkan sebagai pengantar konteks sistem. Implementasi
ini membuat halaman login tidak hanya berfungsi sebagai pintu masuk teknis,
tetapi juga sebagai media pengenalan ringkas terhadap kemampuan utama
aplikasi.

Pada sisi alur, route login melakukan pemeriksaan sesi terlebih dahulu. Jika
pengguna telah memiliki sesi yang valid, sistem secara otomatis mengarahkan
pengguna ke dashboard atau ke halaman tujuan sebelumnya. Sebaliknya, jika sesi
berakhir, halaman ini dapat menampilkan pemberitahuan bahwa pengguna perlu
melakukan login ulang. Pendekatan ini meningkatkan keamanan sekaligus menjaga
kelancaran pengalaman pengguna.

### 4.2.2 Halaman dashboard

Halaman dashboard merupakan pusat ringkasan informasi sistem setelah pengguna
berhasil masuk. Halaman ini diakses melalui route `/dashboard` dan dirancang
untuk menyajikan kondisi umum data penjadwalan dan hasil optimasi dalam bentuk
informasi yang cepat dipahami. Dashboard menjadi titik awal utama pengguna
untuk memahami kondisi data akademik, pemanfaatan ruangan, dan status optimasi
terakhir.

Implementasi dashboard memuat beberapa komponen utama, yaitu kartu statistik,
grafik perkembangan fitness, grafik utilisasi ruangan, grafik distribusi
mingguan, dan daftar aktivitas terbaru. Kartu statistik menampilkan ringkasan
jumlah mata kuliah, dosen, ruangan, sesi terjadwal, dan indikator hasil
optimasi terbaru. Grafik fitness menampilkan perkembangan nilai cost hasil
optimasi, sedangkan grafik utilisasi ruangan dan distribusi mingguan
menjelaskan pola pemanfaatan sumber daya dan persebaran jadwal kuliah.

Dengan struktur seperti ini, dashboard berfungsi sebagai antarmuka monitoring
strategis. Pengguna tidak perlu memeriksa setiap modul satu per satu untuk
memahami situasi sistem, karena indikator utama telah diringkas pada satu
halaman yang responsif dan berbasis data aktual dari backend.

### 4.2.3 Halaman pengelolaan dosen

Halaman pengelolaan dosen diakses melalui route `/lecturers` dan digunakan
untuk mengelola data dosen yang terlibat dalam proses penjadwalan. Halaman ini
disusun dalam bentuk tabel data dengan dukungan pencarian, paginasi, tambah
data, ubah data, hapus data, hapus massal, impor Excel, ekspor Excel, dan
unduh template impor.

Informasi yang ditampilkan pada tabel mencakup kode dosen, nama dosen, program
studi, ketidaktersediaan waktu, serta keterkaitan dosen dengan mata kuliah
yang diampu. Dengan informasi tersebut, pengguna dapat memeriksa apakah data
dosen yang dibutuhkan untuk optimasi sudah lengkap, termasuk preferensi waktu
atau larangan penjadwalan pada slot tertentu.

Dari sudut pandang implementasi fitur, halaman ini penting karena data dosen
dan ketidaktersediaannya merupakan salah satu dasar evaluasi constraint dalam
proses optimasi. Oleh sebab itu, antarmuka tidak hanya berperan sebagai
halaman CRUD biasa, tetapi juga sebagai sarana pengelolaan parameter penting
yang akan memengaruhi kualitas hasil jadwal.

### 4.2.4 Halaman pengelolaan mata kuliah

Halaman pengelolaan mata kuliah diakses melalui route `/courses` dan
dipergunakan untuk mengelola data mata kuliah yang akan dijadwalkan.
Antarmuka halaman ini juga berbentuk tabel data yang dilengkapi fitur
pencarian, paginasi, tambah data, ubah data, hapus data, hapus massal, impor
Excel, ekspor Excel, dan unduh template.

Setiap entri mata kuliah menampilkan kode mata kuliah, nama mata kuliah,
program studi terkait, kelas yang terlibat, jumlah SKS, jenis mata kuliah,
jumlah peserta, tipe kelas, serta dosen pengampu. Selain itu, antarmuka juga
menampilkan penanda khusus untuk mata kuliah yang sebaiknya ditempatkan pada
laboratorium. Penyajian ini memudahkan administrator dalam memverifikasi apakah
setiap mata kuliah telah dilengkapi relasi yang dibutuhkan untuk penjadwalan.

Halaman ini memiliki peran sentral karena mata kuliah merupakan objek utama
dalam proses optimasi. Pengelolaan atribut seperti SKS, kelas, pengampu, dan
preferensi ruang secara langsung memengaruhi pembentukan solusi jadwal. Dengan
demikian, pengembangan fitur pada halaman ini diarahkan untuk memastikan data
masukan optimasi dapat dipelihara secara lengkap dan konsisten.

### 4.2.5 Halaman pengelolaan ruangan

Halaman pengelolaan ruangan diakses melalui route `/rooms` dan digunakan untuk
mengatur data ruang kuliah yang tersedia pada sistem. Implementasi halaman ini
mengikuti pola antarmuka pengelolaan data yang seragam, yaitu tabel data yang
dilengkapi fitur pencarian, paginasi, tambah, ubah, hapus, hapus massal,
impor Excel, ekspor Excel, dan unduh template.

Data yang ditampilkan meliputi kode ruangan, nama ruangan, tipe ruangan,
lokasi kampus, kapasitas, dan status aktif. Melalui tampilan ini, pengguna
dapat melakukan verifikasi terhadap kelayakan ruangan untuk mata kuliah
tertentu, misalnya membedakan ruang teori dengan laboratorium multimedia,
serta membandingkan kapasitas ruangan dengan jumlah peserta mata kuliah.

Dari perspektif penjadwalan, halaman ini sangat penting karena ruangan
merupakan sumber daya terbatas yang harus dialokasikan secara optimal.
Pengembangan antarmuka pada halaman ini diarahkan untuk memudahkan pemeliharaan
data kapasitas, ketersediaan, dan jenis ruangan yang nantinya digunakan oleh
sistem dalam memeriksa constraint kapasitas dan kecocokan ruang.

### 4.2.6 Halaman jadwal ringkas

Halaman jadwal ringkas diakses melalui route `/timetable` dan berfungsi untuk
menampilkan hasil jadwal dalam format tabel waktu yang mudah dibaca. Antarmuka
ini menerima parameter pencarian seperti kelas dan `optimizationId`, sehingga
dapat digunakan baik untuk melihat jadwal umum maupun jadwal hasil optimasi
tertentu.

Implementasi halaman menampilkan struktur kolom waktu yang merepresentasikan
slot perkuliahan dari pagi hingga malam, lengkap dengan slot istirahat.
Baris-baris jadwal dikelompokkan berdasarkan hari, sedangkan setiap entri
jadwal ditampilkan sebagai kartu yang memuat nama kelas, ruangan, dosen, dan
durasi pemakaian slot. Sistem juga menerapkan pewarnaan otomatis pada kartu
jadwal untuk membantu diferensiasi visual antar entri.

Halaman ini dikembangkan untuk kebutuhan visualisasi hasil jadwal yang cepat
dan ringkas. Dibandingkan antarmuka editing yang lebih kompleks, halaman ini
lebih menekankan aspek keterbacaan dan kemudahan pencetakan atau peninjauan
jadwal berdasarkan kelas tertentu.

### 4.2.7 Halaman optimasi

Halaman optimasi diakses melalui route `/optimization` dan merupakan pusat
kendali utama untuk menjalankan, memantau, dan mengelola proses optimasi
jadwal. Halaman ini memadukan fungsi daftar histori optimasi dengan fungsi
inisiasi optimasi baru dalam satu antarmuka terpadu.

Pada implementasinya, halaman ini memanfaatkan koneksi WebSocket untuk
mendapatkan daftar optimasi dan progres optimasi secara real-time. Pengguna
dapat memulai optimasi baru berdasarkan preset tertentu, menghentikan optimasi
yang sedang berjalan, menghapus histori optimasi, dan mengunduh hasil jadwal
dalam format PDF. Selain itu, halaman ini juga terhubung dengan pengaturan
preferensi optimasi sehingga pengguna dapat menjalankan skenario optimasi
dengan parameter yang telah dikonfigurasi sebelumnya.

Keberadaan kartu optimasi aktif membuat pengguna dapat langsung melihat proses
yang sedang berjalan tanpa harus membuka halaman monitoring terlebih dahulu.
Dengan demikian, halaman optimasi dikembangkan tidak hanya sebagai daftar
hasil, tetapi juga sebagai panel orkestrasi untuk proses komputasi optimasi.

### 4.2.8 Halaman monitor optimasi real-time

Halaman monitor optimasi real-time diakses melalui route
`/optimization/monitor/$id` dan berfungsi untuk memantau jalannya satu proses
optimasi secara langsung. Halaman ini menampilkan status optimasi, persentase
progres, jumlah iterasi, durasi proses, nilai cost terbaik, suhu, serta
indikator pelanggaran constraint dan parameter tabu search.

Antarmuka monitoring dilengkapi dengan beberapa grafik, antara lain grafik
konvergensi cost, grafik temperatur, grafik pelanggaran constraint, dan grafik
tabu list. Data grafik dibangun secara bertahap dari pembaruan progres yang
diterima melalui WebSocket, sehingga pengguna dapat mengamati evolusi algoritma
seiring waktu. Selain itu, tersedia pula tombol penghentian proses untuk
membatalkan optimasi yang sedang berjalan apabila diperlukan.

Pengembangan halaman ini menunjukkan bahwa SIJAKU tidak hanya menampilkan
hasil akhir optimasi, tetapi juga membuka proses internal optimasi kepada
pengguna. Pendekatan tersebut penting untuk mendukung transparansi,
pengendalian proses, dan analisis performa algoritma.

### 4.2.9 Halaman detail hasil optimasi

Halaman detail hasil optimasi diakses melalui route
`/optimization/detail/$id` dan digunakan untuk meninjau satu hasil optimasi
secara menyeluruh. Halaman ini menyajikan ringkasan status optimasi, metrik
utama, histori iterasi, konfigurasi parameter, statistik operator, detail
pelanggaran constraint, dan visualisasi grafik konvergensi.

Secara antarmuka, informasi pada halaman ini dibagi ke dalam beberapa tab,
yaitu `overview`, `violations`, `config`, dan `history`. Pendekatan berbasis
tab ini memudahkan pengguna dalam berpindah dari ringkasan umum ke analisis
yang lebih rinci tanpa perlu keluar dari konteks optimasi yang sedang dibuka.
Pada kondisi optimasi masih berjalan, halaman ini juga dapat menampilkan kartu
optimasi aktif dan menyediakan tombol pembatalan proses.

Fitur tambahan yang penting pada halaman ini adalah validasi ulang kondisi
jadwal saat ini melalui worker. Dengan fitur tersebut, pengguna dapat
membandingkan snapshot histori optimasi dengan keadaan jadwal aktual terkini.
Hal ini memperkuat fungsi halaman detail sebagai sarana evaluasi hasil optimasi
dan bukan sekadar tampilan histori pasif.

### 4.2.10 Halaman tampilan jadwal sederhana hasil optimasi

Halaman tampilan jadwal sederhana diakses melalui route
`/optimization/$id/view-simple` dan ditujukan untuk menampilkan hasil jadwal
optimasi dalam format yang lebih ringan dan mudah dipahami. Halaman ini
mendukung beberapa basis tampilan, yaitu berdasarkan kelas, dosen, atau
ruangan, sehingga pengguna dapat menyesuaikan sudut pandang pembacaan jadwal.

Berbeda dari halaman detail optimasi yang berfokus pada metrik komputasi,
halaman ini menekankan keterbacaan hasil akhir jadwal. Pengguna dapat memilih
basis tampilan, menelusuri jadwal per hari, serta melihat legenda dan struktur
entri secara lebih langsung. Halaman ini cocok digunakan untuk kebutuhan
peninjauan akademik yang tidak memerlukan fitur edit mendalam.

Secara konseptual, fitur ini merupakan jembatan antara modul optimasi dan
kebutuhan presentasi hasil. Hasil komputasi yang kompleks diterjemahkan menjadi
format jadwal yang lebih komunikatif bagi pengguna non-teknis.

### 4.2.11 Halaman tampilan jadwal detail hasil optimasi

Halaman tampilan jadwal detail diakses melalui route
`/optimization/$id/view-complex` dan menampilkan hasil jadwal optimasi dalam
format yang lebih kaya interaksi. Antarmuka ini menggunakan komponen jadwal
yang lebih kompleks, dengan kepadatan tampilan `compact`, mode interaksi
`direct-edit`, dan dukungan bantuan pengeditan pada perangkat bergerak.

Fungsi utama halaman ini adalah memberikan ruang visualisasi yang lebih
mendetail terhadap penempatan jadwal pada kisi waktu dan hari. Dibandingkan
versi sederhana, tampilan ini lebih sesuai untuk kebutuhan analisis mendalam
dan potensi penyesuaian langsung terhadap entri jadwal. Halaman juga
menyediakan mekanisme pemuatan ulang data ketika terjadi kegagalan pengambilan
jadwal.

Dalam konteks pengembangan fitur, halaman ini menunjukkan bahwa SIJAKU
mendukung lebih dari satu mode visualisasi jadwal. Pendekatan ini membuat
aplikasi lebih fleksibel karena kebutuhan pengguna untuk membaca jadwal secara
cepat dan untuk menelaah jadwal secara rinci dapat difasilitasi oleh dua
antarmuka yang berbeda.

### 4.2.12 Halaman monitor sistem

Halaman monitor sistem diakses melalui route `/monitor` dan berfungsi untuk
menampilkan kesehatan sistem dari sisi operasional server. Informasi yang
disajikan meliputi pemakaian CPU, penggunaan memori, uptime, status sistem,
serta histori optimasi terbaru.

Implementasi halaman ini memanfaatkan WebSocket untuk memperoleh metrik sistem
secara real-time, sedangkan riwayat optimasi diambil melalui endpoint API
monitoring. Tampilan kartu metrik disusun agar pengguna dapat segera mengenali
kondisi sistem, misalnya apakah sistem berada pada status sehat, menurun, atau
bermasalah. Riwayat optimasi terbaru juga ditampilkan untuk memperlihatkan
aktivitas komputasi yang baru saja berlangsung.

Halaman ini penting terutama bagi administrator yang perlu memastikan bahwa
infrastruktur aplikasi masih berada pada kondisi yang layak untuk menjalankan
optimasi. Dengan demikian, pengembangan fitur monitoring tidak hanya berfokus
pada data akademik, tetapi juga mencakup stabilitas operasional sistem.

### 4.2.13 Halaman pengaturan sistem

Halaman pengaturan sistem diakses melalui route `/settings` dan digunakan untuk
mengelola konfigurasi umum aplikasi. Antarmuka ini memuat beberapa kelompok
fitur, antara lain pengaturan tema antarmuka, pengelolaan versi akademik,
pergantian kata sandi, serta pengelolaan integration API key.

Pengelolaan versi akademik merupakan salah satu fitur terpenting pada halaman
ini. Pengguna dapat membuat versi akademik baru, mengubah data versi,
mengaktifkan versi tertentu, dan menghapus versi yang tidak lagi digunakan.
Dengan adanya fitur ini, SIJAKU dapat menjaga pemisahan data antar semester
atau tahun ajaran secara terstruktur. Selain itu, halaman ini juga menyediakan
fitur pergantian kata sandi untuk aspek keamanan serta pengelolaan kunci API
untuk kebutuhan integrasi layanan eksternal.

Secara keseluruhan, halaman pengaturan berfungsi sebagai pusat administrasi
konfigurasi aplikasi. Pengembangan fitur pada halaman ini mendukung kebutuhan
maintainability dan operasional jangka panjang, karena pengguna dapat
mengendalikan aspek sistemik aplikasi tanpa perlu melakukan perubahan langsung
di sisi kode atau basis data.

Berdasarkan implementasi antarmuka tersebut, dapat disimpulkan bahwa aplikasi
web SIJAKU dikembangkan sebagai sistem yang tidak hanya menyediakan halaman
transaksional untuk CRUD data, tetapi juga halaman analitis, monitoring,
visualisasi jadwal, dan kendali optimasi secara real-time. Integrasi antara
TanStack Router, komponen React, REST API, WebSocket, dan pengelolaan state
menjadikan setiap halaman memiliki peran yang jelas dalam mendukung proses
penjadwalan akademik secara menyeluruh.

## 4.3 Pengumpulan, Formulasi, dan Preprocessing Data Uji UISI

Subbab ini menjelaskan sumber, karakteristik, dan bentuk awal data uji yang
digunakan dalam penelitian. Pada konteks University Course Timetabling Problem
(UCTP), kualitas dan kompleksitas dataset sangat menentukan tingkat kesulitan
permasalahan yang diselesaikan. Oleh karena itu, pengumpulan data tidak hanya
bertujuan menyediakan input bagi sistem, tetapi juga menjadi dasar untuk
menunjukkan skala nyata permasalahan penjadwalan akademik di lingkungan
Universitas Internasional Semen Indonesia (UISI).

Dataset uji pada penelitian ini berasal dari data akademik riil kampus UISI
yang diambil dari portal administrasi akademik, khususnya lingkungan Gapura
dan SIAKAD UISI. Data tersebut kemudian disesuaikan dengan struktur data pada
sistem SIJAKU agar dapat digunakan untuk proses pengelolaan master data,
validasi constraint, dan optimasi penjadwalan. Dengan menggunakan data riil,
evaluasi sistem tidak dilakukan pada data sintetis atau skenario buatan, tetapi
langsung pada permasalahan yang benar-benar dihadapi dalam operasional
penjadwalan perkuliahan.

### 4.3.1 Pengumpulan data akademik riil Kampus UISI

Pada bagian ini disajikan ringkasan karakteristik dataset akademik yang
digunakan sebagai data uji utama pada SIJAKU. Tujuan penyajian ini adalah
memberikan gambaran kepada pembaca mengenai skala permasalahan penjadwalan
yang dihadapi, baik dari jumlah entitas akademik maupun dari struktur slot
waktu yang tersedia. Dengan demikian, kompleksitas UCTP yang diselesaikan oleh
sistem dapat dipahami secara lebih konkret.

Dataset utama yang digunakan pada pengujian ini merupakan data akademik
Semester Ganjil Tahun Ajaran 2025/2026. Berdasarkan ringkasan data pada sistem,
semester ini memiliki 356 mata kuliah, 100 dosen, dan 33 ruangan yang harus
dikelola dalam satu periode penjadwalan. Di samping itu, sistem juga
menyediakan data Semester Genap Tahun Ajaran 2025/2026 sebagai pembanding,
dengan 311 mata kuliah, 111 dosen, dan 32 ruangan. Namun, pada subbab ini,
fokus utama pembahasan diarahkan pada dataset Semester Ganjil 2025/2026 karena
dataset tersebut diposisikan sebagai data uji utama yang merepresentasikan
beban penjadwalan yang relatif lebih besar pada sisi jumlah mata kuliah dan
ruangan.

Secara struktural, data akademik yang dikumpulkan meliputi data program studi,
data dosen, data mata kuliah, data ruangan, serta struktur slot waktu
perkuliahan. Data program studi diperlukan untuk membentuk relasi kelas dan
peserta kuliah. Data dosen diperlukan untuk menentukan pengampu mata kuliah
serta preferensi dan ketidaktersediaan waktu mengajar. Data mata kuliah
menjadi inti objek penjadwalan karena memuat atribut seperti SKS, tipe kelas,
dan relasi ke dosen maupun ruang. Data ruangan digunakan untuk memeriksa
kecocokan kapasitas dan jenis ruang. Sementara itu, struktur slot waktu
digunakan untuk menentukan domain penempatan jadwal yang dapat dipilih oleh
sistem optimasi.

Ringkasan kuantitas dataset Semester Ganjil 2025/2026 disajikan pada
Tabel 4.6, sedangkan ringkasan kuantitas dataset Semester Genap 2025/2026
disajikan pada Tabel 4.7.

| Komponen data master | Jumlah / spesifikasi | Keterangan |
| --- | --- | --- |
| Total Program Studi | 12 prodi | Menggunakan data program studi yang aktif pada sistem |
| Total Dosen (`Lecturer`) | 100 orang | Termasuk data ketidaktersediaan waktu dan preferensi mengajar |
| Total Mata Kuliah (`Course`) | 356 kelas | Mencakup kelas teori dan kelas yang memerlukan laboratorium |
| Total Ruangan (`Room`) | 33 ruangan | Mencakup kapasitas, lokasi, dan tipe ruangan |
| Slot waktu tersedia | Senin - Sabtu, pukul 07.30 - 21.00 WIB | Diimplementasikan dalam slot perkuliahan sistem dengan jeda istirahat terstruktur |

Tabel 4.6 Ringkasan dataset akademik riil UISI untuk Semester Ganjil
Tahun Ajaran 2025/2026

| Komponen data master | Jumlah / spesifikasi | Keterangan |
| --- | --- | --- |
| Total Program Studi | 12 prodi | Menggunakan data program studi yang aktif pada sistem |
| Total Dosen (`Lecturer`) | 111 orang | Termasuk data ketidaktersediaan waktu dan preferensi mengajar |
| Total Mata Kuliah (`Course`) | 311 kelas | Mencakup kelas teori dan kelas yang memerlukan laboratorium |
| Total Ruangan (`Room`) | 32 ruangan | Mencakup kapasitas, lokasi, dan tipe ruangan |
| Slot waktu tersedia | Senin - Sabtu, pukul 07.30 - 21.00 WIB | Diimplementasikan dalam slot perkuliahan sistem dengan jeda istirahat terstruktur |

Tabel 4.7 Ringkasan dataset akademik riil UISI untuk Semester Genap
Tahun Ajaran 2025/2026

Berdasarkan Tabel 4.6, dapat dilihat bahwa permasalahan penjadwalan yang
dihadapi tidak bersifat sederhana. Sebanyak 356 kelas mata kuliah harus
ditempatkan ke dalam kombinasi hari, slot waktu, dosen, dan ruangan yang
tersedia, dengan tetap memperhatikan batasan kapasitas, potensi konflik dosen,
potensi konflik ruangan, dan keterkaitan antar kelas pada program studi
tertentu. Semakin besar jumlah mata kuliah dan semakin beragam atribut yang
menyertainya, maka ruang pencarian solusi penjadwalan juga menjadi semakin
besar.

Dari sisi dosen, keberadaan 100 dosen menunjukkan bahwa sistem harus
memperhitungkan banyak relasi pengampu dan potensi benturan waktu mengajar.
Apabila seorang dosen terhubung dengan lebih dari satu mata kuliah, maka
sistem harus memastikan bahwa seluruh mata kuliah tersebut tidak ditempatkan
pada slot yang saling bertabrakan. Selain itu, data ketidaktersediaan dosen
menambah kompleksitas karena sebagian slot waktu tidak dapat digunakan untuk
dosen tertentu.

Dari sisi ruangan, keberadaan 33 ruangan juga menunjukkan bahwa alokasi ruang
menjadi salah satu aspek penting dalam proses optimasi. Sistem tidak hanya
harus mencari ruangan yang kosong pada slot tertentu, tetapi juga memeriksa
apakah kapasitas ruangan sesuai dengan jumlah peserta dan apakah tipe ruangan
sesuai dengan kebutuhan mata kuliah, misalnya ruang teori atau laboratorium.
Dengan demikian, konflik ruangan dan ketidakcocokan kapasitas menjadi bagian
penting dari evaluasi solusi jadwal.

Slot waktu yang digunakan dalam sistem juga menunjukkan kompleksitas tersendiri.
SIJAKU mengimplementasikan struktur jadwal dari hari Senin sampai Sabtu dengan
rentang waktu 07.30 hingga 21.00 WIB. Struktur ini mencerminkan kalender
perkuliahan yang cukup panjang dalam satu hari dan membuka kemungkinan
penempatan jadwal pada sesi pagi, siang, sore, hingga malam. Di sisi lain,
ruang penempatan yang lebih luas juga berarti jumlah kemungkinan kombinasi
jadwal menjadi jauh lebih besar, sehingga proses pencarian solusi optimal
memerlukan pendekatan komputasional yang lebih efisien.

Apabila Tabel 4.6 dan Tabel 4.7 dibandingkan, terlihat bahwa perubahan
semester menghasilkan komposisi beban penjadwalan yang berbeda. Semester
ganjil memiliki jumlah kelas yang lebih banyak, yaitu 356 kelas, sedangkan
semester genap memiliki 311 kelas. Sebaliknya, semester genap memiliki jumlah
dosen yang sedikit lebih besar, yaitu 111 dosen dibandingkan 100 dosen pada
semester ganjil. Jumlah ruangan pada kedua semester juga sedikit berbeda,
yaitu 33 ruangan pada semester ganjil dan 32 ruangan pada semester genap.
Perbedaan karakteristik ini penting karena sistem optimasi harus cukup
fleksibel untuk menangani variasi struktur data antar semester.

Secara keseluruhan, pengumpulan data akademik riil dari UISI memperlihatkan
bahwa penelitian ini berangkat dari skenario penjadwalan yang nyata dan
memiliki kompleksitas tinggi. Jumlah entitas yang besar, relasi antardata yang
saling terkait, serta ruang penempatan waktu yang luas menjadikan permasalahan
penjadwalan ini sesuai untuk dimodelkan sebagai University Course Timetabling
Problem. Oleh sebab itu, dataset ini layak digunakan sebagai dasar pengujian
untuk menilai kemampuan SIJAKU dalam menghasilkan jadwal yang valid dan
berkualitas.

### 4.3.2 Pemodelan Matematis Fungsi Biaya (Cost Function) dan Penalti Constraints

Kualitas jadwal pada SIJAKU dimodelkan melalui fungsi objektif yang
diminimalkan oleh algoritma Simulated Annealing. Solver mengevaluasi setiap
constraint aktif menggunakan skor ternormalisasi pada rentang `[0, 1]`, dengan
nilai `1` menyatakan constraint tersebut terpenuhi sepenuhnya. Dalam konteks
ini, `hardViolations = 0` menyatakan bahwa solusi telah layak terhadap seluruh
hard constraint aktif. Sebaliknya, `fitness = 0` hanya dapat terjadi apabila
seluruh hard constraint dan seluruh soft constraint aktif sama-sama terpenuhi
sempurna, sehingga tidak ada penalti yang tersisa pada fungsi biaya.

Secara formal, untuk setiap constraint `c`, solver menghitung
`score_c \in [0,1]`. Nilai `score_c = 1` berarti constraint sepenuhnya
terpenuhi, sedangkan nilai yang lebih kecil dari `1` menunjukkan adanya
pelanggaran atau penurunan kualitas solusi. Pada sebagian besar hard
constraint aktif, implementasi evaluasi mengikuti pola berbasis jumlah
pelanggaran `v_{h_i}` sebagai berikut.

\[
score_{h_i} =
\begin{cases}
1, & \text{jika } v_{h_i}=0 \\
\frac{1}{1+v_{h_i}}, & \text{jika } v_{h_i}>0
\end{cases}
\]

Dengan formulasi tersebut, penalti hard constraint dihitung dari selisih antara
skor ideal dan skor aktual. Jika terdapat `m` hard constraint aktif, maka total
penalti hard constraint dinyatakan sebagai:


\[
HP = \sum_{i=1}^{m} (1 - score_{h_i})
\]

\[
HCT = W_h \cdot HP
\]

dengan `W_h = 100000` sesuai parameter
`DEFAULT_SOLVER_PARAMETERS.hardConstraintWeight`. Implementasi solver juga
melaporkan `hardViolations` secara terpisah sebagai jumlah kejadian pelanggaran
yang diperoleh dari `getViolations`. Oleh karena itu, `hardViolations`
digunakan sebagai metrik diagnosis kelayakan solusi, sedangkan fungsi objektif
yang benar-benar diminimalkan tetap berupa `fitness`.

Representasi kode untuk model ini tampak langsung pada implementasi solver.
Antarmuka constraint menetapkan bahwa setiap `evaluate(state)` harus
mengembalikan skor pada rentang `[0,1]`, sedangkan parameter solver
menetapkan bobot penalti hard constraint sebesar `100000`.

```ts
// timetable-sa/src/core/interfaces/Constraint.ts
// evaluate(state) -> score antara 0 dan 1
evaluate(state: TState): number;
```

```ts
// apps/worker/src/queue/solver-parameters.ts
export const DEFAULT_SOLVER_PARAMETERS = {
  hardConstraintWeight: 100000,
```

Pada level constraint individual, pola `score = 1/(1+v)` untuk hard
constraint dapat dilihat, misalnya, pada `NoLecturerConflict`. Kode ini
merepresentasikan bahwa semakin banyak konflik dosen (`violationCount`),
semakin kecil skor constraint tersebut.

```ts
// apps/worker/src/constraints/hard/NoLecturerConflict.ts
evaluate(state: TimetableState): number {
  let violationCount = 0;
  // ...
  if (violationCount === 0) return 1;
  return 1 / (1 + violationCount);
}
```

Untuk `n` soft constraint aktif, solver menghitung penalti terponderasi melalui
persamaan:

\[
SP = \sum_{j=1}^{n} (1 - score_{s_j}) \cdot w_{s_j}
\]

Pada implementasi aktif SIJAKU, bobot soft constraint yang digunakan adalah
`Lecturer Unavailability = 35`, `Daily Campus Consistency = 10`, dan
`Max Daily Periods = 28`. Ketiga bobot ini dibentuk langsung pada
`solver-factory`, sedangkan soft constraint eksperimental lain tidak ikut
masuk ke model optimasi aktif.

Representasi kode untuk himpunan soft constraint aktif beserta bobotnya juga
ditentukan secara eksplisit pada `buildSoftConstraints`. Dengan demikian,
model yang didokumentasikan pada subbab ini sama dengan model yang benar-benar
dimuat ke solver saat runtime.

```ts
// apps/worker/src/queue/solver-factory.ts
export function buildSoftConstraints(
  weights: ActiveSoftConstraintWeights = {},
): Constraint<TimetableState>[] {
  return [
    new Unavailability(weights.unavailability ?? 35),
    new DailyCampusConsistency(weights.dailyCampusConsistency ?? 10),
    new MaxDailyPeriods(weights.maxDailyPeriods ?? 28),
  ];
}
```

Secara lebih spesifik, ketiga soft constraint tersebut memang dievaluasi
sebagai skor proporsional pada rentang `[0,1]`. `Lecturer Unavailability`
menghitung proporsi penempatan dosen yang tidak jatuh pada slot unavailable,
`Daily Campus Consistency` menghitung proporsi konsistensi lokasi kampus dosen
dalam satu hari, dan `Max Daily Periods` menghitung proporsi kelompok
dosen-hari yang tidak melebihi batas 9 periode/SKS.

```ts
// apps/worker/src/constraints/soft/PreferredTime.ts
evaluate(state: TimetableState): number {
  let totalScore = 0;
  let count = 0;
  // ...
  return count > 0 ? totalScore / count : 1;
}
```

```ts
// apps/worker/src/constraints/soft/DailyCampusConsistency.ts
evaluate(state: TimetableState): number {
  let totalScore = 0;
  let totalComparisons = 0;
  // ...
  return totalComparisons === 0 ? 1 : totalScore / totalComparisons;
}
```

```ts
// apps/worker/src/constraints/soft/MaxDailyPeriods.ts
evaluate(state: TimetableState): number {
  let totalScore = 0;
  let totalGroups = 0;
  // ...
  return totalGroups === 0 ? 1 : totalScore / totalGroups;
}
```

Dengan menggabungkan penalti hard constraint dan soft constraint, fungsi biaya
total yang digunakan solver adalah:

\[
Fitness = (HP \cdot W_h) + SP
\]

Persamaan tersebut identik dengan implementasi
`calculateFitnessAndViolations` pada solver Simulated Annealing. Secara
akademik, nilai `W_h` yang sangat besar membuat proses pencarian solusi
memprioritaskan pencapaian jadwal layak terhadap seluruh hard constraint
terlebih dahulu, kemudian baru memperhalus kualitas solusi pada aspek soft
constraint setelah konflik utama berhasil ditekan.

Representasi kode untuk fungsi biaya total muncul secara langsung pada metode
`calculateFitnessAndViolations`. Variabel `hardPenalty` mengakumulasi
`\sum (1-score_{h_i})`, `softPenalty` mengakumulasi
`\sum (1-score_{s_j}) \cdot w_{s_j}`, lalu keduanya digabung melalui
`fitness: hardPenalty * this.config.hardConstraintWeight + softPenalty`.

```ts
// timetable-sa/src/core/SimulatedAnnealing.ts
private calculateFitnessAndViolations(
  state: TState,
): { fitness: number; hardViolations: number } {
  let hardPenalty = 0;
  let softPenalty = 0;
  let hardViolationCount = 0;

  for (const constraint of this.hardConstraints) {
    const score = evaluateConstraintScore(constraint, state);
    if (score < 1) {
      hardPenalty += 1 - score;
      if (constraint.getViolations) {
        hardViolationCount += constraint.getViolations(state).length;
      }
    }
  }

  for (const constraint of this.softConstraints) {
    const score = evaluateConstraintScore(constraint, state);
    const weight = constraint.weight ?? 10;
    if (score < 1) {
      softPenalty += (1 - score) * weight;
    }
  }

  return {
    fitness: hardPenalty * this.config.hardConstraintWeight + softPenalty,
    hardViolations: hardViolationCount,
  };
}
```

Seluruh constraint aktif yang membentuk model optimasi SIJAKU dirangkum pada
Tabel 4.8.

| Kode | Nama constraint | Jenis | Makna operasional | Implementasi penalti |
| --- | --- | --- | --- | --- |
| HC1 | No Lecturer Conflict | Hard | Seorang dosen tidak boleh mengajar dua kelas yang saling bertumpang tindih pada hari yang sama. | `score = 1/(1+v)` bila ada `v` konflik dosen, lalu kontribusi penalti `1-score`. |
| HC2 | No Room Conflict | Hard | Satu ruangan tidak boleh dipakai dua kelas yang waktunya overlap pada hari yang sama. | `score = 1/(1+v)` untuk `v` konflik ruangan, lalu penalti `1-score`. |
| HC3 | Room Capacity | Hard | Kapasitas ruangan harus cukup untuk seluruh peserta kelas yang ditempatkan. | `score = 1/(1+v)` untuk `v` ketidakcocokan kapasitas atau ruang tak ditemukan, lalu penalti `1-score`. |
| HC4 | No Prodi Conflict | Hard | Kelas dalam prodi dan kelompok kelas yang saling beririsan tidak boleh berjalan bersamaan. | `score = 1/(1+v)` untuk `v` konflik prodi, lalu penalti `1-score`. |
| HC5 | Class Type Time (`Class Type Time Match` pada runtime) | Hard | Kelas pagi hanya boleh mulai sampai 15.30, sedangkan kelas sore harus mulai pada atau setelah 15.30 dan sebelum 21.00. | `score = 1/(1+v)` untuk `v` pelanggaran kecocokan tipe kelas terhadap slot waktu, lalu penalti `1-score`. |
| HC6 | Magister Management Schedule Window | Hard | Kelas Magister Manajemen/S2 Manajemen hanya boleh dijadwalkan Kamis atau Jumat pada start `15:30` atau `18:30`, serta Sabtu pada slot pagi sebelum 15.30 atau start `15:30` dan `18:30`. | `score = 1/(1+v)` untuk `v` pelanggaran jendela waktu khusus, lalu penalti `1-score`. |
| HC7 | Magister Management Sequential Classes | Hard | Kelas dalam cohort Magister Manajemen/S2 Manajemen pada hari yang sama tidak boleh memiliki gap efektif antarkelas di luar jeda wajib. | `score = 1/(1+v)` untuk `v` gap ilegal antarkelas berurutan, lalu penalti `1-score`. |
| HC8 | Saturday Restriction | Hard | Perkuliahan pada hari Sabtu hanya diperbolehkan untuk prodi Magister Manajemen/S2 Manajemen. | `score = 1/(1+v)` untuk `v` kelas non-MM yang dijadwalkan pada Sabtu, lalu penalti `1-score`. |
| HC9 | Friday Time Restriction | Hard | Pada hari Jumat, kelas tidak boleh mulai pada slot `10:00`, `11:40`, atau `12:30`. | `score = 1/(1+v)` untuk `v` start time Jumat terlarang, lalu penalti `1-score`. |
| HC10 | No Friday Pray Conflict | Hard | Kelas pada hari Jumat tidak boleh overlap dengan rentang salat Jumat `11:40-13:10`. | `score = 1/(1+v)` untuk `v` overlap dengan waktu salat Jumat, lalu penalti `1-score`. |
| HC11 | Prayer Time Start (`No Prayer Time Start` pada runtime) | Hard | Kelas tidak boleh mulai di dalam jendela waktu istirahat atau waktu salat yang didefinisikan sistem. | `score = 1/(1+v)` untuk `v` start pada jendela larangan, lalu penalti `1-score`. |
| SC1 | Lecturer Unavailability | Soft | Sistem meminimalkan penempatan kelas pada slot yang ditandai tidak tersedia oleh dosen pengampu. | Solver menghitung `score \in [0,1]` dari proporsi penugasan dosen yang tidak jatuh pada slot unavailable, lalu penalti `(1-score) \times 35`. |
| SC2 | Daily Campus Consistency | Soft | Sistem mengupayakan agar dosen tetap berada pada kampus yang sama sepanjang hari setelah kelas pertama menjadi acuan lokasi. | Solver menghitung `score \in [0,1]` dari proporsi konsistensi lokasi kampus per dosen per hari, lalu penalti `(1-score) \times 10`. |
| SC3 | Max Daily Periods | Soft | Sistem mengupayakan agar total beban mengajar dosen tidak melebihi 9 periode/SKS per hari. | Solver menghitung `score \in [0,1]` dari proporsi kelompok dosen-hari yang masih berada pada batas maksimum, lalu penalti `(1-score) \times 28`. |

Tabel 4.8 Constraint aktif pada model optimasi SIJAKU

Berdasarkan Tabel 4.8, hard constraint pada SIJAKU dapat dikelompokkan ke
dalam empat kategori utama. Pertama, konflik sumber daya terdiri atas
`HC1 No Lecturer Conflict`, `HC2 No Room Conflict`, dan `HC4 No Prodi
Conflict` yang memastikan tidak terjadi benturan penggunaan dosen, ruangan,
atau kelompok mahasiswa yang harus mengikuti kelas pada saat yang sama.
Kedua, batasan kapasitas diwakili oleh `HC3 Room Capacity` untuk menjaga agar
setiap kelas ditempatkan pada ruang yang memadai secara fisik.

Ketiga, batasan slot waktu mencakup `HC5 Class Type Time`, `HC8 Saturday
Restriction`, `HC9 Friday Time Restriction`, `HC10 No Friday Pray Conflict`,
dan `HC11 Prayer Time Start`. Kelompok ini memastikan bahwa jadwal yang
dihasilkan mengikuti kebijakan operasional kampus terkait sesi pagi dan sore,
larangan slot tertentu pada hari Jumat, serta jendela waktu ibadah dan
istirahat. Keempat, kebijakan akademik khusus ditangani oleh `HC6` dan `HC7`
yang secara eksplisit memodelkan aturan khusus untuk kelas Magister
Manajemen/S2 Manajemen.

Sementara itu, soft constraint aktif berfungsi sebagai mekanisme penyempurnaan
kualitas jadwal setelah kelayakan dasar tercapai. `SC1 Lecturer
Unavailability` merepresentasikan preferensi dosen agar tidak ditempatkan pada
slot unavailable yang telah didaftarkan. `SC2 Daily Campus Consistency` dan
`SC3 Max Daily Periods` berfokus pada kualitas distribusi beban mengajar,
yakni dengan mengurangi perpindahan lokasi kampus dalam satu hari dan
membatasi akumulasi beban mengajar harian dosen agar tidak terlalu padat.

Catatan metodologis penting adalah bahwa `fitness` pada solver Simulated
Annealing berbeda dari `score` yang dihasilkan `ConstraintChecker`. Pada
lapisan validasi dan pelaporan, `ConstraintChecker` menghitung skor agregat:

\[
score = 0.7 \cdot hardAvg + 0.3 \cdot softAvg
\]

Skor ini berguna untuk menampilkan kualitas solusi secara ringkas pada proses
validasi, tetapi skor tersebut bukan fungsi objektif optimasi yang
diminimalkan. Dengan demikian, analisis hasil optimasi pada penelitian ini
harus membedakan secara tegas antara `fitness` sebagai cost function solver,
`hardViolations` sebagai indikator kelayakan hard constraint, dan `score`
sebagai ukuran pelaporan pada `ConstraintChecker`.

Representasi kode untuk skor pelaporan ini terdapat pada `ConstraintChecker`.
Di sana, `hardAvg` dan `softAvg` dihitung terlebih dahulu, kemudian digabung
menjadi `overallScore = hardAvg * 0.7 + softAvg * 0.3`. Implementasi ini
menegaskan bahwa `ConstraintChecker.score` adalah skor evaluasi terpisah yang
berbeda dari `fitness` solver.

```ts
// apps/worker/src/utils/constraint-checker.ts
const hardAvg = hardCount > 0 ? hardScoreSum / hardCount : 1;
const softAvg = softCount > 0 ? softScoreSum / softCount : 1;
const overallScore = hardAvg * 0.7 + softAvg * 0.3;
```

### 4.3.3 Definisi Nilai Parameter Uji (Preset Parameter Fast, Medium, Slow)

Pada implementasi SIJAKU per June 25, 2026, preset `Fast`, `Medium`, dan
`Slow` merupakan definisi implementatif yang dibentuk sebagai paket parameter
uji yang bersifat konkret, bukan sekadar label umum pada antarmuka pengguna.
Secara sistem, hanya terdapat tiga nilai resmi `OptimizationPreset`, yaitu
`FAST`, `MEDIUM`, dan `SLOW`. Ketiga preset tersebut didefinisikan secara
konsisten pada lapisan frontend dan backend, kemudian digunakan sebagai dasar
pembentukan parameter optimasi yang dijalankan oleh sistem.

Alur pembentukan parameter dimulai ketika pengguna memilih preset pada
antarmuka. Setelah itu, sistem membentuk baseline parameter sesuai preset yang
dipilih, lalu menerapkan override global `optimizationAdvancedOverrides` jika
tersedia. Hasil penggabungan tersebut tidak langsung dipakai, melainkan
terlebih dahulu melalui proses normalisasi pada backend agar setiap nilai yang
masuk memenuhi batas validasi yang ditentukan sistem. Parameter yang telah
dinormalisasi inilah yang kemudian disimpan ke
`optimization_results.parameters` sebelum pekerjaan optimasi dikirim ke
worker. Dengan demikian, nilai yang tersimpan pada hasil optimasi bukan nama
preset secara simbolik, melainkan konfigurasi final yang benar-benar dipakai
pada saat eksekusi.

Implikasi dari alur tersebut adalah bahwa dokumentasi parameter uji pada
penelitian ini harus membedakan secara tegas antara dua hal. Pertama,
baseline preset aktif, yaitu konfigurasi awal yang didefinisikan secara resmi
di codebase. Kedua, parameter final yang tersimpan pada
`optimization_results.parameters`, yaitu konfigurasi yang telah melalui tahap
override dan normalisasi. Pembedaan ini penting agar analisis hasil pengujian
tidak mencampuradukkan antara definisi preset pada tingkat implementasi dan
nilai aktual yang digunakan pada proses optimasi tertentu.

Sebelum parameter dipakai atau disimpan, backend menerapkan validasi rentang
dan fallback default melalui `normalizeOptimizationParameters()`. Karena itu,
nilai invalid tidak diteruskan apa adanya, tetapi dikembalikan ke nilai
default normalizer. Batas input parameter utama yang relevan bagi pengujian
disajikan pada Tabel 4.9.

| Parameter | Batas input backend | Perilaku saat input invalid |
| --- | --- | --- |
| `initialTemperature` | minimum `1000` | Kembali ke default normalizer |
| `minTemperature` | minimum `0.0000001` | Kembali ke default normalizer |
| `coolingRate` | `0.9` sampai `0.9999` | Kembali ke default normalizer |
| `maxIterations` | `1000` sampai `1000000` | Kembali ke default normalizer |
| `hardConstraintWeight` | minimum `1000` | Kembali ke default normalizer |
| `reheatingThreshold` | minimum `100` | Kembali ke default normalizer |
| `reheatingFactor` | input API minimum `1`, tetapi normalisasi efektif hanya menerima nilai `> 1` | Nilai `<= 1` kembali ke default normalizer |
| `maxReheats` | `1` sampai `100` | Kembali ke default normalizer |
| `tabuTenure` | minimum `10` | Kembali ke default normalizer |
| `maxTabuListSize` | minimum `100` | Kembali ke default normalizer |
| `logInterval` | minimum `1` | Kembali ke default normalizer |

Tabel 4.9 Batas input parameter optimasi utama pada normalizer backend

Di atas batas input tersebut, SIJAKU mendefinisikan tiga baseline preset aktif
yang dipakai konsisten pada frontend dan backend. Ketiga baseline ini adalah
sumber nilai resmi untuk pengujian preset pada penelitian ini. Nilai baseline
aktif tersebut disajikan pada Tabel 4.10.

| Parameter | Fast | Medium | Slow |
| --- | --- | --- | --- |
| `initialTemperature` | `100000` | `100000` | `100000` |
| `minTemperature` | `0.0000001` | `0.0000001` | `0.0000001` |
| `coolingRate` | `0.9995` | `0.9995` | `0.9995` |
| `maxIterations` | `20000` | `60000` | `100000` |
| `hardConstraintWeight` | `100000` | `100000` | `100000` |
| `reheatingThreshold` | `500` | `50000000` | `500` |
| `reheatingFactor` | `150` | `2` | `2` |
| `maxReheats` | `10` | `20` | `20` |
| `tabuSearchEnabled` | `false` | `true` | `true` |
| `tabuTenure` | `50` | `5000` | `5000` |
| `maxTabuListSize` | `1000` | `10000` | `10000` |
| `aspirationEnabled` | `true` | `true` | `true` |
| `enableIntensification` | `false` | `false` | `false` |
| `logInterval` | `500` | `1000` | `2000` |

Tabel 4.10 Baseline preset parameter aktif `Fast`, `Medium`, dan `Slow`

Tabel 4.10 menunjukkan bahwa perbedaan utama antar preset terletak pada
intensitas eksplorasi, frekuensi logging, dan aktivasi tabu search. Preset
`Fast` memakai jumlah iterasi paling kecil dan sejak baseline sudah
menonaktifkan tabu search. Preset `Medium` dan `Slow` mempertahankan struktur
parameter inti yang sama, tetapi menaikkan jumlah iterasi serta memakai tabu
search aktif dengan tenure dan ukuran daftar tabu yang jauh lebih besar.
Dengan demikian, istilah `Fast`, `Medium`, dan `Slow` pada penelitian ini
merujuk pada konfigurasi runtime yang spesifik, bukan pada kategori konseptual
yang dapat diisi angka arbitrer.

Di samping baseline tersebut, varian pengujian "tanpa tabu" bukan preset resmi
kedua yang berdiri sendiri di codebase. Varian ini terbentuk ketika baseline
preset dioverride dengan `tabuSearchEnabled = false`. Karena penyimpanan hasil
optimasi memakai parameter final yang telah dinormalisasi, field tabu seperti
`tabuTenure`, `maxTabuListSize`, dan `aspirationEnabled` tetap dapat tersimpan
di `optimization_results.parameters`, walaupun secara operasional diabaikan
saat tabu search nonaktif. Representasi varian non-tabu yang tersimpan
disajikan pada Tabel 4.11.

| Parameter | Fast tanpa tabu | Medium tanpa tabu | Slow tanpa tabu |
| --- | --- | --- | --- |
| `initialTemperature` | `100000` | `100000` | `100000` |
| `minTemperature` | `0.0000001` | `0.0000001` | `0.0000001` |
| `coolingRate` | `0.9995` | `0.9995` | `0.9995` |
| `maxIterations` | `20000` | `60000` | `100000` |
| `hardConstraintWeight` | `100000` | `100000` | `100000` |
| `reheatingThreshold` | `500` | `50000000` | `500` |
| `reheatingFactor` | `150` | `2` | `2` |
| `maxReheats` | `10` | `20` | `20` |
| `tabuSearchEnabled` | `false` | `false` | `false` |
| `tabuTenure` | `50` | `5000` | `5000` |
| `maxTabuListSize` | `1000` | `10000` | `10000` |
| `aspirationEnabled` | `true` | `true` | `true` |
| `enableIntensification` | `false` | `false` | `false` |
| `logInterval` | `500` | `1000` | `2000` |

Tabel 4.11 Varian parameter tersimpan untuk skenario non-tabu

Untuk `Fast tanpa tabu`, nilai pada Tabel 4.11 identik dengan baseline
`Fast` karena preset `Fast` memang sudah mendefinisikan
`tabuSearchEnabled = false` pada runtime. Untuk `Medium tanpa tabu` dan
`Slow tanpa tabu`, perubahan implementatif yang terjadi hanya penonaktifan
flag `tabuSearchEnabled`, sedangkan `tabuTenure`, `maxTabuListSize`, dan
`aspirationEnabled` tetap tersimpan sebagai bagian dari payload final. Oleh
karena itu, field-field tersebut harus dipahami sebagai parameter tersimpan,
bukan indikator bahwa mekanisme tabu tetap dijalankan.

Secara metodologis, konfigurasi `Fast` cenderung menghasilkan ruang eksplorasi
yang lebih singkat karena jumlah iterasinya lebih rendah dan tabu search tidak
aktif sejak baseline. Sebaliknya, konfigurasi `Medium` dan terutama `Slow`
memberikan horizon pencarian yang lebih panjang melalui peningkatan jumlah
iterasi, sehingga solver memperoleh peluang yang lebih besar untuk menekan
konflik hard constraint sekaligus memperhalus penalti soft constraint. Oleh
karena itu, perbedaan ketiga preset pada penelitian ini tidak dipahami sebagai
sekadar variasi nama, melainkan sebagai perbedaan tingkat intensitas pencarian
yang secara nyata diterapkan pada sistem.

Sebagai catatan metodologis, seluruh angka yang digunakan pada subbab ini
diturunkan hanya dari jejak implementasi aktif yang dapat diverifikasi pada
codebase, khususnya definisi preset pada frontend dan backend, mekanisme
penyimpanan parameter final pada layanan optimasi, serta prosedur normalisasi
parameter pada backend. Dengan demikian, angka manual di luar codebase tidak
digunakan sebagai dasar penulisan apabila tidak ditemukan dukungan
implementatif yang jelas. Atas dasar itu pula, dugaan konfigurasi lain yang
tidak memiliki jejak runtime, seperti varian `Fast + Tabu` dengan
`tabuTenure = 100`, tidak diperlakukan sebagai fakta implementasi dalam
penelitian ini.
