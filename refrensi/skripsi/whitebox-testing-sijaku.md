# Draft whitebox testing SIJAKU

Dokumen ini berisi bahan draft untuk bagian whitebox testing pada skripsi
SIJAKU. Isi dokumen dapat ditempatkan pada bagian pengujian sistem, setelah
penjelasan blackbox testing atau sebelum User Acceptance Test.

## Narasi pengantar

Pengujian whitebox pada SIJAKU dilakukan untuk memeriksa logika internal sistem
penjadwalan, terutama pada proses evaluasi hard constraint dan soft constraint.
Berbeda dengan blackbox testing yang berfokus pada masukan dan keluaran fitur
dari sudut pandang pengguna, whitebox testing memeriksa jalur logika internal
program, keputusan percabangan, perhitungan skor constraint, dan pendeteksian
pelanggaran jadwal.

Pada implementasi SIJAKU, constraint aktif dibangun melalui fungsi
`buildHardConstraints()` dan `buildSoftConstraints()` pada modul
`apps/worker/src/queue/solver-factory.ts`. Fungsi tersebut menunjukkan bahwa
solver menggunakan 11 hard constraint dan 3 soft constraint aktif. Seluruh
constraint aktif dicatat sebagai cakupan sistem, sedangkan analisis whitebox
secara mendalam dilakukan pada 4 fungsi representatif yang mewakili kategori
konflik sumber daya, kapasitas ruangan, aturan waktu institusional, dan kualitas
jadwal.

## Cakupan constraint aktif

Tabel berikut menunjukkan constraint aktif yang digunakan oleh solver SIJAKU.
Daftar ini menjadi dasar untuk menentukan objek pengujian whitebox.

| Kode | Nama constraint | Jenis | Fungsi operasional |
| --- | --- | --- | --- |
| HC1 | No Lecturer Conflict | Hard | Mencegah dosen mengajar dua kelas yang waktunya bertabrakan. |
| HC2 | No Room Conflict | Hard | Mencegah satu ruangan dipakai oleh lebih dari satu kelas pada waktu yang sama. |
| HC3 | Room Capacity | Hard | Memastikan kapasitas ruangan cukup untuk jumlah peserta kelas. |
| HC4 | No Prodi Conflict | Hard | Mencegah konflik jadwal untuk prodi atau kelas yang sama. |
| HC5 | Class Type Time | Hard | Memastikan kelas pagi dan sore ditempatkan pada jendela waktu yang sesuai. |
| HC6 | Magister Management Schedule Window | Hard | Memastikan kelas Magister Manajemen berada pada jendela waktu yang diizinkan. |
| HC7 | Magister Management Sequential Classes | Hard | Memastikan kelas Magister Manajemen tersusun secara berurutan sesuai aturan. |
| HC8 | Saturday Restriction | Hard | Menghindari penempatan kelas pada hari Sabtu sesuai kebijakan sistem. |
| HC9 | Friday Time Restriction | Hard | Mencegah kelas dimulai pada jam Jumat yang dilarang. |
| HC10 | No Friday Pray Conflict | Hard | Mencegah kelas bertabrakan dengan rentang waktu salat Jumat. |
| HC11 | Prayer Time Start | Hard | Mengatur waktu mulai kelas agar tidak bertentangan dengan waktu ibadah. |
| SC1 | Lecturer Unavailability | Soft | Mengurangi penempatan kelas pada slot ketika dosen tidak tersedia. |
| SC2 | Daily Campus Consistency | Soft | Mengurangi perpindahan lokasi kampus dosen dalam satu hari. |
| SC3 | Max Daily Periods | Soft | Mengurangi beban mengajar harian dosen yang melebihi batas preferensi. |

Pengujian whitebox mendalam dilakukan pada 4 fungsi berikut.

| ID | Fungsi yang diuji | Jenis | Alasan pemilihan |
| --- | --- | --- | --- |
| WB-01 | `NoLecturerConflict.evaluate()` | Hard | Mewakili konflik sumber daya dosen. |
| WB-02 | `RoomCapacity.evaluate()` | Hard | Mewakili validasi kapasitas dan kelayakan ruangan. |
| WB-03 | `NoFridayPrayConflict.evaluate()` | Hard | Mewakili aturan waktu institusional. |
| WB-04 | `MaxDailyPeriods.evaluate()` | Soft | Mewakili preferensi kualitas jadwal. |

## Metode whitebox testing

Metode whitebox testing pada penelitian ini menggunakan tahapan berikut.

1. Menentukan fungsi yang diuji berdasarkan constraint aktif pada solver.
2. Mengidentifikasi alur logika internal fungsi.
3. Membentuk Control Flow Graph (CFG) untuk menggambarkan alur kontrol fungsi.
4. Menghitung cyclomatic complexity menggunakan rumus `V(G) = P + 1`, dengan
   `P` sebagai jumlah predicate node pada CFG. Rumus ini setara dengan
   `V(G) = E - N + 2`, dengan `E` sebagai jumlah edge dan `N` sebagai jumlah
   node pada CFG.
5. Menentukan independent path berdasarkan CFG.
6. Menyusun test case untuk mengeksekusi jalur logika tersebut.
7. Membandingkan keluaran aktual fungsi dengan keluaran yang diharapkan.

Pada diagram berikut, setiap node bernomor `N` merepresentasikan blok instruksi
atau predicate node pada fungsi yang diuji. Edge menunjukkan perpindahan alur
eksekusi antar node. MermaidJS digunakan sebagai alat bantu visualisasi graph;
keyword `flowchart TD` pada Mermaid hanya menunjukkan arah rendering diagram,
bukan bahwa diagram tersebut dianalisis sebagai flowchart proses umum.
Pada bagian hasil pengujian, perhitungan cyclomatic complexity ditampilkan
menggunakan rumus `V(G) = P + 1`. Pembuktian ekuivalensi dengan rumus
`V(G) = E - N + 2` ditunjukkan pada WB-01 sebagai contoh, sedangkan fungsi lain
menggunakan pendekatan predicate node karena menghasilkan nilai kompleksitas yang
sama untuk CFG yang dianalisis.

## WB-01: No Lecturer Conflict

Pengujian WB-01 dilakukan pada fungsi `NoLecturerConflict.evaluate()`. Fungsi
ini mengevaluasi apakah seorang dosen memiliki dua atau lebih kelas yang
waktunya bertabrakan. Jadwal terlebih dahulu dikelompokkan berdasarkan hari,
diurutkan berdasarkan waktu mulai, lalu diindeks berdasarkan kode dosen. Apabila
ditemukan dua kelas dengan dosen yang sama dan rentang waktu yang overlap, maka
`violationCount` bertambah. Jika tidak ada pelanggaran, fungsi mengembalikan
skor `1`. Jika terdapat pelanggaran, fungsi mengembalikan skor
`1 / (1 + violationCount)`.

### Control Flow Graph (CFG)

```mermaid
%%{init: {"themeCSS": ".nodeLabel, .edgeLabel { font-weight: bold; }"}}%%
flowchart TD
  N1([N1 Start]) --> N2[N2 Inisialisasi violationCount = 0]
  N2 --> N3[N3 Group schedule by day]
  N3 --> N4{N4 Ada group hari berikutnya?}
  N4 -->|Tidak| N11{N11 violationCount == 0?}
  N4 -->|Ya| N5{N5 entries.length < 2?}
  N5 -->|Ya| N4
  N5 -->|Tidak| N6[N6 Sort entries by startTime]
  N6 --> N7[N7 Build lecturer index]
  N7 --> N8{N8 Ada lecturer dengan lebih dari 1 entry?}
  N8 -->|Tidak| N4
  N8 -->|Ya| N9{N9 Waktu overlap?}
  N9 -->|Tidak| N8
  N9 -->|Ya| N10[N10 violationCount++]
  N10 --> N8
  N11 -->|Ya| N12[N12 Return 1]
  N11 -->|Tidak| N13["N13 Return 1 / (1 + violationCount)"]
  N12 --> N14([N14 End])
  N13 --> N14
```

### Cyclomatic complexity

CFG WB-01 memiliki 5 predicate node utama, yaitu:

- pengecekan kelompok hari berikutnya;
- pengecekan jumlah entry dalam satu hari;
- pengecekan dosen dengan lebih dari satu entry;
- pengecekan overlap waktu;
- pengecekan `violationCount == 0`.

Dengan rumus `V(G) = P + 1`, maka:

```text
V(G) = 5 + 1 = 6
```

Jika dihitung menggunakan rumus `V(G) = E - N + 2`, node return `N12` dan
`N13` diarahkan ke node akhir `N14` agar CFG memiliki satu titik akhir. Dengan
demikian, jumlah edge adalah 18 dan jumlah node adalah 14, sehingga
`V(G) = 18 - 14 + 2 = 6`.

Berdasarkan nilai tersebut, dibutuhkan minimal 6 independent path untuk
menguji jalur utama fungsi secara representatif.

### Independent path

| Path | Jalur logika | Kondisi utama |
| --- | --- | --- |
| P1 | N1-N2-N3-N4-N11-N12-N14 | Jadwal kosong atau tidak ada kelompok hari yang perlu diproses. |
| P2 | N1-N2-N3-N4-N5-N4-N11-N12-N14 | Kelompok hari memiliki kurang dari 2 kelas. |
| P3 | N1-N2-N3-N4-N5-N6-N7-N8-N4-N11-N12-N14 | Tidak ada dosen dengan lebih dari satu kelas pada hari yang sama. |
| P4 | N1-N2-N3-N4-N5-N6-N7-N8-N9-N8-N4-N11-N12-N14 | Dosen sama, tetapi kelas tidak overlap. |
| P5 | N1-N2-N3-N4-N5-N6-N7-N8-N9-N10-N8-N4-N11-N13-N14 | Dosen sama dan waktu overlap sehingga terjadi pelanggaran. |
| P6 | N1-N2-N3-N4-N5-N6-N7-N8-N9-N10-N8-N9-N10-N8-N4-N11-N13-N14 | Terdapat lebih dari satu konflik dosen. |

### Test case

| ID | Path | Input uji | Output yang diharapkan | Output aktual | Hasil |
| --- | --- | --- | --- | --- | --- |
| WB-01-01 | P1 | `schedule` kosong. | Skor `1`. | Skor `1`. | Pass |
| WB-01-02 | P2 | Satu hari hanya memiliki satu kelas terjadwal. | Skor `1`. | Skor `1`. | Pass |
| WB-01-03 | P3 | Dua kelas pada hari dan jam sama, tetapi dosen berbeda. | Skor `1`. | Skor `1`. | Pass |
| WB-01-04 | P4 | Dua kelas dosen sama pada hari sama, tetapi waktunya berurutan dan tidak overlap. | Skor `1`. | Skor `1`. | Pass |
| WB-01-05 | P5 | Dua kelas dosen sama pada hari dan jam overlap. | Skor `0.5`. | Skor `0.5`. | Pass |
| WB-01-06 | P6 | Tiga kelas dosen sama pada waktu yang sama. | Skor `0.25`. | Skor `0.25`. | Pass |
| WB-01-07 | P5 | Satu kelas memiliki dua dosen dan salah satu dosen bentrok dengan kelas lain. | Skor `0.5`. | Skor `0.5`. | Pass |

### Narasi hasil

Berdasarkan hasil pengujian, fungsi `NoLecturerConflict.evaluate()` mampu
membedakan jadwal tanpa konflik dan jadwal dengan konflik dosen. Pada skenario
satu konflik, fungsi menghasilkan skor `0.5`, sesuai rumus
`1 / (1 + violationCount)`. Pada skenario tiga kelas yang saling bertabrakan,
fungsi menghasilkan skor `0.25` karena terdapat tiga pasangan konflik. Pengujian
tambahan pada kelas dengan lebih dari satu dosen juga menghasilkan skor `0.5`
ketika satu dosen mengalami satu konflik. Hasil ini menunjukkan bahwa jalur
logika pendeteksian konflik dosen dan perhitungan penalti berjalan sesuai
rancangan.

## WB-02: Room Capacity

Pengujian WB-02 dilakukan pada fungsi `RoomCapacity.evaluate()`. Fungsi ini
memastikan bahwa setiap kelas ditempatkan pada ruangan yang tersedia dan memiliki
kapasitas mencukupi. Fungsi membuat `roomMap` berdasarkan daftar ruangan, lalu
memeriksa setiap jadwal. Jika ruangan tidak ditemukan atau kapasitas ruangan
lebih kecil dari jumlah peserta, maka `violationCount` bertambah.

### Control Flow Graph (CFG)

```mermaid
%%{init: {"themeCSS": ".nodeLabel, .edgeLabel { font-weight: bold; }"}}%%
flowchart TD
  N1([N1 Start]) --> N2[N2 Ambil schedule dan rooms]
  N2 --> N3[N3 Buat roomMap dan set violationCount = 0]
  N3 --> N4{N4 Ada entry jadwal berikutnya?}
  N4 -->|Tidak| N8{N8 violationCount == 0?}
  N4 -->|Ya| N5{N5 Room ditemukan?}
  N5 -->|Tidak| N6[N6 violationCount++]
  N6 --> N4
  N5 -->|Ya| N7{N7 Capacity < participants?}
  N7 -->|Ya| N9[N9 violationCount++]
  N9 --> N4
  N7 -->|Tidak| N4
  N8 -->|Ya| N10[N10 Return 1]
  N8 -->|Tidak| N11["N11 Return 1 / (1 + violationCount)"]
```

### Cyclomatic complexity

CFG WB-02 memiliki 4 predicate node utama, yaitu:

- pengecekan entry jadwal berikutnya;
- pengecekan keberadaan ruangan;
- pengecekan kapasitas ruangan;
- pengecekan `violationCount == 0`.

Dengan rumus `V(G) = P + 1`, maka:

```text
V(G) = 4 + 1 = 5
```

Berdasarkan nilai tersebut, dibutuhkan minimal 5 independent path untuk
menguji jalur utama fungsi secara representatif.

### Independent path

| Path | Jalur logika | Kondisi utama |
| --- | --- | --- |
| P1 | N1-N2-N3-N4-N8-N10 | Jadwal kosong. |
| P2 | N1-N2-N3-N4-N5-N7-N4-N8-N10 | Ruangan ditemukan dan kapasitas cukup. |
| P3 | N1-N2-N3-N4-N5-N6-N4-N8-N11 | Ruangan tidak ditemukan. |
| P4 | N1-N2-N3-N4-N5-N7-N9-N4-N8-N11 | Ruangan ditemukan, tetapi kapasitas kurang. |
| P5 | N1-N2-N3-N4-N5-N6-N4-N5-N7-N9-N4-N8-N11 | Terdapat lebih dari satu jenis pelanggaran ruangan. |

### Test case

| ID | Path | Input uji | Output yang diharapkan | Output aktual | Hasil |
| --- | --- | --- | --- | --- | --- |
| WB-02-01 | P1 | `schedule` kosong. | Skor `1`. | Skor `1`. | Pass |
| WB-02-02 | P2 | Kelas berisi 30 peserta ditempatkan di ruangan kapasitas 40. | Skor `1`. | Skor `1`. | Pass |
| WB-02-03 | P3 | Jadwal memakai kode ruangan yang tidak ada pada data `rooms`. | Skor `0.5`. | Skor `0.5`. | Pass |
| WB-02-04 | P4 | Kelas berisi 50 peserta ditempatkan di ruangan kapasitas 30. | Skor `0.5`. | Skor `0.5`. | Pass |
| WB-02-05 | P5 | Satu jadwal memakai ruangan tidak ditemukan dan satu jadwal memakai ruangan terlalu kecil. | Skor `1 / (1 + 2) = 0.3333`. | Skor `0.3333`. | Pass |

### Narasi hasil

Berdasarkan hasil pengujian, fungsi `RoomCapacity.evaluate()` mampu mendeteksi
dua kondisi pelanggaran, yaitu ruangan tidak ditemukan dan kapasitas ruangan
tidak mencukupi. Ketika tidak terdapat pelanggaran, fungsi menghasilkan skor
`1`. Ketika terdapat satu pelanggaran, fungsi menghasilkan skor `0.5`, dan
ketika terdapat dua pelanggaran, skor turun menjadi `0.3333`. Hal ini
menunjukkan bahwa validasi kapasitas ruangan dan perhitungan penalti berjalan
sesuai rancangan.

## WB-03: No Friday Pray Conflict

Pengujian WB-03 dilakukan pada fungsi `NoFridayPrayConflict.evaluate()`.
Constraint ini mencegah kelas pada hari Jumat bertabrakan dengan rentang waktu
salat Jumat, yaitu pukul 11:40 sampai 13:10. Pemeriksaan dilakukan dengan
mengubah waktu mulai dan selesai kelas ke satuan menit, lalu mengevaluasi apakah
rentang kelas overlap dengan rentang salat Jumat.

### Control Flow Graph (CFG)

```mermaid
%%{init: {"themeCSS": ".nodeLabel, .edgeLabel { font-weight: bold; }"}}%%
flowchart TD
  N1([N1 Start]) --> N2[N2 Inisialisasi violationCount = 0]
  N2 --> N3{N3 Ada entry jadwal berikutnya?}
  N3 -->|Tidak| N8{N8 violationCount == 0?}
  N3 -->|Ya| N4{N4 Hari entry adalah Friday?}
  N4 -->|Tidak| N3
  N4 -->|Ya| N5[N5 Konversi startTime dan endTime ke menit]
  N5 --> N6{N6 classStart < 13:10 dan classEnd >= 11:40?}
  N6 -->|Tidak| N3
  N6 -->|Ya| N7[N7 violationCount++]
  N7 --> N3
  N8 -->|Ya| N9[N9 Return 1]
  N8 -->|Tidak| N10["N10 Return 1 / (1 + violationCount)"]
```

### Cyclomatic complexity

CFG WB-03 memiliki 4 predicate node utama, yaitu:

- pengecekan entry jadwal berikutnya;
- pengecekan apakah hari adalah Jumat;
- pengecekan overlap dengan rentang salat Jumat;
- pengecekan `violationCount == 0`.

Dengan rumus `V(G) = P + 1`, maka:

```text
V(G) = 4 + 1 = 5
```

Berdasarkan nilai tersebut, dibutuhkan minimal 5 independent path untuk
menguji jalur utama fungsi secara representatif.

### Independent path

| Path | Jalur logika | Kondisi utama |
| --- | --- | --- |
| P1 | N1-N2-N3-N8-N9 | Jadwal kosong. |
| P2 | N1-N2-N3-N4-N3-N8-N9 | Jadwal bukan hari Jumat. |
| P3 | N1-N2-N3-N4-N5-N6-N3-N8-N9 | Jadwal hari Jumat, tetapi tidak overlap dengan waktu salat Jumat. |
| P4 | N1-N2-N3-N4-N5-N6-N7-N3-N8-N10 | Jadwal hari Jumat dan overlap dengan waktu salat Jumat. |
| P5 | N1-N2-N3-N4-N5-N6-N7-N3-N4-N5-N6-N7-N3-N8-N10 | Lebih dari satu kelas overlap dengan waktu salat Jumat. |

### Test case

| ID | Path | Input uji | Output yang diharapkan | Output aktual | Hasil |
| --- | --- | --- | --- | --- | --- |
| WB-03-01 | P1 | `schedule` kosong. | Skor `1`. | Skor `1`. | Pass |
| WB-03-02 | P2 | Kelas hari Monday pukul 11:40-13:10. | Skor `1`. | Skor `1`. | Pass |
| WB-03-03 | P3 | Kelas Friday pukul 08:00-09:30. | Skor `1`. | Skor `1`. | Pass |
| WB-03-04 | P4 | Kelas Friday pukul 10:00-12:00. | Skor `0.5`. | Skor `0.5`. | Pass |
| WB-03-05 | P4 | Kelas Friday berakhir tepat pukul 11:40. | Skor `0.5`, karena batas akhir tepat 11:40 dihitung konflik. | Skor `0.5`. | Pass |
| WB-03-06 | P5 | Dua kelas Friday overlap dengan rentang 11:40-13:10. | Skor `1 / (1 + 2) = 0.3333`. | Skor `0.3333`. | Pass |

### Narasi hasil

Berdasarkan hasil pengujian, fungsi `NoFridayPrayConflict.evaluate()` mampu
membedakan jadwal Jumat yang aman dan jadwal Jumat yang bertabrakan dengan waktu
salat Jumat. Fungsi juga menangani kondisi batas ketika kelas berakhir tepat
pukul 11:40. Sesuai implementasi, kondisi tersebut tetap dihitung sebagai
pelanggaran karena akhir kelas sama dengan awal rentang salat Jumat. Dengan
demikian, constraint ini berjalan sesuai kebijakan waktu institusional yang
ditetapkan pada sistem.

## WB-04: Max Daily Periods

Pengujian WB-04 dilakukan pada fungsi `MaxDailyPeriods.evaluate()`. Constraint
ini merupakan soft constraint yang mengevaluasi beban mengajar harian dosen.
Fungsi mengelompokkan jadwal berdasarkan pasangan dosen dan hari, kemudian
menghitung total SKS pada setiap kelompok. Jika total SKS pada satu hari melebihi
batas global 6 periode, kelompok tersebut mendapat skor `0`. Jika tidak
melebihi batas, kelompok tersebut mendapat skor `1`. Skor akhir dihitung sebagai
rata-rata seluruh kelompok dosen-hari.

### Control Flow Graph (CFG)

```mermaid
%%{init: {"themeCSS": ".nodeLabel, .edgeLabel { font-weight: bold; }"}}%%
flowchart TD
  N1([N1 Start]) --> N2[N2 Bangun lecturerDayPeriods dari schedule]
  N2 --> N3[N3 Set totalScore = 0 dan totalGroups = 0]
  N3 --> N4{N4 Ada lecturer-day group berikutnya?}
  N4 -->|Tidak| N8{N8 totalGroups == 0?}
  N4 -->|Ya| N5[N5 totalGroups++]
  N5 --> N6{N6 periods > 6?}
  N6 -->|Ya| N7[N7 Tambahkan 0 ke totalScore]
  N6 -->|Tidak| N9[N9 Tambahkan 1 ke totalScore]
  N7 --> N4
  N9 --> N4
  N8 -->|Ya| N10[N10 Return 1]
  N8 -->|Tidak| N11[N11 Return totalScore / totalGroups]
```

### Cyclomatic complexity

CFG WB-04 memiliki 3 predicate node utama, yaitu:

- pengecekan kelompok dosen-hari berikutnya;
- pengecekan apakah total periode lebih dari 6;
- pengecekan `totalGroups == 0`.

Dengan rumus `V(G) = P + 1`, maka:

```text
V(G) = 3 + 1 = 4
```

Berdasarkan nilai tersebut, dibutuhkan minimal 4 independent path untuk
menguji jalur utama fungsi secara representatif.

### Independent path

| Path | Jalur logika | Kondisi utama |
| --- | --- | --- |
| P1 | N1-N2-N3-N4-N8-N10 | Tidak ada kelompok dosen-hari karena jadwal kosong. |
| P2 | N1-N2-N3-N4-N5-N6-N9-N4-N8-N11 | Beban mengajar dosen pada hari tertentu tidak melebihi 6 periode. |
| P3 | N1-N2-N3-N4-N5-N6-N7-N4-N8-N11 | Beban mengajar dosen pada hari tertentu melebihi 6 periode. |
| P4 | N1-N2-N3-N4-N5-N6-N7-N4-N5-N6-N9-N4-N8-N11 | Terdapat beberapa kelompok dosen-hari dengan kombinasi valid dan tidak valid. |

### Test case

| ID | Path | Input uji | Output yang diharapkan | Output aktual | Hasil |
| --- | --- | --- | --- | --- | --- |
| WB-04-01 | P1 | `schedule` kosong. | Skor `1`. | Skor `1`. | Pass |
| WB-04-02 | P2 | Dosen D001 mengajar 3 SKS pada Monday. | Skor `1`. | Skor `1`. | Pass |
| WB-04-03 | P2 | Dosen D001 mengajar tepat 6 SKS pada Monday. | Skor `1`. | Skor `1`. | Pass |
| WB-04-04 | P3 | Dosen D001 mengajar 10 SKS pada Monday. | Skor `0`. | Skor `0`. | Pass |
| WB-04-05 | P4 | D001 melebihi 6 SKS pada Monday, D002 hanya 3 SKS pada Tuesday. | Skor `0.5`. | Skor `0.5`. | Pass |
| WB-04-06 | P2 | Satu kelas memiliki dua dosen dan total SKS tiap dosen masih <= 6. | Skor `1`. | Skor `1`. | Pass |

### Narasi hasil

Berdasarkan hasil pengujian, fungsi `MaxDailyPeriods.evaluate()` mampu
menghitung skor soft constraint berdasarkan rata-rata kelompok dosen-hari. Ketika
semua kelompok berada dalam batas maksimal 6 periode, fungsi menghasilkan skor
`1`. Ketika seluruh kelompok melanggar, fungsi menghasilkan skor `0`. Pada
skenario kombinasi satu kelompok melanggar dan satu kelompok valid, fungsi
menghasilkan skor `0.5`. Hasil ini menunjukkan bahwa soft constraint beban
mengajar harian telah berjalan sesuai fungsi evaluasi yang dirancang.

## Ringkasan hasil whitebox testing

Tabel berikut merangkum hasil pengujian whitebox pada 4 fungsi representatif
SIJAKU.

| ID | Fungsi | Jenis | Cyclomatic complexity | Jumlah test case | Hasil |
| --- | --- | --- | --- | --- | --- |
| WB-01 | `NoLecturerConflict.evaluate()` | Hard | 6 | 7 | Pass |
| WB-02 | `RoomCapacity.evaluate()` | Hard | 5 | 5 | Pass |
| WB-03 | `NoFridayPrayConflict.evaluate()` | Hard | 5 | 6 | Pass |
| WB-04 | `MaxDailyPeriods.evaluate()` | Soft | 4 | 6 | Pass |

Hasil pengujian menunjukkan bahwa jalur logika utama pada constraint yang diuji
telah berjalan sesuai rancangan. Hard constraint mampu membedakan jadwal valid
dan tidak valid berdasarkan pelanggaran konflik dosen, kapasitas ruangan, dan
aturan waktu salat Jumat. Soft constraint mampu memberikan skor kualitas jadwal
berdasarkan beban mengajar harian dosen. Dengan demikian, whitebox testing
mendukung validasi bahwa proses evaluasi constraint internal SIJAKU bekerja
sesuai dengan fungsi biaya yang digunakan pada proses optimasi.

## Catatan penempatan pada skripsi

Bagian ini dapat ditempatkan pada Bab 4 sebagai subbagian baru setelah hasil
blackbox testing. Jika Bab 3 membutuhkan penjelasan metode, ringkasan metode
whitebox dapat dipindahkan ke Bab 3, sedangkan CFG, independent path, test
case, dan hasil pass/fail ditempatkan pada Bab 4.

Untuk dokumen final, diagram MermaidJS pada draft ini sebaiknya diekspor menjadi
gambar SVG atau PNG sebelum dimasukkan ke Microsoft Word. Kode MermaidJS tetap
dapat disimpan sebagai lampiran atau catatan teknis, tetapi bagian utama skripsi
lebih rapi jika menampilkan diagram dalam bentuk gambar.
