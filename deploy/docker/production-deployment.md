# Deploy SIJAKU with Docker Compose

This runbook deploys immutable SIJAKU images from GHCR with Docker Compose.
Nginx and TLS run on the host. MySQL, Redis, the API, the worker, and the web
application run in the `sijaku-prod` Compose project.

<!-- prettier-ignore -->
> [!IMPORTANT]
> Never run `docker compose down -v` for production. The Compose project uses
> external MySQL and Redis volumes so application updates don't own or delete
> production data.

## Deployment layout

The VPS stores deployment files in `/opt/sijaku`:

```text
/opt/sijaku/
├── compose.production.yml
├── production.env
├── deploy.sh
├── backup.sh
└── current-release
```

The `production.env` file contains runtime secrets and the physical names of
the external Docker volumes. Restrict it to root with mode `600`.

## Continuous delivery flow

Pull requests run linting, type checking, tests, package-boundary checks, and a
production build. A push to `main` repeats those checks before it builds and
publishes four images tagged with the full Git commit SHA. The final job
connects to the VPS over SSH and runs `/opt/sijaku/deploy.sh <sha>`.

The deploy script performs these operations:

1. Acquires an exclusive deployment lock.
2. Validates the Compose configuration.
3. Pulls the immutable API, web, worker, and migration images.
4. Starts MySQL and Redis and runs `prisma migrate deploy` as a one-shot task.
5. Recreates the application services.
6. Verifies loopback health endpoints and optionally verifies public endpoints.
7. Records the successful SHA in `/opt/sijaku/current-release`.
8. Rolls application images back to the previous SHA if a deployment fails.

Database migrations are not rolled back automatically. Use additive,
backward-compatible migrations so the previous application image can continue
to use the updated schema.

## Prepare the VPS

Prepare the host once before enabling continuous delivery.

1. Create the deployment directory:

   ```bash
   install -d -m 700 /opt/sijaku /var/backups/sijaku
   ```

2. Copy `compose.production.yml`, `deploy/docker/deploy.sh`, and
   `deploy/docker/backup.sh` to `/opt/sijaku`.

3. Create `/opt/sijaku/production.env` from
   `deploy/docker/production.env.example`. Preserve the active production
   passwords and secrets, including `SIJAKU_BETTER_AUTH_SECRET`,
   `SIJAKU_TIMETABLE_SHARE_SECRET`, and
   `SIJAKU_TIMETABLE_SHARE_ENCRYPTION_KEY`.

4. Configure the external volume names. During migration from Coolify, use the
   existing physical names:

   ```dotenv
   SIJAKU_MYSQL_VOLUME=k2l5shaqfmtjyzpjb6r6fpbm_mysql-data
   SIJAKU_REDIS_VOLUME=k2l5shaqfmtjyzpjb6r6fpbm_redis-data
   ```

5. Restrict deployment files:

   ```bash
   chmod 600 /opt/sijaku/production.env
   chmod 755 /opt/sijaku/deploy.sh /opt/sijaku/backup.sh
   ```

6. Log in to GHCR with a token that can read the private packages:

   ```bash
   printf '%s' "$GHCR_TOKEN" \
     | docker login ghcr.io --username adenafil --password-stdin
   ```

7. Install `deploy/nginx/sijaku.conf` as
   `/etc/nginx/sites-available/sijaku.conf`, enable it, and validate Nginx.
   Nginx cannot start while the Coolify proxy owns ports `80` and `443`.

8. Verify certificate renewal before cutover:

   ```bash
   certbot renew --dry-run
   ```

## Back up production

Create and verify a database backup before every infrastructure cutover. Stop
the worker and API first when you need a strict no-write snapshot.

Run the supplied backup script after the `sijaku-prod` MySQL service is active:

```bash
sudo /opt/sijaku/backup.sh
```

The script writes compressed SQL dumps to `/var/backups/sijaku`, verifies the
gzip stream, sets mode `600`, and retains 14 days. Copy backups to independent
storage because a backup on the same VPS doesn't protect against disk or VPS
loss.

## Migrate from Coolify

Use this procedure once. Pull the release images before stopping the current
application to keep downtime short.

1. Record the active commit SHA and pull all four images.
2. Stop the Coolify-managed SIJAKU worker first, followed by the API and web.
3. Create a final MySQL backup from the Coolify-managed MySQL container.
4. Stop the Coolify-managed MySQL and Redis containers without deleting their
   volumes.
5. Run the first deployment while Traefik still owns the public routes:

   ```bash
   /opt/sijaku/deploy.sh <40-character-commit-sha>
   ```

6. Verify the loopback endpoints:

   ```bash
   curl -fsS http://127.0.0.1:3000/health
   curl -fsSI http://127.0.0.1:3001/
   ```

7. Stop the Coolify proxy so it releases ports `80` and `443`.
8. Enable and start host Nginx:

   ```bash
   nginx -t
   systemctl enable --now nginx
   ```

9. Verify the public endpoints:

   ```bash
   curl -fsS https://api.sijaku.web.id/health
   curl -fsSI https://app.sijaku.web.id/
   ```

10. Verify an existing login, a WebSocket connection, an optimization job, and
    an export before you close the maintenance window.

## Roll back an application release

Run the deploy script with the previous commit SHA when an application release
fails after a successful cutover:

```bash
sudo /opt/sijaku/deploy.sh <previous-40-character-commit-sha>
```

If a schema migration removed or changed data, stop writes and assess the
database before rolling back. Don't restore an older SQL dump after users have
created new production data unless you have separately preserved those writes.

## Remove Coolify

Keep Coolify stopped for a 24- to 72-hour acceptance window. After SIJAKU has
survived a reboot and a normal workload, remove Coolify while preserving the
external SIJAKU volumes.

Before removal, verify the mounted volume names with `docker inspect` and make
an off-host database backup. Then remove the Coolify application, proxy,
management containers, networks, images, and `/data/coolify`. Do not remove
`k2l5shaqfmtjyzpjb6r6fpbm_mysql-data` or
`k2l5shaqfmtjyzpjb6r6fpbm_redis-data`.

Remove the obsolete `COOLIFY_TOKEN` and `COOLIFY_WEBHOOK` GitHub secrets after
the acceptance window.

## Operate production

Use these commands for routine operations:

```bash
docker compose --project-name sijaku-prod \
  --env-file /opt/sijaku/production.env \
  --file /opt/sijaku/compose.production.yml ps --all

docker compose --project-name sijaku-prod \
  --env-file /opt/sijaku/production.env \
  --file /opt/sijaku/compose.production.yml logs --tail=200 api worker web
```

Only ports `22`, `80`, and `443` need public firewall access. API and web bind
to host loopback, while MySQL and Redis stay on the internal Docker network.
Set `SIJAKU_ENABLE_PUBLIC_HEALTHCHECK=true` only after the VPS edge routing is
stable and the public domains reliably reach host Nginx.
