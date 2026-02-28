# BAB 3
# METODOLOGI PENELITIAN

Penelitian ini mengadopsi pendekatan Prototyping sebagai kerangka kerja pengembangan perangkat lunak. Metode ini memfasilitasi komunikasi yang lebih efektif antara peneliti dan pengguna melalui visualisasi sistem sementara sebelum masuk ke tahap pengkodean penuh. Alur penelitian dimulai dari identifikasi masalah yang mendalam hingga pengujian sistem akhir, agar memastikan setiap fitur yang dikembangkan relevan dengan kebutuhan di lapangan. Gambaran menyeluruh mengenai prosedur dan langkah-langkah penelitian ini disajikan dalam Diagram Alur Penelitian pada Gambar 3.1 di bawah ini.

```puml
@startuml
skinparam monochrome true
skinparam backgroundcolor transparent

start
:Mulai;
:Identifikasi Masalah;
:Analisis Kebutuhan;
repeat
  :Pembuatan Prototype;
  note right: Perbaiki jika\ndiperlukan
repeat while (Apakah Prototype\nsesuai dengan\nkebutuhan?) is (Tidak\nPerlu Perbaikan) not (Ya\nSesuai)
:Pembuatan Sistem;
:Pengujian Sistem;
:Selesai;
stop
@enduml
```
Gambar 3.1 Diagram Alur Penelitian

## 3.1 Identifikasi Masalah

Tahap identifikasi masalah dilakukan untuk memahami kondisi yang ada di lapangan dan menemukan permasalahan yang memerlukan solusi. Langkah awal yang diambil oleh penulis adalah melakukan observasi terhadap objek penelitian. Observasi ini melibatkan identifikasi masalah, yang bertujuan untuk memudahkan penulis dalam mencari solusi terhadap permasalahan yang ada.
Observasi dilakukan dengan cara mengakses dan menganalisis sistem informasi yang telah ada di Universitas Internasional Semen Indonesia melalui website Gapura UISI, seperti Sistem Informasi Akademik (Siakad) dan sistem peminjaman ruangan. Kegiatan ini bertujuan untuk memperoleh gambaran nyata mengenai sistem penjadwalan yang sedang berjalan, pola penggunaan ruangan yang dilaksanakan, serta dataset yang tersedia berdasarkan informasi yang ada di platform tersebut. Melalui pengamatan terhadap sistem-sistem tersebut, penulis dapat mengidentifikasi pola penjadwalan yang ada, kebutuhan yang belum terpenuhi, serta potensi perbaikan yang dapat dilakukan.
Selain observasi melalui website, penulis juga melaksanakan wawancara mendalam dengan Ibu Ayu Ningsih selaku administrator akademik kampus. Wawancara ini dilakukan untuk menggali informasi lebih detail terkait permasalahan operasional, kebutuhan fungsional sistem, serta ekspektasi pengguna terhadap solusi yang akan dikembangkan. Hasil wawancara menunjukkan bahwa pihak kampus memerlukan sistem informasi penjadwalan yang lebih efisien dalam mengoptimalkan alokasi ruangan dan meminimalkan konflik jadwal.
Oleh sebab itu, diperlukan sebuah sistem informasi penjadwalan berbasis web dengan menerapkan algoritma Simulated Annealing untuk mengoptimalkan proses penjadwalan tersebut. Permasalahan yang ditemukan kemudian dirumuskan secara sistematis untuk menjadi dasar dalam perancangan sistem yang sesuai dengan kebutuhan pengguna.