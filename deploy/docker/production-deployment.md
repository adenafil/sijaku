# Deploy SIJAKU with Docker Compose

This runbook migrates the existing SIJAKU systemd deployment to Docker Compose
on the Hetzner server. Nginx and TLS remain on the host, while MySQL, Redis, the
API, the worker, and the web application run in the `sijaku-prod` Compose
project.

<!-- prettier-ignore -->
> [!IMPORTANT]
> This runbook applies only when Nginx and TLS remain on the host. For a
> deployment managed by Coolify, use
> [Deploy SIJAKU with Coolify](./coolify-deployment.md).

## Prepare the local release

Prepare and validate the release in the local repository before changing the
server.

1. Create the production environment file:

   ```bash
   cp deploy/docker/production.env.example deploy/docker/production.env
   chmod 600 deploy/docker/production.env
   ```

2. Replace every placeholder password and secret. Preserve the existing
   `BETTER_AUTH_SECRET`, `TIMETABLE_SHARE_SECRET`, and
   `TIMETABLE_SHARE_ENCRYPTION_KEY` values so existing sessions and shared
   timetable links remain valid. Use URL-safe characters for
   `SIJAKU_MYSQL_PASSWORD`, or percent-encode reserved URL characters because
   Compose includes this value in `DATABASE_URL`.

3. Validate the resolved Compose configuration:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml config --quiet
   ```

4. Build the production images locally:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml build --pull
   ```

5. Start the local dependencies and restore `scripts/backup.sql` into the
   configured database:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml up -d mysql redis

   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml exec -T mysql \
     sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' \
     < scripts/backup.sql
   ```

6. Run the migration service, start the application, and complete the smoke
   tests in the verification section before transferring the release:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml up -d migrate

   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml wait migrate

   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml up -d api worker web
   ```

## Prepare the server

Transfer the committed release to `/skripsi/sijaku`, but keep the existing
systemd services running while the images build.

1. Create the production environment file on the server and restrict access:

   ```bash
   cd /skripsi/sijaku
   cp deploy/docker/production.env.example deploy/docker/production.env
   chmod 600 deploy/docker/production.env
   ```

2. Copy the current production secrets into `production.env`. Do not commit or
   transfer this populated file through Git.

3. Move the verified backup out of `/tmp`, which is not durable storage:

   ```bash
   install -d -m 700 /root/backups/sijaku
   cp /tmp/sijaku.sql.gz /root/backups/sijaku/pre-docker.sql.gz
   gzip -t /root/backups/sijaku/pre-docker.sql.gz
   chmod 600 /root/backups/sijaku/pre-docker.sql.gz
   ```

4. Validate and build the release before starting downtime:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml config --quiet

   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml build --pull
   ```

## Perform the cutover

Stop writers before the final dump so the restored database represents one
consistent point in time. The system remains unavailable until verification
finishes.

1. Stop the worker first, then stop the API and web services:

   ```bash
   systemctl stop sijaku-worker sijaku-api sijaku-web
   ```

2. Create and verify a final database dump. Add the existing MariaDB connection
   options if socket authentication is not configured for the root user:

   ```bash
   mariadb-dump \
     --single-transaction \
     --routines \
     --events \
     --triggers \
     --hex-blob \
     --default-character-set=utf8mb4 \
     --databases sijaku \
     | gzip > /root/backups/sijaku/final-cutover.sql.gz

   gzip -t /root/backups/sijaku/final-cutover.sql.gz
   chmod 600 /root/backups/sijaku/final-cutover.sql.gz
   ```

3. Start only MySQL and Redis:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml up -d mysql redis

   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml ps
   ```

4. After MySQL reports `healthy`, restore the final dump:

   ```bash
   gzip -dc /root/backups/sijaku/final-cutover.sql.gz \
     | docker compose \
       --env-file deploy/docker/production.env \
       -f compose.production.yml exec -T mysql \
       sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
   ```

5. Run the Prisma production migrations and wait for a successful exit:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml up -d migrate

   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml wait migrate
   ```

6. Start the application services:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml up -d api worker web
   ```

Do not run the local `seed` profile in production. The production Compose file
does not define the seed service.

## Verify the deployment

Keep the systemd services stopped while you verify the Docker deployment. Do
not expose the application to users until every required check passes.

1. Confirm the expected container state:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml ps -a
   ```

2. Check the API and web application through their loopback bindings:

   ```bash
   curl -fsS http://127.0.0.1:3000/health
   curl -fsSI http://127.0.0.1:3001
   ```

3. Check the public Nginx routes:

   ```bash
   curl -fsSI https://api.sijaku.web.id/health
   curl -fsSI https://app.sijaku.web.id
   ```

4. Review the application and dependency logs:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml logs --tail=200 api worker web mysql redis
   ```

5. Complete these functional checks:

   - Sign in with an existing production account.
   - Confirm users, lecturers, rooms, courses, schedules, and optimization
     results are present.
   - Confirm WebSocket monitoring connects through the API domain.
   - Submit one optimization job and confirm the worker completes it.
   - Export one data set and open the generated file.

## Finalize the migration

Disable the old services only after all verification checks pass. Keep their
unit files and the old MariaDB data directory during the rollback window.

1. Prevent the systemd application services from returning after a reboot:

   ```bash
   systemctl disable sijaku-api sijaku-web sijaku-worker
   ```

2. Disable the host database and Redis after confirming that Docker holds the
   production data and queue state:

   ```bash
   systemctl disable --now mysql redis-server
   ```

3. Confirm the firewall exposes only the required Nginx ports. Ports `3000`,
   `3001`, `3306`, and `6379` must not be publicly reachable.

4. Retain both SQL backups and the old MariaDB data for at least one rollback
   window. Never run `docker compose down -v` against the production project.

## Roll back

Use this procedure when verification fails before users resume writes. If the
Docker database has accepted new production writes, dump it before rolling
back or those changes will be lost.

1. Stop the Docker project without deleting its volumes:

   ```bash
   docker compose \
     --env-file deploy/docker/production.env \
     -f compose.production.yml down
   ```

2. Start the original dependencies and application services:

   ```bash
   systemctl start mysql redis-server
   systemctl start sijaku-worker sijaku-api sijaku-web
   ```

3. Verify the existing Nginx routes and systemd logs before reopening access.

## Next steps

After the deployment remains stable, schedule daily MySQL dumps outside the
Docker volume and test a restore regularly. Retain several generations of
backups so a corrupted or incomplete dump does not replace the last usable
copy.
