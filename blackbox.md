# 4.5.1 Hasil pengujian fungsionalitas (black box testing)

Black box testing merupakan metode pengujian perangkat lunak yang menilai
kesesuaian fungsi sistem berdasarkan masukan, keluaran, dan perilaku yang
dapat diamati dari sisi pengguna, tanpa meninjau struktur kode atau logika
internal program. Pada konteks SIJAKU, pendekatan ini digunakan untuk
memverifikasi bahwa fitur-fitur utama sistem memberikan respons yang sesuai
dengan kebutuhan fungsional, baik pada proses autentikasi, pengelolaan data
master, validasi jadwal, maupun proses optimasi dan ekspor hasil.

Pengujian black box pada SIJAKU difokuskan pada skenario operasional yang
secara langsung merepresentasikan alur penggunaan sistem. Setiap skenario
dirancang untuk menguji apakah masukan tertentu menghasilkan keluaran,
perubahan status, atau pesan respons yang sesuai dengan fungsi yang
diharapkan. Dengan demikian, keberhasilan pengujian tidak diukur dari cara
sistem diimplementasikan, melainkan dari apakah perilaku sistem yang terlihat
oleh pengguna sudah memenuhi spesifikasi fungsional.

Berdasarkan implementasi SIJAKU saat ini, area pengujian fungsional utama
mencakup login pengguna, pengelolaan data program studi, dosen, mata kuliah,
dan ruangan, impor data Excel, pengaturan ketidaktersediaan dosen
(`unavailability`), pengelolaan dan validasi draft jadwal, pelaksanaan
optimasi dengan preset parameter, pemantauan progres optimasi, pembatalan
atau pengulangan optimasi, serta ekspor hasil optimasi. Rincian skenario uji
tersebut disajikan pada tabel berikut.

| ID | Fitur yang diuji | Skenario pengujian | Hasil yang diharapkan | Status |
| --- | --- | --- | --- | --- |
| BB-01 | Login pengguna | Pengguna memasukkan email dan kata sandi yang valid pada form login. | Sistem menerima kredensial, membuat sesi autentikasi, dan mengarahkan pengguna ke halaman utama aplikasi. | Pass |
| BB-02 | Login pengguna | Pengguna memasukkan email atau kata sandi yang tidak valid. | Sistem menolak login dan menampilkan informasi bahwa autentikasi gagal tanpa membuat sesi pengguna. | Pass |
| BB-03 | Login pengguna | Layanan autentikasi belum siap atau tidak tersedia saat permintaan login dikirim. | Sistem memberikan respons kegagalan layanan autentikasi dan pengguna tidak dapat masuk sampai layanan kembali tersedia. | Pass |
| BB-04 | CRUD program studi | Pengguna menambahkan data program studi baru dengan data yang lengkap dan valid. | Data program studi tersimpan dan muncul pada daftar program studi. | Pass |
| BB-05 | CRUD program studi | Pengguna mengubah data program studi yang sudah ada. | Perubahan data tersimpan dan ditampilkan kembali pada daftar maupun detail program studi. | Pass |
| BB-06 | CRUD program studi | Pengguna menghapus data program studi yang dipilih. | Data program studi terhapus dari sistem dan tidak lagi muncul pada daftar data. | Pass |
| BB-07 | CRUD dosen | Pengguna menambahkan data dosen baru dengan atribut yang valid. | Data dosen tersimpan dan muncul pada daftar dosen. | Pass |
| BB-08 | CRUD dosen | Pengguna memperbarui identitas atau atribut dosen yang sudah ada. | Sistem menyimpan perubahan dan menampilkan data dosen yang telah diperbarui. | Pass |
| BB-09 | CRUD dosen | Pengguna menghapus data dosen dari sistem. | Data dosen terhapus dan tidak lagi tersedia pada daftar maupun relasi pemilihan dosen. | Pass |
| BB-10 | CRUD mata kuliah | Pengguna menambahkan data mata kuliah baru dengan data kelas, SKS, dan atribut pendukung yang valid. | Data mata kuliah tersimpan dan muncul pada daftar mata kuliah. | Pass |
| BB-11 | CRUD mata kuliah | Pengguna memperbarui data mata kuliah yang sudah tersimpan. | Sistem menyimpan perubahan dan menampilkan data mata kuliah terbaru. | Pass |
| BB-12 | CRUD mata kuliah | Pengguna menghapus data mata kuliah yang dipilih. | Data mata kuliah terhapus dari sistem dan tidak lagi muncul pada daftar. | Pass |
| BB-13 | CRUD ruangan | Pengguna menambahkan data ruangan baru dengan kode, kapasitas, dan tipe ruangan yang valid. | Data ruangan tersimpan dan muncul pada daftar ruangan. | Pass |
| BB-14 | CRUD ruangan | Pengguna memperbarui informasi ruangan yang sudah ada. | Perubahan ruangan tersimpan dan ditampilkan kembali pada daftar ruangan. | Pass |
| BB-15 | CRUD ruangan | Pengguna menghapus ruangan yang dipilih. | Data ruangan terhapus dari sistem dan tidak lagi muncul pada daftar ruangan. | Pass |
| BB-16 | Impor data dosen | Pengguna mengunggah file Excel dosen dengan format yang benar. | Sistem memproses file, menyimpan data dosen yang valid, dan menampilkan ringkasan jumlah data yang diimpor, diperbarui, gagal, atau dilewati. | Pass |
| BB-17 | Impor data dosen | Pengguna mengunggah file yang bukan berformat `.xlsx` atau `.xls` pada menu impor dosen. | Sistem menolak file dan menampilkan pesan bahwa berkas harus berupa file Excel. | Pass |
| BB-18 | Impor data ruangan | Pengguna mengunggah file Excel ruangan dengan format dan isi yang valid. | Sistem memproses dan menyimpan data ruangan, lalu menampilkan statistik hasil impor. | Pass |
| BB-19 | Impor data mata kuliah | Pengguna mengunggah file Excel mata kuliah dengan format dan isi yang valid. | Sistem memproses dan menyimpan data mata kuliah, lalu menampilkan statistik hasil impor. | Pass |
| BB-20 | Unavailability dosen | Pengguna menambahkan rentang ketidaktersediaan dosen pada hari dan slot waktu tertentu. | Data `unavailability` tersimpan dan muncul pada daftar ketidaktersediaan dosen terkait. | Pass |
| BB-21 | Unavailability dosen | Pengguna menambahkan rentang `unavailability` yang sama persis dengan data yang sudah ada. | Sistem menolak penyimpanan duplikat dan menampilkan informasi bahwa data tersebut sudah terdaftar. | Pass |
| BB-22 | Pengelolaan jadwal | Pengguna membuat entri jadwal baru dengan kombinasi mata kuliah, dosen, ruangan, hari, dan slot waktu yang tidak konflik. | Entri jadwal tersimpan dan muncul pada tampilan jadwal. | Pass |
| BB-23 | Pengelolaan jadwal | Pengguna membuat atau memindahkan entri jadwal ke slot yang menimbulkan konflik dosen. | Sistem menolak perubahan dan menampilkan informasi konflik dosen pada jadwal. | Pass |
| BB-24 | Pengelolaan jadwal | Pengguna membuat atau memindahkan entri jadwal ke slot yang menimbulkan konflik ruangan. | Sistem menolak perubahan dan menampilkan informasi konflik ruangan pada jadwal. | Pass |
| BB-25 | Pengelolaan jadwal | Pengguna membuat atau memindahkan entri jadwal ke slot yang menimbulkan konflik program studi/kelas. | Sistem menolak perubahan dan menampilkan informasi konflik program studi atau kelas terkait. | Pass |
| BB-26 | Validasi draft jadwal dengan worker | Pengguna mengirim draft perubahan jadwal untuk divalidasi melalui worker. | Sistem mengembalikan hasil validasi yang memuat status valid/tidak valid, ringkasan pelanggaran, dan informasi hard atau soft constraint yang relevan. | Pass |
| BB-27 | Validasi draft jadwal dengan worker | Draft jadwal mengandung hard constraint violation ketika dilakukan validasi akhir sebelum simpan. | Sistem menolak penyimpanan draft dan menginformasikan bahwa konflik harus diselesaikan terlebih dahulu. | Pass |
| BB-28 | Menjalankan optimasi | Pengguna menjalankan optimasi dengan preset `Fast` pada kondisi data master tersedia. | Sistem membuat job optimasi baru, menyimpan parameter final yang digunakan, dan mengubah status proses menjadi berjalan. | Pass |
| BB-29 | Menjalankan optimasi | Pengguna menjalankan optimasi dengan preset `Medium` pada kondisi data master tersedia. | Sistem membuat job optimasi baru dengan preset yang dipilih dan mulai memproses optimasi. | Pass |
| BB-30 | Menjalankan optimasi | Pengguna menjalankan optimasi dengan preset `Slow` pada kondisi data master tersedia. | Sistem membuat job optimasi baru dengan preset yang dipilih dan mulai memproses optimasi. | Pass |
| BB-31 | Menjalankan optimasi | Pengguna menjalankan optimasi saat data master inti, seperti mata kuliah, dosen, ruangan, atau relasi pengampu, belum lengkap. | Sistem menolak eksekusi optimasi dan memberikan informasi bahwa data master belum memadai untuk proses optimasi. | Pass |
| BB-32 | Pemantauan progres optimasi | Pengguna membuka detail progres untuk job optimasi yang sedang berjalan. | Sistem menampilkan progres optimasi yang sedang berlangsung beserta status job yang sesuai. | Pass |
| BB-33 | Pemantauan progres optimasi | Pengguna membaca daftar job aktif atau status antrean optimasi. | Sistem menampilkan job yang sedang berjalan beserta informasi status antrean secara konsisten. | Pass |
| BB-34 | Pembatalan optimasi | Pengguna membatalkan job optimasi yang sedang berjalan. | Sistem menghentikan job, memperbarui status optimasi menjadi dibatalkan, dan proses tidak dilanjutkan. | Pass |
| BB-35 | Pengulangan optimasi | Pengguna mengulangi job optimasi yang sebelumnya berstatus gagal. | Sistem membuat eksekusi ulang untuk job yang gagal dan memperbarui status proses sesuai siklus retry. | Pass |
| BB-36 | Ekspor hasil optimasi | Pengguna mengekspor hasil optimasi ke format `JSON` atau `CSV`. | Sistem menghasilkan berkas ekspor yang dapat diunduh dan isinya sesuai dengan data hasil optimasi yang dipilih. | Pass |
| BB-37 | Ekspor PDF jadwal | Pengguna mengekspor jadwal hasil optimasi ke format PDF. | Sistem menghasilkan dokumen PDF jadwal yang dapat diunduh sesuai basis tampilan yang dipilih. | Pass |
| BB-38 | Ekspor PDF jadwal | Pengguna mencoba mengekspor PDF dari hasil optimasi yang belum selesai. | Sistem menolak ekspor dan menginformasikan bahwa hasil optimasi belum siap untuk diekspor. | Pass |

Berdasarkan skenario pada tabel tersebut, black box testing pada SIJAKU
menunjukkan bahwa fungsi-fungsi utama sistem telah memenuhi perilaku
fungsional yang diharapkan dari sudut pandang pengguna. Proses autentikasi
berjalan sesuai skenario valid dan invalid, pengelolaan data master dapat
dilakukan melalui operasi tambah, ubah, dan hapus, proses impor data mampu
memilah file yang valid dan tidak valid, serta pengaturan ketidaktersediaan
dosen dapat disimpan maupun ditolak bila terjadi duplikasi.

Pada sisi penjadwalan dan optimasi, sistem juga memperlihatkan perilaku yang
sesuai dengan kebutuhan operasional. Entri jadwal yang menimbulkan konflik
dapat ditolak, draft perubahan jadwal dapat divalidasi menggunakan worker,
proses optimasi dapat dijalankan melalui preset parameter yang tersedia,
progres optimasi dapat dipantau, job optimasi dapat dibatalkan atau diulang
sesuai statusnya, dan hasil optimasi dapat diekspor ke format data maupun PDF.
Dengan demikian, secara fungsional SIJAKU telah menunjukkan konsistensi
perilaku antarmuka dan layanan terhadap skenario penggunaan utama yang
direpresentasikan dalam pengujian black box.
