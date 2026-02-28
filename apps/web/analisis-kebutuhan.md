# 3.2 Analisis Kebutuhan

Setelah melalui tahapan observasi, wawancara, dan studi literatur mengenai metode optimasi serta sistem penjadwalan, langkah krusial berikutnya adalah melakukan analisis kebutuhan sistem. Tahap ini bertujuan untuk memetakan kebutuhan fungsional (fitur utama sistem) dan kebutuhan non-fungsional (atribut kualitas sistem) yang selaras dengan ekspektasi calon pengguna, yakni bagian administrasi akademik dan admin program studi.

Dalam kerangka metodologi Software Development Life Cycle (SDLC) model Prototyping, analisis kebutuhan berperan sebagai fondasi utama sebelum proses perancangan prototype awal dilakukan. Mengingat sifatnya yang iteratif, kebutuhan yang diidentifikasi pada tahap ini akan menjadi acuan dalam membangun model sistem yang kemudian akan dievaluasi dan disempurnakan berdasarkan umpan balik pengguna hingga mencapai spesifikasi akhir yang optimal.

## 3.2.1 Kebutuhan Fungsional

Kebutuhan fungsional merupakan kebutuhan yang berkaitan dengan fungsi-fungsi yang harus dimiliki oleh sistem untuk menyelesaikan permasalahan penjadwalan perkuliahan. Berdasarkan analisis terhadap alur kerja dan fitur-fitur yang ada pada aplikasi University Course Timetabling Problem (UCTP), berikut adalah daftar kebutuhan fungsional yang telah diidentifikasi:

**Tabel 3.1 Kebutuhan Fungsional**

| No | Kode | Fungsionalitas | Keterangan |
|----|------|----------------|------------|
| 1 | KF-01 | Autentikasi Pengguna | Sistem harus menyediakan fitur login bagi pengguna (administrator akademik) untuk mengakses sistem dengan keamanan yang memadai. |
| 2 | KF-02 | Dashboard Sistem | Sistem harus menampilkan dashboard yang berisi ringkasan statistik seperti jumlah dosen, mata kuliah, ruangan, dan jadwal yang telah dibuat serta visualisasi data dalam bentuk grafik. |
| 3 | KF-03 | Manajemen Data Dosen | Administrator dapat mengelola data dosen meliputi penambahan, pengeditan, dan penghapusan data dosen. Data dosen mencakup kode dosen, nama, program studi, waktu preferensi mengajar, hari riset, waktu transit, maksimum jam per hari, dan ruangan preferensi. |
| 4 | KF-04 | Manajemen Data Mata Kuliah | Administrator dapat mengelola data mata kuliah meliputi penambahan, pengeditan, dan penghapusan data. Data mata kuliah mencakup program studi, kelas, kode mata kuliah, nama mata kuliah, SKS, jenis (wajib/pilihan), jumlah peserta, kode dosen pengampu, tipe kelas (pagi/sore), kebutuhan laboratorium, dan ruangan preferensi. |
| 5 | KF-05 | Manajemen Data Ruangan | Administrator dapat mengelola data ruangan meliputi penambahan, pengeditan, dan penghapusan data ruangan. Data ruangan mencakup kode ruangan, nama ruangan, tipe ruangan (teori/laboratorium), dan kapasitas ruangan. |
| 6 | KF-06 | Import Data dari Excel | Sistem harus menyediakan fitur import data massal untuk dosen, mata kuliah, dan ruangan dari file Excel (.xlsx) untuk mempermudah pengisian data awal. |
| 7 | KF-07 | Export Data | Sistem harus dapat mengeksport data dosen, mata kuliah, dan ruangan ke dalam format Excel untuk keperluan dokumentasi dan backup. |
| 8 | KF-08 | Penyusunan Jadwal Manual | Administrator dapat menyusun jadwal perkuliahan secara manual dengan fitur drag-and-drop untuk menempatkan mata kuliah ke slot waktu tertentu dengan visualisasi grid jadwal harian. |
| 9 | KF-09 | Deteksi Konflik Jadwal | Sistem harus dapat mendeteksi dan memberikan peringatan adanya konflik jadwal seperti bentrok waktu dosen, bentrok ruangan, atau kapasitas ruangan yang tidak mencukupi secara real-time. |
| 10 | KF-10 | Optimisasi Jadwal Otomatis | Sistem harus dapat melakukan optimisasi jadwal secara otomatis menggunakan algoritma metaheuristik (Simulated Annealing dan Tabu Search) untuk menghasilkan jadwal yang optimal dengan mempertimbangkan hard constraints dan soft constraints. |
| 11 | KF-11 | Konfigurasi Parameter Optimisasi | Administrator dapat mengkonfigurasi parameter algoritma optimisasi seperti suhu awal, cooling rate, jumlah iterasi maksimum, dan parameter Tabu Search lainnya sebelum menjalankan proses optimisasi. |
| 12 | KF-12 | Monitoring Proses Optimisasi | Sistem harus menampilkan progress dan status proses optimisasi secara real-time termasuk grafik perkembangan fitness value, suhu, dan jumlah constraint violations. |
| 13 | KF-13 | Riwayat Optimisasi | Sistem harus menyimpan riwayat hasil optimisasi yang telah dilakukan beserta konfigurasi parameternya untuk dapat dibandingkan atau dijalankan ulang. |
| 14 | KF-14 | Visualisasi Jadwal | Sistem harus menampilkan jadwal perkuliahan dalam format tabel mingguan yang mudah dibaca dengan informasi lengkap mata kuliah, dosen, ruangan, dan waktu. |
| 15 | KF-15 | Filter dan Pencarian Jadwal | Pengguna dapat melakukan filter dan pencarian jadwal berdasarkan kriteria tertentu seperti program studi, dosen, ruangan, atau hari tertentu. |
| 16 | KF-16 | Monitoring Performa Sistem | Sistem harus menyediakan halaman monitoring yang menampilkan statistik penggunaan CPU, memory, dan riwayat proses optimisasi yang telah dilakukan. |
| 17 | KF-17 | Konfigurasi Aplikasi | Administrator dapat melakukan konfigurasi aplikasi seperti pengaturan tema tampilan (light/dark/system) dan pengaturan notifikasi. |
| 18 | KF-18 | Validasi Jadwal | Sistem harus melakukan validasi jadwal untuk memastikan tidak ada konflik sebelum jadwal disimpan atau diekspor. |
| 19 | KF-19 | Preview Jadwal | Sistem harus menyediakan fitur preview jadwal pada dashboard untuk melihat gambaran umum jadwal yang telah dibuat. |
| 20 | KF-20 | Navigasi Sidebar | Sistem harus menyediakan navigasi sidebar yang memudahkan pengguna berpindah antar modul (Dashboard, Dosen, Mata Kuliah, Ruangan, Jadwal, Optimisasi, Monitoring, dan Pengaturan). |

## 3.2.2 Kebutuhan Non-Fungsional

Kebutuhan non-fungsional merupakan kebutuhan yang berkaitan dengan kualitas dan karakteristik sistem secara keseluruhan, bukan pada fungsi spesifik yang dilakukan sistem. Kebutuhan ini menentukan bagaimana sistem harus beroperasi dan berperilaku.

**Tabel 3.2 Kebutuhan Non-Fungsional**

| No | Kode | Aspek | Keterangan |
|----|------|-------|------------|
| 1 | KNF-01 | Performa | Sistem harus mampu merespons interaksi pengguna dalam waktu kurang dari 2 detik. Proses optimisasi harus dapat dijalankan dengan efisien dan menampilkan progress secara real-time. |
| 2 | KNF-02 | Reliabilitas | Sistem harus dapat beroperasi dengan stabil dan tidak mengalami crash selama proses optimisasi. Data yang sedang diproses harus tetap aman meskipun terjadi gangguan. |
| 3 | KNF-03 | Usability | Antarmuka pengguna harus intuitif, mudah dipahami, dan konsisten. Penggunaan ikon, warna, dan layout harus mengikuti prinsip desain modern dengan tampilan yang responsif. |
| 4 | KNF-04 | Maintainability | Kode sistem harus terstruktur dengan baik menggunakan arsitektur komponen yang modular sehingga memudahkan pengembangan dan pemeliharaan di masa depan. |
| 5 | KNF-05 | Portability | Sistem harus dapat diakses melalui berbagai browser modern (Chrome, Firefox, Safari, Edge) dan responsif terhadap berbagai ukuran layar (desktop, tablet). |
| 6 | KNF-06 | Security | Data login dan informasi sensitif lainnya harus diamankan. Akses ke fitur-fitur utama hanya dapat dilakukan oleh pengguna yang telah terautentikasi. |
| 7 | KNF-07 | Scalability | Sistem harus mampu menangani penambahan data dosen, mata kuliah, dan ruangan dalam jumlah besar tanpa penurunan performa yang signifikan. |
| 8 | KNF-08 | Availability | Sistem harus tersedia dan dapat diakses selama jam kerja akademik tanpa downtime yang mengganggu proses penjadwalan. |
| 9 | KNF-09 | Interoperability | Sistem harus mendukung pertukaran data dengan format standar seperti Excel untuk memudahkan integrasi dengan sistem akademik yang sudah ada. |
| 10 | KNF-10 | Accessibility | Sistem harus memiliki kontras warna yang baik dan mendukung penggunaan keyboard navigation untuk meningkatkan aksesibilitas. |

## 3.2.3 Alur dan Modul Sistem

Berdasarkan kebutuhan fungsional yang telah diidentifikasi, sistem dirancang dengan beberapa modul utama yang saling terintegrasi. Berikut adalah rincian modul-modul sistem beserta alur kerjanya:

**Tabel 3.3 Modul Sistem**

| No | Modul | Deskripsi | Route |
|----|-------|-----------|-------|
| 1 | Autentikasi | Halaman login untuk mengakses sistem | `/` |
| 2 | Dashboard | Halaman utama yang menampilkan ringkasan sistem | `/dashboard` |
| 3 | Manajemen Dosen | Modul untuk mengelola data dosen | `/lecturers` |
| 4 | Manajemen Mata Kuliah | Modul untuk mengelola data mata kuliah | `/courses` |
| 5 | Manajemen Ruangan | Modul untuk mengelola data ruangan | `/rooms` |
| 6 | Penyusunan Jadwal | Modul untuk menyusun jadwal secara manual | `/schedule` |
| 7 | Tampilan Jadwal | Modul untuk melihat jadwal dalam format tabel | `/timetable` |
| 8 | Optimisasi | Modul untuk melakukan optimisasi jadwal otomatis | `/optimization` |
| 9 | Monitoring | Modul untuk memantau performa sistem | `/monitor` |
| 10 | Pengaturan | Modul untuk konfigurasi aplikasi | `/settings` |

### Alur Kerja Sistem

**1. Alur Persiapan Data:**
1. Administrator login ke sistem
2. Mengisi data master meliputi:
   - Data dosen beserta preferensi waktunya
   - Data mata kuliah beserta dosen pengampu dan ruangan preferensi
   - Data ruangan beserta kapasitas dan tipenya
3. Data dapat diinput manual satu per satu atau melalui import Excel untuk data massal

**2. Alur Penyusunan Jadwal Manual:**
1. Administrator masuk ke modul Schedule
2. Melihat grid jadwal yang tersedia
3. Melakukan drag-and-drop mata kuliah ke slot waktu yang diinginkan
4. Sistem secara otomatis mengecek konflik
5. Jika tidak ada konflik, jadwal dapat disimpan

**3. Alur Optimisasi Jadwal Otomatis:**
1. Administrator masuk ke modul Optimization
2. Mengkonfigurasi parameter algoritma (opsional, dapat menggunakan default)
3. Menjalankan proses optimisasi
4. Sistem menampilkan progress optimisasi secara real-time
5. Setelah selesai, hasil dapat dilihat dan disimpan
6. Riwayat optimisasi tersimpan untuk referensi

**4. Alur Monitoring:**
1. Administrator dapat memantau performa sistem kapan saja melalui modul Monitor
2. Melihat riwayat proses optimisasi yang telah dilakukan
3. Memantau penggunaan resource sistem

## 3.2.4 Constraint dalam Sistem

Dalam pengembangan sistem penjadwalan ini, terdapat beberapa constraint yang menjadi pertimbangan penting. Constraint ini dibagi menjadi dua kategori:

**Hard Constraints (Constraint Keras)**
Constraint yang harus dipenuhi dan tidak boleh dilanggar dalam pembuatan jadwal:

**Tabel 3.4 Hard Constraints**

| No | Kode | Constraint | Deskripsi |
|----|------|------------|-----------|
| 1 | HC-01 | Unavailability Time | Dosen tidak dapat mengajar pada waktu yang telah ditentukan sebagai waktu tidak tersedia (misal: hari riset) |
| 2 | HC-02 | Room Capacity | Jumlah peserta mata kuliah tidak boleh melebihi kapasitas ruangan yang dialokasikan |
| 3 | HC-03 | Lecturer Conflict | Seorang dosen tidak dapat mengajar dua mata kuliah pada waktu yang bersamaan |
| 4 | HC-04 | Room Conflict | Sebuah ruangan tidak dapat digunakan oleh dua mata kuliah pada waktu yang bersamaan |
| 5 | HC-05 | Transit Time | Terdapat waktu transit yang harus dipertimbangkan antar kelas untuk dosen yang sama |
| 6 | HC-06 | Room Type | Mata kuliah yang membutuhkan laboratorium harus dijadwalkan di ruang laboratorium |

**Soft Constraints (Constraint Lunak)**
Constraint yang sebaiknya dipenuhi untuk menghasilkan jadwal yang optimal, namun dapat dilanggar jika diperlukan dengan denda tertentu:

**Tabel 3.5 Soft Constraints**

| No | Kode | Constraint | Deskripsi |
|----|------|------------|-----------|
| 1 | SC-01 | Preferred Time | Mengupayakan jadwal sesuai dengan preferensi waktu mengajar dosen |
| 2 | SC-02 | Preferred Room | Mengupayakan penggunaan ruangan sesuai preferensi yang telah ditentukan |
| 3 | SC-03 | Load Balancing | Mendistribusikan beban mengajar dosen secara merata dalam seminggu |
| 4 | SC-04 | Consecutive Classes | Mengupayakan kelas yang berurutan untuk kelas yang sama berada pada hari dan ruangan yang sama |
| 5 | SC-05 | Time Spread | Menyebar jadwal mata kuliah secara merata dalam seminggu |

## 3.2.5 Use Case Sistem

Berdasarkan kebutuhan fungsional yang telah diidentifikasi, berikut adalah deskripsi use case utama yang menggambarkan interaksi antara aktor (pengguna) dengan sistem:

**Tabel 3.6 Use Case Sistem**

| No | Use Case | Aktor | Deskripsi |
|----|----------|-------|-----------|
| 1 | UC-01 | Login | Administrator | Pengguna melakukan autentikasi untuk mengakses sistem |
| 2 | UC-02 | Kelola Data Dosen | Administrator | Pengguna dapat menambah, mengedit, menghapus, dan melihat data dosen |
| 3 | UC-03 | Kelola Data Mata Kuliah | Administrator | Pengguna dapat menambah, mengedit, menghapus, dan melihat data mata kuliah |
| 4 | UC-04 | Kelola Data Ruangan | Administrator | Pengguna dapat menambah, mengedit, menghapus, dan melihat data ruangan |
| 5 | UC-05 | Import Data Excel | Administrator | Pengguna dapat mengimport data dari file Excel ke sistem |
| 6 | UC-06 | Susun Jadwal Manual | Administrator | Pengguna dapat menyusun jadwal dengan fitur drag-and-drop |
| 7 | UC-07 | Jalankan Optimisasi | Administrator | Pengguna dapat menjalankan algoritma optimisasi untuk menghasilkan jadwal otomatis |
| 8 | UC-08 | Monitoring Sistem | Administrator | Pengguna dapat melihat performa dan status sistem |
| 9 | UC-09 | Konfigurasi Sistem | Administrator | Pengguna dapat mengatur preferensi tampilan dan notifikasi |
| 10 | UC-10 | Lihat Jadwal | Administrator | Pengguna dapat melihat jadwal yang telah dibuat dalam berbagai format |

---

*Catatan: Analisis kebutuhan ini disusun berdasarkan fitur-fitur yang telah diimplementasikan dalam sistem UCTP (University Course Timetabling Problem) dengan menggunakan framework React dan TanStack Router.*
