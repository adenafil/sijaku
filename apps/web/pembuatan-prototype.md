## 3.3 Pembuatan Prototype Iterasi I

Prototype Iterasi I merupakan rancangan antarmuka pengguna (User Interface/UI) awal yang menggambarkan secara visual bagaimana sistem UCTP (University Course Timetabling Problem) akan beroperasi dan berinteraksi dengan pengguna. Pada bagian ini dijelaskan secara detail mengenai setiap halaman atau route yang tersedia dalam sistem, mulai dari halaman autentikasi hingga halaman pengelolaan data dan optimasi jadwal.

### 3.3.1 Halaman Login

Halaman login merupakan pintu masuk utama bagi pengguna untuk mengakses sistem UCTP. Halaman ini dirancang dengan tampilan yang modern dan profesional, menampilkan informasi sistem di panel kiri dan form login di panel kanan. Pada panel kiri ditampilkan statistik sistem seperti jumlah mata kuliah (150+), dosen (45), dan ruangan (28) yang tersedia. Panel kanan berisi form login dengan field email dan password, dilengkapi fitur toggle show/hide password serta checkbox untuk mengingat sesi login. Terdapat juga informasi demo credentials untuk akses percobaan sistem.

**Gambar 3.8 Halaman Login**

### 3.3.2 Halaman Dashboard

Halaman dashboard berfungsi sebagai pusat kendali utama yang ditampilkan setelah pengguna berhasil masuk ke dalam sistem. Halaman ini menyajikan ringkasan komprehensif mengenai kondisi dan statistik sistem penjadwalan dalam satu tampilan yang terintegrasi. Terdapat banner selamat datang yang menampilkan informasi semester aktif (Semester Genap 2025/2026). Bagian statistik sistem menampilkan jumlah total courses, lecturers, rooms, dan classes dalam bentuk card yang informatif. Halaman ini juga dilengkapi dengan berbagai grafik visualisasi data seperti Fitness Chart untuk melihat riwayat nilai fitness optimasi, Room Utilization Chart untuk menampilkan tingkat pemanfaatan ruangan, Weekly Distribution Chart untuk distribusi jadwal per hari, serta tabel Recent Activity yang menampilkan aktivitas terbaru dalam sistem. Schedule Preview memberikan gambaran singkat jadwal yang telah dibuat. Seluruh elemen disusun dalam layout yang responsif dengan sidebar navigasi di sisi kiri untuk memudahkan pengguna berpindah antar menu.

**Gambar 3.9 Halaman Dashboard**

### 3.3.3 Halaman Schedule

Halaman schedule merupakan tampilan utama untuk melihat dan mengelola jadwal kuliah dalam format tabel mingguan. Halaman ini menampilkan grid jadwal yang terorganisir berdasarkan hari (Senin-Sabtu) dan slot waktu, dengan dukungan fitur drag-and-drop untuk memindahkan jadwal secara interaktif. Terdapat badge status yang menunjukkan kondisi jadwal (Validated) dan informasi semester aktif. Bagian atas halaman dilengkapi dengan info banner yang memberikan tips penggunaan fitur drag-and-drop. Tabel jadwal dapat ditampilkan dalam mode fullscreen dengan kontrol zoom in/zoom out untuk memudahkan pengguna melihat detail jadwal. Setiap cell pada grid dapat menampung informasi mata kuliah, ruangan, dan dosen yang terjadwal. Sistem secara otomatis mendeteksi konflik jadwal ketika terjadi tumpang tindih. Tombol fullscreen memungkinkan pengguna untuk melihat jadwal dalam tampilan layar penuh yang lebih luas.

**Gambar 3.10 Halaman Schedule**

### 3.3.4 Halaman Schedule Simple

Halaman schedule simple menyediakan tampilan jadwal yang lebih sederhana dan fokus pada per kelas. Halaman ini memungkinkan pengguna untuk memilih kelas tertentu dan melihat jadwal lengkap untuk kelas tersebut. Terdapat selector kelas yang menampilkan daftar semua kelas yang tersedia dalam sistem. Halaman ini mendukung dua mode tampilan: Grid View yang menampilkan jadwal dalam bentuk tabel interaktif dengan fitur drag-and-drop untuk mengedit jadwal, dan List View yang menampilkan jadwal dalam bentuk daftar yang terkelompok per hari. Setiap item jadwal menampilkan informasi lengkap seperti nama mata kuliah, program studi, waktu, ruangan, jumlah peserta, dan dosen pengajar. Mode Grid dilengkapi dengan color coding berdasarkan program studi untuk memudahkan identifikasi. Terdapat juga legenda program studi di bagian bawah yang menunjukkan pemetaan warna untuk setiap prodi. Fitur fullscreen dengan kontrol zoom tersedia untuk kenyamanan melihat jadwal dalam layar penuh.

**Gambar 3.11 Halaman Schedule Simple**

### 3.3.5 Halaman Manajemen Ruangan

Halaman manajemen ruangan dirancang untuk mengelola data ruang kelas dan fasilitas yang tersedia di kampus. Halaman ini menampilkan tabel lengkap seluruh ruangan dengan informasi detail seperti kode ruangan, nama ruangan, tipe ruangan (Theory/Lab Multimedia), dan kapasitas. Setiap ruangan ditampilkan dalam card yang menampilkan ikon kapasitas dengan jumlah kursi. Terdapat fitur pencarian untuk memudahkan menemukan ruangan tertentu. Pada bagian atas halaman tersedia tombol aksi untuk Import data dari file Excel, Export data ke Excel, dan Add Room untuk menambah ruangan baru. Setiap baris tabel dilengkapi dengan tombol Edit untuk mengubah data ruangan dan Delete untuk menghapus ruangan. Halaman ini juga mendukung penghapusan bulk (multiple selection) untuk efisiensi pengelolaan data. Form tambah/edit ruangan ditampilkan dalam sheet panel samping yang berisi field kode ruangan, nama ruangan, tipe ruangan (dropdown), dan kapasitas. Dialog import Excel menyediakan template dan panduan field yang diperlukan untuk impor data massal.

**Gambar 3.12 Halaman Manajemen Ruangan**

### 3.3.6 Halaman Manajemen Dosen

Halaman manajemen dosen berfungsi sebagai pusat pengelolaan data tenaga pengajar atau faculty members. Halaman ini menampilkan daftar lengkap dosen dengan informasi yang komprehensif meliputi kode dosen, nama lengkap, program studi, hari riset (research day), dan batas maksimal jam mengajar per hari. Setiap dosen ditampilkan dengan avatar yang berisi inisial nama dan informasi jumlah mata kuliah yang diampu. Terdapat fitur pencarian untuk memfilter dosen berdasarkan nama, kode, atau program studi. Bagian atas halaman menyediakan tombol Import untuk mengimpor data dosen dari Excel, Export untuk mengekspor data, dan Add Lecturer untuk menambah dosen baru. Form pengelolaan dosen mencakup field yang detail seperti kode dosen, nama lengkap, program studi, hari riset (dropdown), waktu preferensi mengajar, waktu transit antar kelas, maksimal periode per hari, dan ruangan yang diprioritaskan. Setiap dosen dapat diedit atau dihapus melalui tombol aksi pada setiap baris tabel. Halaman ini memastikan data dosen terorganisir dengan baik untuk kebutuhan proses penjadwalan.

**Gambar 3.13 Halaman Manajemen Dosen**

### 3.3.7 Halaman Manajemen Mata Kuliah

Halaman manajemen mata kuliah merupakan tampilan untuk mengelola seluruh data mata kuliah yang tersedia dalam sistem. Halaman ini menampilkan katalog lengkap mata kuliah dengan informasi detail seperti kode mata kuliah, nama mata kuliah, program studi, kelas, jumlah SKS, jenis (wajib/pilihan), jumlah peserta, dan dosen pengajar. Setiap mata kuliah ditampilkan dengan badge kode unik dan informasi apakah mata kuliah memerlukan laboratorium. Tabel dilengkapi dengan fitur pencarian untuk memudahkan menemukan mata kuliah tertentu. Tombol aksi tersedia untuk Import data massal, Export data, dan Add Course untuk menambah mata kuliah baru. Form pengelolaan mata kuliah sangat komprehensif mencakup field program studi, kode mata kuliah, nama kelas, nama mata kuliah, SKS, jumlah peserta, tipe kelas (pagi/sore), jenis mata kuliah, checkbox kebutuhan lab, dan section khusus untuk mengelola dosen pengajar (primary, secondary, dan external lecturers). Terdapat juga field untuk menentukan ruangan yang diprioritaskan. Setiap mata kuliah dapat diedit atau dihapus sesuai kebutuhan.

**Gambar 3.14 Halaman Manajemen Mata Kuliah**

### 3.3.8 Halaman Pengaturan

Halaman pengaturan menyediakan antarmuka untuk mengkonfigurasi berbagai aspek aplikasi sesuai kebutuhan pengguna. Halaman ini terbagi dalam beberapa section yang terorganisir. Section Appearance memungkinkan pengguna untuk memilih tema tampilan antara Light, Dark, atau System yang mengikuti pengaturan perangkat. Section General Settings berisi konfigurasi semester aktif dan nama institusi. Section Notifications mengelola preferensi notifikasi seperti auto-save schedule, email notifications, dan optimization alerts yang dapat diaktifkan/nonaktifkan melalui toggle switch. Section Schedule Constraints memungkinkan pengaturan batasan penjadwalan seperti waktu mulai terawal, waktu selesai terakhir, izin kelas berturut-turut, dan preferensi sesi pagi. Setiap section disajikan dalam card yang jelas dengan ikon dan deskripsi yang informatif. Di bagian bawah terdapat tombol Reset to Defaults untuk mengembalikan pengaturan ke nilai awal dan Save Changes untuk menyimpan perubahan konfigurasi.

**Gambar 3.15 Halaman Pengaturan**

### 3.3.9 Halaman Monitor

Halaman monitor berfungsi untuk memantau performa sistem dan riwayat proses optimasi yang telah dilakukan. Halaman ini menampilkan grid statistik sistem real-time meliputi CPU Usage dengan progress bar, Memory usage dalam MB dengan persentase penggunaan, Uptime sistem sejak terakhir restart dengan indikator status running, dan Status kesehatan sistem (Healthy). Bagian Performance Metrics menampilkan metrik performa seperti average response time, database queries per second, active connections, dan cache hit rate dalam bentuk progress bar visual. Bagian Optimization History menampilkan riwayat lengkap proses optimasi yang telah berjalan dengan informasi tanggal/waktu, jumlah iterasi/generations, nilai fitness yang dicapai, durasi proses, dan status hasil. Setiap riwayat optimasi ditampilkan dalam card dengan color coding berdasarkan nilai fitness (hijau untuk >=85%, kuning untuk 75-85%, dan oranye untuk <75%). Halaman ini membantu pengguna dalam memantau kondisi sistem dan mengevaluasi hasil-hasil optimasi yang telah dilakukan.

**Gambar 3.16 Halaman Monitor**

### 3.3.10 Halaman Optimasi

Halaman optimasi merupakan pusat kendali untuk menjalankan dan mengkonfigurasi algoritma Simulated Annealing (SA) yang dikombinasikan dengan Tabu Search. Halaman ini terbagi dalam beberapa panel yang saling terintegrasi. Panel Optimization Control berisi kontrol utama untuk memulai/menghentikan proses optimasi dengan progress bar iterasi, serta menampilkan statistik real-time seperti Best Cost, Current Cost, Temperature, Hard Violations, Soft Violations, dan Tabu Hits. Panel Algorithm Parameters menyediakan konfigurasi parameter SA yang terbagi dalam beberapa collapsible section: Core SA Parameters (initial temperature, min temperature, cooling rate, max iterations, hard constraint weight), Reheating Configuration (threshold, factor, max reheats), Tabu Search Configuration (enable/disable, tabu tenure, max tabu list size, aspiration), dan Intensification Configuration. Panel Charts menampilkan visualisasi grafik proses optimasi dengan tab Cost, Temperature, Violations, dan Tabu yang diupdate secara real-time. Bagian bawah terdapat Results Table yang menampilkan riwayat hasil optimasi dengan kemampuan untuk memilih, menghapus, menjalankan ulang, dan mengekspor hasil ke format CSV atau JSON. Setiap hasil optimasi menampilkan metrik lengkap seperti final cost, improvement percentage, hard/soft violations, total iterations, dan duration.

**Gambar 3.17 Halaman Optimasi**

**Evaluasi Prototype Iterasi I**

Evaluasi terhadap prototype Iterasi I menghasilkan beberapa masukan yang menjadi dasar perbaikan pada Iterasi II. Masukan tersebut meliputi:

- Label `research day` pada halaman lecturers kurang representatif sehingga perlu diganti menjadi waktu tidak bisa mengajar.
- Input `preferred time` dosen perlu dihapus dan digantikan dengan default constraint berbasis kampus mengajar pertama.
- Validasi pilihan rooms pada form courses perlu dilakukan secara langsung sebelum data disimpan.
- Input dosen pada form courses perlu dibuat lebih fleksibel agar dapat memuat lebih dari empat dosen pengampu.
- Sistem perlu menyediakan versioning academic untuk membedakan periode penjadwalan antar semester.
- Sistem perlu menyediakan integrasi API key untuk mendukung kebutuhan integrasi eksternal.
- Fitur drag-and-drop jadwal perlu dilengkapi validasi konflik secara langsung agar perubahan manual tidak menghasilkan jadwal yang bentrok.

## 3.4 Pembuatan Prototype Iterasi II

Prototype Iterasi II merupakan implementasi perbaikan terhadap prototype awal berdasarkan hasil evaluasi Iterasi I. Pada tahap ini, perbaikan difokuskan pada penyempurnaan istilah, validasi input, fleksibilitas pengelolaan data akademik, dukungan integrasi, dan validasi konflik jadwal manual.

Rincian perbaikan yang dilakukan pada Iterasi II meliputi:

- Mengganti label `research day` menjadi waktu tidak bisa mengajar pada form halaman lecturers.
- Menghapus input `preferred time` dosen dan menggantinya dengan default constraint berbasis kampus mengajar pertama.
- Menambahkan validasi langsung saat memilih rooms pada form courses.
- Menyederhanakan input dosen pada form courses agar mendukung lebih dari empat dosen pengampu.
- Menambahkan versioning control akademik untuk penjadwalan lintas semester.
- Menambahkan fitur integrasi API key.
- Menambahkan validasi langsung saat memindahkan timetabling card melalui fitur drag-and-drop, termasuk notifikasi error ketika terjadi konflik dan pengembalian kartu ke posisi semula.

Hasil Iterasi II telah mengakomodasi masukan pada evaluasi Iterasi I dan menjadi dasar pengembangan sistem pada tahap berikutnya.
