# Backup dan restore database SIJAKU di VPS Coolify

Tutorial ini menjelaskan cara membuat backup MySQL dan memulihkan file
`backup.sql` langsung dari VPS. Perintah menemukan container melalui label
Docker Compose milik Coolify, sehingga tidak bergantung pada container ID atau
nama container yang berubah setelah deployment.

Prosedur restore mengganti schema dan data database tujuan. SIJAKU tidak dapat
digunakan selama API, worker, dan web dihentikan.

<!-- prettier-ignore -->
> [!CAUTION]
> Restore `backup.sql` dapat menjalankan `DROP TABLE` dan menghapus seluruh data
> yang sekarang berada di database tujuan. Selalu buat dan verifikasi safety
> backup sebelum menjalankan restore.

## Prasyarat

Siapkan akses dan kapasitas penyimpanan sebelum memulai prosedur.

- Anda dapat masuk ke VPS melalui alias SSH `vpsku` atau alamat SSH setara.
- Docker dan deployment SIJAKU di Coolify sedang tersedia.
- VPS memiliki ruang kosong untuk file impor dan minimal satu safety backup.
- File `backup.sql` berasal dari sumber tepercaya dan kompatibel dengan MySQL
  8.4.
- Anda mengetahui akun yang harus tersedia setelah restore, misalnya
  `admin@uisi.ac.id`.

## Unggah file backup ke VPS

Simpan file impor di direktori privat di luar volume dan direktori deployment
Coolify. Contoh berikut mengunggah `scripts/backup.sql` dari repository lokal.

1. Buat direktori backup di VPS dari komputer lokal:

   ```bash
   ssh vpsku 'install -d -m 700 /root/backups/sijaku/incoming'
   ```

2. Unggah file dengan `scp`:

   ```bash
   scp scripts/backup.sql \
     vpsku:/root/backups/sijaku/incoming/backup.sql
   ```

3. Bandingkan checksum file lokal dan file di VPS:

   ```bash
   sha256sum scripts/backup.sql
   ssh vpsku \
     'sha256sum /root/backups/sijaku/incoming/backup.sql'
   ```

   Kedua nilai SHA-256 harus sama sebelum restore dilanjutkan.

<details>
<summary>Alternatif upload dengan SFTP</summary>

Jalankan sesi SFTP dari komputer lokal, lalu unggah file ke direktori yang
sudah dibuat.

```text
sftp vpsku
sftp> put scripts/backup.sql /root/backups/sijaku/incoming/backup.sql
sftp> ls -lh /root/backups/sijaku/incoming/backup.sql
sftp> exit
```

</details>

## Masuk ke VPS dan tentukan deployment

Jalankan seluruh perintah pada bagian ini dan bagian berikutnya di shell VPS.
Label `com.docker.compose.project` mengidentifikasi deployment Coolify, dan
label `com.docker.compose.service` mengidentifikasi service di dalamnya.

1. Masuk ke VPS:

   ```bash
   ssh vpsku
   ```

2. Tampilkan semua project Compose yang memiliki service MySQL:

   ```bash
   PROJECT_FORMAT='project={{.Label "com.docker.compose.project"}}'
   PROJECT_FORMAT="${PROJECT_FORMAT} | container={{.Names}} | {{.Status}}"

   docker ps -a \
     --filter 'label=com.docker.compose.service=mysql' \
     --format "$PROJECT_FORMAT"
   ```

3. Salin nilai `project` untuk deployment SIJAKU yang aktif. Project produksi
   yang digunakan saat tutorial ini ditulis adalah
   `k2l5shaqfmtjyzpjb6r6fpbm`:

   ```bash
   SIJAKU_PROJECT_ID='k2l5shaqfmtjyzpjb6r6fpbm'
   ```

4. Temukan tepat satu container untuk setiap service. Service aplikasi dan
   MySQL harus sedang berjalan, sedangkan container migration boleh sudah
   berhenti:

   ```bash
   running_container() {
     docker ps \
       --filter "label=com.docker.compose.project=${SIJAKU_PROJECT_ID}" \
       --filter "label=com.docker.compose.service=$1" \
       --format '{{.Names}}'
   }

   stopped_or_running_container() {
     docker ps -a \
       --filter "label=com.docker.compose.project=${SIJAKU_PROJECT_ID}" \
       --filter "label=com.docker.compose.service=$1" \
       --format '{{.Names}}'
   }

   require_one_container() {
     service_name="$1"
     container_list="$2"
     container_count="$(printf '%s\n' "$container_list" \
       | sed '/^$/d' | wc -l)"

     if [ "$container_count" -ne 1 ]; then
       echo "Ditemukan $container_count container untuk $service_name" >&2
       printf '%s\n' "$container_list" >&2
       return 1
     fi

     printf '%s\n' "$container_list"
   }

   SIJAKU_MYSQL_CONTAINER="$(require_one_container mysql \
     "$(running_container mysql)")"
   SIJAKU_MIGRATE_CONTAINER="$(require_one_container migrate \
     "$(stopped_or_running_container migrate)")"
   SIJAKU_API_CONTAINER="$(require_one_container api \
     "$(running_container api)")"
   SIJAKU_WORKER_CONTAINER="$(require_one_container worker \
     "$(running_container worker)")"
   SIJAKU_WEB_CONTAINER="$(require_one_container web \
     "$(running_container web)")"
   ```

5. Hentikan prosedur jika salah satu nama container kosong:

   ```bash
   for variable_name in \
     SIJAKU_MYSQL_CONTAINER \
     SIJAKU_MIGRATE_CONTAINER \
     SIJAKU_API_CONTAINER \
     SIJAKU_WORKER_CONTAINER \
     SIJAKU_WEB_CONTAINER
   do
     container_value="${!variable_name}"
     if [ -z "$container_value" ]; then
       echo "Container tidak ditemukan: $variable_name" >&2
       return 1 2>/dev/null || exit 1
     fi
   done
   ```

6. Periksa hasil deteksi dan status setiap container:

   ```bash
   SERVICE_FORMAT='{{.Label "com.docker.compose.service"}}'
   SERVICE_FORMAT="${SERVICE_FORMAT} | {{.Names}} | {{.Status}}"

   printf '%s\n' \
     "mysql=$SIJAKU_MYSQL_CONTAINER" \
     "migrate=$SIJAKU_MIGRATE_CONTAINER" \
     "api=$SIJAKU_API_CONTAINER" \
     "worker=$SIJAKU_WORKER_CONTAINER" \
     "web=$SIJAKU_WEB_CONTAINER"

   docker ps -a \
     --filter "label=com.docker.compose.project=${SIJAKU_PROJECT_ID}" \
     --format "$SERVICE_FORMAT"
   ```

<!-- prettier-ignore -->
> [!IMPORTANT]
> Container `migrate` normalnya berstatus `Exited (0)` karena merupakan service
> one-shot. MySQL harus berstatus berjalan dan sehat sebelum prosedur
> dilanjutkan.

## Verifikasi file impor di VPS

Pastikan file tersedia, tidak kosong, dan hanya dapat dibaca oleh root sebelum
mengakses database.

1. Tentukan lokasi file dan batasi permission-nya:

   ```bash
   SIJAKU_IMPORT_FILE='/root/backups/sijaku/incoming/backup.sql'
   chmod 600 "$SIJAKU_IMPORT_FILE"
   test -s "$SIJAKU_IMPORT_FILE"
   ls -lh "$SIJAKU_IMPORT_FILE"
   ```

2. Periksa format awal file tanpa menampilkan seluruh isinya:

   ```bash
   head -n 20 "$SIJAKU_IMPORT_FILE"
   ```

   File SQL normalnya memuat komentar dump, pengaturan sesi, atau perintah SQL.
   Jangan lanjutkan jika file berisi halaman HTML, pesan error, atau data yang
   tidak dikenal.

## Buat safety backup database aktif

Buat backup dari database tujuan sebelum menghentikan aplikasi. Password dan
nama database dibaca dari environment container MySQL, sehingga tidak perlu
disalin dari Coolify ke shell VPS.

1. Aktifkan `pipefail` agar kegagalan `mysqldump` tidak tertutupi oleh `gzip`:

   ```bash
   set -o pipefail
   ```

2. Buat direktori dan nama safety backup bertimestamp:

   ```bash
   SIJAKU_SAFETY_DIR='/root/backups/sijaku/safety'
   SIJAKU_BACKUP_TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
   SIJAKU_BACKUP_NAME="before-restore-${SIJAKU_BACKUP_TIMESTAMP}.sql.gz"
   install -d -m 700 "$SIJAKU_SAFETY_DIR"
   SIJAKU_SAFETY_BACKUP="${SIJAKU_SAFETY_DIR}/${SIJAKU_BACKUP_NAME}"
   ```

3. Buat dump konsisten langsung dari container MySQL:

   ```bash
   docker exec "$SIJAKU_MYSQL_CONTAINER" sh -c \
     'exec mysqldump \
       -uroot -p"$MYSQL_ROOT_PASSWORD" \
       --single-transaction \
       --routines \
       --events \
       --triggers \
       --hex-blob \
       --default-character-set=utf8mb4 \
       --add-drop-database \
       --databases "$MYSQL_DATABASE"' \
     | gzip > "$SIJAKU_SAFETY_BACKUP"
   ```

4. Verifikasi arsip dan simpan checksum-nya:

   ```bash
   test -s "$SIJAKU_SAFETY_BACKUP"
   gzip -t "$SIJAKU_SAFETY_BACKUP"
   chmod 600 "$SIJAKU_SAFETY_BACKUP"
   sha256sum "$SIJAKU_SAFETY_BACKUP" \
     | tee "${SIJAKU_SAFETY_BACKUP}.sha256"
   ls -lh "$SIJAKU_SAFETY_BACKUP" "${SIJAKU_SAFETY_BACKUP}.sha256"
   ```

<!-- prettier-ignore -->
> [!WARNING]
> Jangan lanjutkan jika `mysqldump`, `gzip -t`, atau `test -s` gagal. Safety
> backup adalah jalur pemulihan jika file impor atau migration bermasalah.

## Restore backup SQL

Hentikan semua service yang dapat menerima request atau menulis ke database.
Biarkan MySQL dan Redis tetap berjalan selama restore.

1. Hentikan worker terlebih dahulu, kemudian API dan web:

   ```bash
   docker stop --timeout 120 \
     "$SIJAKU_WORKER_CONTAINER" \
     "$SIJAKU_API_CONTAINER" \
     "$SIJAKU_WEB_CONTAINER"
   ```

2. Pastikan MySQL masih berjalan dan ketiga service aplikasi sudah berhenti:

   ```bash
   docker ps -a \
     --filter "label=com.docker.compose.project=${SIJAKU_PROJECT_ID}" \
     --format '{{.Label "com.docker.compose.service"}} | {{.Status}}'
   ```

3. Stream file dari filesystem VPS langsung ke client MySQL di container:

   ```bash
   docker exec -i "$SIJAKU_MYSQL_CONTAINER" sh -c \
     'exec mysql \
       --default-character-set=utf8mb4 \
       -uroot -p"$MYSQL_ROOT_PASSWORD" \
       "$MYSQL_DATABASE"' \
     < "$SIJAKU_IMPORT_FILE"
   ```

4. Periksa exit code segera setelah perintah selesai:

   ```bash
   SIJAKU_IMPORT_EXIT=$?
   echo "Import exit code: $SIJAKU_IMPORT_EXIT"
   test "$SIJAKU_IMPORT_EXIT" -eq 0
   ```

<!-- prettier-ignore -->
> [!CAUTION]
> Jangan menyalakan aplikasi jika impor menghasilkan SQL error atau exit code
> selain `0`. Ikuti prosedur rollback sebelum menerima traffic lagi.

## Jalankan migration dan nyalakan aplikasi

Jalankan migration repository setelah impor berhasil. Dump lama dapat tidak
memiliki migration terbaru yang sudah digunakan image aplikasi saat ini.

1. Jalankan kembali container migration one-shot dan tunggu hasilnya:

   ```bash
   docker start -a "$SIJAKU_MIGRATE_CONTAINER"
   ```

   Perintah harus selesai dengan exit code `0`. Pesan `No pending migrations
   to apply` juga merupakan hasil yang valid.

2. Nyalakan kembali API, worker, dan web setelah migration berhasil:

   ```bash
   docker start \
     "$SIJAKU_API_CONTAINER" \
     "$SIJAKU_WORKER_CONTAINER" \
     "$SIJAKU_WEB_CONTAINER"
   ```

## Verifikasi hasil restore

Pastikan container, endpoint publik, akun, dan data akademik tersedia sebelum
prosedur dinyatakan selesai.

1. Periksa status seluruh service deployment:

   ```bash
   docker ps -a \
     --filter "label=com.docker.compose.project=${SIJAKU_PROJECT_ID}" \
     --format '{{.Label "com.docker.compose.service"}} | {{.Status}}'
   ```

   API, web, MySQL, dan Redis harus mencapai status `healthy`. Worker harus
   berstatus `Up`, sedangkan migrate normalnya kembali menjadi `Exited (0)`.

2. Periksa endpoint publik:

   ```bash
   curl -fsS https://api.sijaku.web.id/health
   curl -fsSI https://app.sijaku.web.id
   ```

   Web dapat merespons `307` ke `/login` ketika belum ada sesi pengguna.

3. Periksa akun dan jumlah data utama langsung dari database:

   ```bash
   docker exec "$SIJAKU_MYSQL_CONTAINER" sh -c \
     'mysql -N \
       -uroot -p"$MYSQL_ROOT_PASSWORD" \
       "$MYSQL_DATABASE" \
       -e "
         SELECT CONCAT(\"users=\", COUNT(*)) FROM users;
         SELECT CONCAT(\"admin=\", COUNT(*))
           FROM users WHERE email=\"admin@uisi.ac.id\";
         SELECT CONCAT(\"courses=\", COUNT(*)) FROM courses;
         SELECT CONCAT(\"lecturers=\", COUNT(*)) FROM lecturers;
         SELECT CONCAT(\"rooms=\", COUNT(*)) FROM rooms;
         SELECT CONCAT(\"migrations=\", COUNT(*))
           FROM _prisma_migrations;
       "'
   ```

4. Periksa startup worker dan registrasi WebSocket pada log terbaru:

   ```bash
   docker logs --since 10m --tail 160 "$SIJAKU_WORKER_CONTAINER"
   docker logs --since 10m --tail 240 "$SIJAKU_API_CONTAINER" \
     | grep -E 'OptimizationGateway|MonitorGateway|successfully started|ERROR'
   ```

5. Masuk melalui web, buka data akademik, buka monitor optimisasi, dan pastikan
   koneksi WebSocket tidak menghasilkan error di browser.

## Rollback jika restore gagal

Gunakan safety backup jika impor atau migration gagal. Tetap biarkan API,
worker, dan web berhenti sampai rollback dan migration selesai.

1. Pulihkan safety backup yang dibuat sebelum restore:

   ```bash
   gzip -dc "$SIJAKU_SAFETY_BACKUP" \
     | docker exec -i "$SIJAKU_MYSQL_CONTAINER" sh -c \
       'exec mysql \
         --default-character-set=utf8mb4 \
         -uroot -p"$MYSQL_ROOT_PASSWORD" \
         "$MYSQL_DATABASE"'
   ```

2. Pastikan rollback selesai dengan exit code `0`, lalu jalankan migration:

   ```bash
   docker start -a "$SIJAKU_MIGRATE_CONTAINER"
   ```

3. Setelah migration berhasil, nyalakan aplikasi kembali:

   ```bash
   docker start \
     "$SIJAKU_API_CONTAINER" \
     "$SIJAKU_WORKER_CONTAINER" \
     "$SIJAKU_WEB_CONTAINER"
   ```

4. Ulangi seluruh pemeriksaan pada bagian verifikasi.

## Membuat backup manual tanpa restore

Gunakan prosedur ini ketika hanya ingin membuat salinan database aktif. Opsi
`--single-transaction` menghasilkan snapshot konsisten untuk tabel InnoDB tanpa
menghentikan aplikasi.

1. Temukan container MySQL dengan prosedur deteksi container sebelumnya.
2. Buat backup terkompresi di storage privat VPS:

   ```bash
   set -o pipefail
   SIJAKU_MANUAL_BACKUP_DIR='/root/backups/sijaku/manual'
   SIJAKU_BACKUP_TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
   SIJAKU_BACKUP_NAME="sijaku-${SIJAKU_BACKUP_TIMESTAMP}.sql.gz"
   install -d -m 700 "$SIJAKU_MANUAL_BACKUP_DIR"
   SIJAKU_BACKUP_FILE="${SIJAKU_MANUAL_BACKUP_DIR}/${SIJAKU_BACKUP_NAME}"

   docker exec "$SIJAKU_MYSQL_CONTAINER" sh -c \
     'exec mysqldump \
       -uroot -p"$MYSQL_ROOT_PASSWORD" \
       --single-transaction \
       --routines \
       --events \
       --triggers \
       --hex-blob \
       --default-character-set=utf8mb4 \
       --add-drop-database \
       --databases "$MYSQL_DATABASE"' \
     | gzip > "$SIJAKU_BACKUP_FILE"
   ```

3. Verifikasi file dan buat checksum:

   ```bash
   gzip -t "$SIJAKU_BACKUP_FILE"
   chmod 600 "$SIJAKU_BACKUP_FILE"
   sha256sum "$SIJAKU_BACKUP_FILE" \
     | tee "${SIJAKU_BACKUP_FILE}.sha256"
   ls -lh "$SIJAKU_BACKUP_FILE" "${SIJAKU_BACKUP_FILE}.sha256"
   ```

4. Salin backup ke komputer atau storage lain agar tidak hanya tersimpan pada
   VPS yang sama:

   ```bash
   scp 'vpsku:/root/backups/sijaku/manual/*.sql.gz*' ./
   ```

   Perintah terakhir dijalankan dari komputer lokal dan menyalin backup beserta
   file checksum yang ada di direktori tersebut.

## Setelah selesai

Pertahankan beberapa generasi backup di storage yang berbeda dari VPS. Hapus
file impor hanya setelah restore, login, data akademik, worker, dan WebSocket
terverifikasi.

- Simpan safety backup minimal sampai periode validasi restore selesai.
- Enkripsi backup jika dipindahkan ke storage pihak ketiga.
- Batasi permission setiap backup ke `600` dan direktori backup ke `700`.
- Uji restore secara berkala pada database nonproduksi.
- Jangan pernah menjalankan `docker compose down -v` karena perintah tersebut
  dapat menghapus volume database.
