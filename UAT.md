# 4.5.2 Evaluasi penerimaan pengguna (User Acceptance Test - UAT)

Subbab ini menyajikan contoh naskah evaluasi penerimaan pengguna untuk sistem
SIJAKU. User Acceptance Test (UAT) merupakan evaluasi yang dilakukan bersama
pengguna akhir untuk menilai apakah sistem dapat diterima pada konteks
operasional nyata. Berbeda dengan pengujian black-box yang berfokus pada
kebenaran fungsi sistem, UAT menilai penerimaan pengguna terhadap kemudahan
penggunaan, kesesuaian fitur, efisiensi alur kerja, dan kebermanfaatan hasil
yang dihasilkan sistem.

Dalam penelitian ini, UAT diposisikan sebagai evaluasi yang melibatkan
administrator akademik UISI sebagai aktor utama pengguna sistem. Pelaksanaan
UAT dilakukan setelah fitur inti SIJAKU tersedia dan telah melalui pengujian
fungsional, sehingga fokus evaluasi tidak lagi pada verifikasi detail teknis
algoritma, melainkan pada penerimaan pengguna terhadap sistem yang digunakan.
Karena dokumen ini disusun sebagai contoh naskah akademik, seluruh bagian
berikut disajikan sebagai instrumen UAT yang digunakan, skenario evaluasi yang
diajukan, serta format rekapitulasi hasil yang dapat diisi setelah kegiatan UAT
riil dilakukan.

## Metode pelaksanaan UAT

Pelaksanaan UAT pada SIJAKU dirancang dalam dua tahap yang saling melengkapi.
Tahap pertama adalah task-based UAT, yaitu responden diminta menjalankan
skenario tugas operasional yang mewakili penggunaan riil sistem. Tahap kedua
adalah pengisian kuesioner penilaian menggunakan skala Likert 1 sampai 5 untuk
menangkap persepsi pengguna terhadap sistem secara terstruktur.

Skala Likert yang digunakan dalam instrumen ini didefinisikan sebagai berikut.

| Skor | Makna |
|------|-------|
| 1 | Sangat Tidak Setuju |
| 2 | Tidak Setuju |
| 3 | Netral |
| 4 | Setuju |
| 5 | Sangat Setuju |

Hasil UAT dianalisis menggunakan skor per butir, rata-rata per aspek, dan
rata-rata keseluruhan. Interpretasi nilai yang digunakan dalam analisis adalah
sebagai berikut.

| Rentang nilai | Interpretasi |
|---------------|--------------|
| 4.21-5.00 | Sangat Baik / Sangat Diterima |
| 3.41-4.20 | Baik / Diterima |
| 2.61-3.40 | Cukup |
| 1.81-2.60 | Kurang |
| 1.00-1.80 | Sangat Kurang |

Kriteria penerimaan sistem dalam penelitian ini ditetapkan sebagai berikut.

1. Sistem dinyatakan memenuhi penerimaan tugas apabila seluruh tugas utama
   dapat diselesaikan tanpa kegagalan kritis.
2. Sistem dinyatakan diterima apabila rata-rata keseluruhan kuesioner minimal
   berada pada kategori Baik / Diterima.

## Skenario tugas UAT

Skenario evaluasi yang diajukan pada SIJAKU disusun berdasarkan fitur utama
yang tersedia pada aplikasi web saat ini, yaitu alur `login`, `Dashboard`,
pengelolaan versi akademik aktif, `Courses`, `Lecturers`, `Rooms`,
`Optimization`, `Monitor`, validasi konflik saat perubahan jadwal, serta ekspor
hasil optimasi. Untuk penyajian di skripsi, rekap hasil UAT dapat dibuat lebih
ringkas dengan kolom `No`, `Kode UAT`, `Fitur`, dan `Hasil`.

Pada format ini, kolom `Hasil` diisi dengan ringkasan observasi sekaligus
keputusan hasil pengujian. Dengan demikian, peneliti tidak perlu memisahkan
kolom `Hasil observasi` dan `Status`, tetapi cukup menuliskan keterangan
singkat seperti "Berhasil, pengguna dapat ..." atau "Tidak berhasil, sistem
tidak ...".

| No | Kode UAT | Fitur | Hasil |
|----|----------|-------|-------|
| 1 | UAT-01 | Login pengguna | Berhasil/Tidak Berhasil, pengguna dapat masuk ke sistem menggunakan akun administrator akademik dan diarahkan ke dashboard. |
| 2 | UAT-02 | Dashboard sistem | Berhasil/Tidak Berhasil, dashboard menampilkan ringkasan informasi sistem, semester aktif, dan data pendukung yang dibutuhkan pengguna. |
| 3 | UAT-03 | Pengaturan versi akademik aktif | Berhasil/Tidak Berhasil, pengguna dapat melihat dan menyesuaikan versi akademik aktif melalui pengaturan atau pemilih semester yang tersedia. |
| 4 | UAT-04 | Import data master dari Excel | Berhasil/Tidak Berhasil, sistem memproses file Excel untuk data master dan menampilkan ringkasan hasil impor. |
| 5 | UAT-05 | Pengelolaan data mata kuliah (`Courses`) | Berhasil/Tidak Berhasil, data mata kuliah dapat ditambah atau diubah dan perubahan muncul pada daftar data. |
| 6 | UAT-06 | Pengelolaan data dosen dan `unavailability` (`Lecturers`) | Berhasil/Tidak Berhasil, data dosen dapat dikelola dan rentang ketidaktersediaan dosen dapat disimpan serta ditampilkan kembali. |
| 7 | UAT-07 | Pengelolaan data ruangan (`Rooms`) | Berhasil/Tidak Berhasil, data ruangan dapat ditambah atau diubah dan perubahan muncul pada daftar data. |
| 8 | UAT-08 | Menjalankan optimasi dengan preset (`Optimization`) | Berhasil/Tidak Berhasil, proses optimasi dapat dijalankan menggunakan preset yang tersedia dan prosesnya mulai tercatat pada sistem. |
| 9 | UAT-09 | Monitoring proses dan validasi konflik jadwal | Berhasil/Tidak Berhasil, pengguna dapat memantau progres optimasi dan sistem menampilkan peringatan atau penolakan saat perubahan jadwal memicu konflik. |
| 10 | UAT-10 | Melihat dan mengekspor hasil optimasi | Berhasil/Tidak Berhasil, pengguna dapat membuka hasil optimasi dan mengekspor keluaran ke format CSV, JSON, atau PDF. |

Apabila peneliti memerlukan uraian pelaksanaan yang lebih rinci, penjelasan
naratif untuk tiap butir pada tabel di atas dapat ditambahkan dalam paragraf
sebelum atau sesudah tabel, tanpa harus mengubah format rekap hasil yang
ringkas.

## Instrumen kuesioner UAT

Setelah responden menyelesaikan skenario tugas, responden diminta mengisi
kuesioner penilaian untuk menilai pengalaman penggunaan sistem. Butir
pernyataan berikut dibagi ke dalam empat aspek utama, yaitu usability,
functionality, efficiency, dan output acceptance/usefulness. Tabel berikut
merupakan format instrumen kuesioner yang dapat langsung digunakan.

| No | Pernyataan | Aspek | Skor 1-5 |
|----|------------|-------|----------|
| 1 | Antarmuka SIJAKU mudah dipahami pada penggunaan pertama. | Usability |  |
| 2 | Navigasi antar modul memudahkan perpindahan pekerjaan. | Usability |  |
| 3 | Fitur penyusunan atau penyesuaian jadwal mudah digunakan. | Usability |  |
| 4 | Fitur pengelolaan data master telah mendukung kebutuhan administrasi akademik. | Functionality |  |
| 5 | Fitur validasi konflik membantu mencegah kesalahan penjadwalan. | Functionality |  |
| 6 | Fitur optimasi dan monitoring sudah berjalan sesuai kebutuhan operasional. | Functionality |  |
| 7 | SIJAKU mempercepat proses pengelolaan jadwal dibanding cara sebelumnya. | Efficiency |  |
| 8 | Fitur impor data dan otomatisasi optimasi membantu menghemat waktu kerja. | Efficiency |  |
| 9 | Hasil jadwal yang dihasilkan sistem dapat diterima untuk kebutuhan akademik. | Output acceptance / usefulness |  |
| 10 | Secara umum SIJAKU layak digunakan untuk mendukung proses penjadwalan kuliah di UISI. | Output acceptance / usefulness |  |

Bagian komentar terbuka dapat ditambahkan untuk menangkap masukan kualitatif
yang tidak tercakup pada butir kuesioner tertutup.

**Saran atau masukan pengguna terhadap SIJAKU:**  
..............................................................................  
..............................................................................  
..............................................................................

## Tabel hasil dan analisis

Bagian ini disiapkan sebagai format rekapitulasi hasil setelah wawancara dan
pelaksanaan UAT selesai dilakukan. Seluruh tabel berikut masih berupa template
siap isi dan belum merepresentasikan hasil riil.

### Rekap hasil task-based UAT

Bagian ini merangkum hasil pelaksanaan skenario UAT dalam bentuk singkat.
Karena kolom `Hasil` telah memuat observasi sekaligus keputusan, tabel ini
dapat langsung digunakan pada bab hasil tanpa menambah kolom status terpisah.

| No | Kode UAT | Fitur | Hasil |
|----|----------|-------|-------|
| 1 | UAT-01 | Login pengguna |  |
| 2 | UAT-02 | Dashboard sistem |  |
| 3 | UAT-03 | Pengaturan versi akademik aktif |  |
| 4 | UAT-04 | Import data master dari Excel |  |
| 5 | UAT-05 | Pengelolaan data mata kuliah (`Courses`) |  |
| 6 | UAT-06 | Pengelolaan data dosen dan `unavailability` (`Lecturers`) |  |
| 7 | UAT-07 | Pengelolaan data ruangan (`Rooms`) |  |
| 8 | UAT-08 | Menjalankan optimasi dengan preset (`Optimization`) |  |
| 9 | UAT-09 | Monitoring proses dan validasi konflik jadwal |  |
| 10 | UAT-10 | Melihat dan mengekspor hasil optimasi |  |

Contoh cara mengisi kolom `Hasil` adalah sebagai berikut:

1. `Berhasil, pengguna dapat masuk ke dashboard menggunakan akun administrator akademik.`
2. `Berhasil, sistem menampilkan peringatan ketika perubahan jadwal memicu konflik.`
3. `Tidak Berhasil, file impor gagal diproses sehingga ringkasan hasil impor tidak muncul.`

### Rekap skor tiap butir

Bagian ini menyiapkan format rekap skor per pernyataan agar peneliti dapat
langsung mencatat nilai yang diberikan responden pada setiap butir instrumen.

| No | Aspek | Skor |
|----|-------|------|
| 1 | Usability |  |
| 2 | Usability |  |
| 3 | Usability |  |
| 4 | Functionality |  |
| 5 | Functionality |  |
| 6 | Functionality |  |
| 7 | Efficiency |  |
| 8 | Efficiency |  |
| 9 | Output acceptance / usefulness |  |
| 10 | Output acceptance / usefulness |  |

### Rekap rata-rata per aspek

Bagian ini menyajikan format perhitungan untuk melihat kecenderungan penilaian
responden pada setiap aspek evaluasi.

| Aspek | Jumlah skor | Jumlah butir | Rata-rata aspek | Interpretasi |
|-------|-------------|--------------|-----------------|--------------|
| Usability |  | 3 |  |  |
| Functionality |  | 3 |  |  |
| Efficiency |  | 2 |  |  |
| Output acceptance / usefulness |  | 2 |  |  |

Rumus naratif yang digunakan adalah:

- Rata-rata aspek = jumlah skor pada aspek / jumlah butir aspek

### Rata-rata keseluruhan

Bagian ini menyiapkan ringkasan akhir untuk menentukan tingkat penerimaan
sistem secara umum berdasarkan seluruh butir penilaian.

| Total skor seluruh butir | Jumlah seluruh butir | Rata-rata keseluruhan | Interpretasi | Keputusan penerimaan |
|--------------------------|----------------------|-----------------------|--------------|----------------------|
|  | 10 |  |  |  |

Rumus naratif yang digunakan adalah:

- Rata-rata keseluruhan = jumlah seluruh skor / jumlah seluruh butir

## Template analisis akademik

Bagian ini menyediakan pola penulisan analisis yang dapat diisi setelah data
UAT riil diperoleh. Narasi berikut menggunakan bentuk akademik yang tidak
langsung mengklaim hasil sebelum data tersedia.

**Paragraf 1. Ringkasan pelaksanaan UAT dan peran responden**  
User Acceptance Test pada penelitian ini dilakukan dengan melibatkan
administrator akademik UISI sebagai responden utama. Responden diminta
menjalankan skenario evaluasi yang diajukan, mulai dari proses login,
pemeriksaan dashboard, penyesuaian versi akademik aktif, pengelolaan data
master, pengisian `unavailability` dosen, pelaksanaan optimasi, pemantauan
proses, validasi konflik jadwal, hingga peninjauan dan ekspor hasil. Setelah
menyelesaikan skenario tugas, responden mengisi instrumen UAT yang digunakan
dalam bentuk kuesioner skala Likert untuk menilai tingkat penerimaan terhadap
SIJAKU.

**Paragraf 2. Interpretasi per aspek**  
Berdasarkan format rekapitulasi hasil, analisis dapat dilakukan dengan melihat
nilai rata-rata pada aspek usability, functionality, efficiency, serta output
acceptance/usefulness. Aspek dengan nilai lebih tinggi menunjukkan bahwa
responden menilai SIJAKU semakin sesuai dengan kebutuhan operasionalnya,
sedangkan aspek dengan nilai lebih rendah menunjukkan adanya bagian sistem yang
masih memerlukan penyempurnaan pada sisi alur, antarmuka, ataupun dukungan
fitur.

**Paragraf 3. Kesimpulan penerimaan sistem**  
Kesimpulan penerimaan sistem ditentukan dengan menggabungkan dua indikator,
yaitu keberhasilan penyelesaian tugas utama tanpa kegagalan kritis dan nilai
rata-rata keseluruhan kuesioner. Apabila seluruh tugas utama dapat
diselesaikan dan rata-rata keseluruhan minimal berada pada kategori Baik /
Diterima, maka SIJAKU dapat dinyatakan diterima oleh pengguna pada konteks
operasional yang diuji. Sebaliknya, apabila salah satu indikator belum
terpenuhi, maka hasil UAT menunjukkan perlunya perbaikan lebih lanjut sebelum
sistem direkomendasikan untuk penggunaan yang lebih luas.

**Paragraf 4. Masukan perbaikan**  
Apabila pada bagian komentar terbuka responden memberikan saran atau masukan,
maka masukan tersebut dapat digunakan sebagai dasar evaluasi lanjutan.
Perbaikan dapat diarahkan pada penyederhanaan alur kerja, peningkatan kejelasan
informasi antarmuka, penyempurnaan dukungan validasi konflik, penyesuaian
pengelolaan data master, atau penyempurnaan format keluaran agar lebih sesuai
dengan kebutuhan administrasi akademik.

## Penekanan akademik

Bagian penutup ini menegaskan posisi UAT dalam penelitian agar tidak bercampur
dengan jenis pengujian lain. UAT pada SIJAKU digunakan untuk mengevaluasi
penerimaan pengguna, bukan untuk memverifikasi detail teknis algoritma
Simulated Annealing, Tabu Search, atau implementasi internal sistem. Oleh
karena itu, narasi pada subbab ini perlu menjaga kehati-hatian akademik dengan
menggunakan frasa seperti "instrumen UAT yang digunakan", "skenario evaluasi
yang diajukan", dan "format rekapitulasi hasil" selama data lapangan belum
diisikan.

Penulisan juga perlu menghindari klaim yang belum dibuktikan, seperti
"terbukti valid", "sangat memuaskan", atau "diterima sepenuhnya", sebelum
hasil observasi dan skor kuesioner riil tersedia. Dengan demikian, subbab ini
tetap konsisten sebagai contoh naskah evaluasi penerimaan pengguna yang siap
diisi dan dianalisis setelah pelaksanaan UAT sebenarnya.
