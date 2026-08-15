# Deploy SIJAKU with Coolify

This runbook deploys a new SIJAKU installation with the Docker Compose build
pack in Coolify. Coolify manages TLS, proxy routing, container networking, and
environment variables. MySQL and Redis remain private services in the same
Compose application.

## Prerequisites

Confirm that the server and repository are ready before creating the Coolify
application.

- Use Coolify v4 with a working proxy and GitHub repository integration.
- Allocate at least 4 GB of RAM, enable swap, and reserve sufficient disk space
  for the Playwright image, build cache, MySQL data, and backups.
- Allow inbound TCP traffic on ports `80` and `443`.
- Keep ports `3000`, `3001`, `3306`, and `6379` closed to the public internet.
- Confirm that Coolify can read the `adenafil/sijaku` repository and its
  `main` branch.

## Configure DNS

Point both public application domains to the VPS before requesting TLS
certificates.

1. Create an `A` record for `app.sijaku.web.id` that targets the VPS IPv4
   address.
2. Create an `A` record for `api.sijaku.web.id` that targets the same address.
3. Add `AAAA` records only when the VPS has working public IPv6 connectivity.
4. If Cloudflare proxies the records, use **DNS only** during the first
   deployment. After Coolify issues both certificates, you can enable the
   proxy and set Cloudflare SSL/TLS mode to **Full (strict)**.
5. Keep WebSockets enabled in Cloudflare because the API uses Socket.IO.

## Create the Coolify application

Create one Docker Compose application for all six SIJAKU services.

1. In Coolify, create or select the production project and environment.
2. Add a new resource from the GitHub repository.
3. Select the `main` branch and the Docker Compose build pack.
4. Set the Compose file location to `compose.coolify.yml` at the repository
   root.
5. Leave MySQL, Redis, worker, and migrate without public domains or host port
   mappings.
6. Do not deploy until every required environment variable is configured.

## Configure environment variables

Add the following values in the Coolify environment variable editor. Mark all
passwords, authentication secrets, and encryption keys as secrets.

```dotenv
SIJAKU_API_PUBLIC_URL=https://api.sijaku.web.id
SIJAKU_WEB_PUBLIC_URL=https://app.sijaku.web.id
SIJAKU_CORS_ORIGINS=https://app.sijaku.web.id
SIJAKU_TRUSTED_ORIGINS=https://api.sijaku.web.id,https://app.sijaku.web.id
SIJAKU_COOKIE_DOMAIN=.sijaku.web.id

SIJAKU_MYSQL_DATABASE=sijaku
SIJAKU_MYSQL_USER=sijaku
SIJAKU_MYSQL_PASSWORD=<url-safe-random-password>
SIJAKU_MYSQL_ROOT_PASSWORD=<url-safe-random-root-password>
SIJAKU_REDIS_PASSWORD=<url-safe-random-password>

SIJAKU_BETTER_AUTH_SECRET=<random-authentication-secret>
SIJAKU_TIMETABLE_SHARE_SECRET=<random-share-secret>
SIJAKU_TIMETABLE_SHARE_ENCRYPTION_KEY=<base64-encoded-32-byte-key>

SIJAKU_SWAGGER_USERNAME=admin
SIJAKU_SWAGGER_PASSWORD=<url-safe-random-password>

SIJAKU_ACTIVITY_LOG_MAX_ROWS=1000
SIJAKU_WORKER_HEARTBEAT_URL=
SIJAKU_WORKER_HEARTBEAT_INTERVAL_MS=30000
SIJAKU_SA_LOG_OUTPUT=console
SIJAKU_SA_LOG_LEVEL=info
SIJAKU_SA_LOG_RETENTION_DAYS=14
```

Generate URL-safe passwords and application secrets outside Coolify, then
paste the results into the corresponding secret fields:

```bash
openssl rand -hex 32
openssl rand -base64 32
```

Use the hexadecimal output for passwords and ordinary secrets. Use one
unchanged Base64 output line for
`SIJAKU_TIMETABLE_SHARE_ENCRYPTION_KEY`. This key must decode to exactly 32
bytes.

## Configure public domains

Assign the domains to the application services through Coolify. The port in
each Coolify domain value selects the internal container port; users still
connect over standard HTTPS port `443`.

1. Assign `https://app.sijaku.web.id:3001` to the `web` service.
2. Assign `https://api.sijaku.web.id:3000` to the `api` service.
3. Confirm that no domain is assigned to `mysql`, `redis`, `migrate`, or
   `worker`.
4. Confirm that Coolify's proxy is enabled for the application.

## Deploy the application

Start the first deployment after DNS, environment variables, and domains are
ready.

1. Deploy the application from Coolify.
2. Watch the build logs for the `api`, `worker`, `web`, and `migrate` targets.
3. Confirm that MySQL becomes healthy before `migrate` starts.
4. Confirm that `migrate` finishes with exit code `0`. An `Exited (0)` state is
   expected for this one-shot service.
5. Confirm that API and web health checks pass and that the worker remains
   running.

Do not run the development seed in this installation. Prisma migrations create
the empty production schema without demo credentials or academic data.

## Create the initial account

Bootstrap the first account through the Better Auth sign-up endpoint. The web
interface currently provides login only and does not expose a registration
form.

1. Replace the example identity and password, then run the request from a
   trusted workstation:

   ```bash
   curl --fail-with-body \
     --request POST \
     --header 'Content-Type: application/json' \
     --data-binary @- \
     https://api.sijaku.web.id/api/auth/sign-up/email <<'JSON'
   {
     "name": "SIJAKU Administrator",
     "email": "admin@example.com",
     "password": "replace-with-a-strong-password"
   }
   JSON
   ```

2. Confirm that the response contains the newly created user.
3. Store the account credentials in the production password manager.
4. Enter or import the required academic data after signing in.

## Verify the deployment

Complete all checks before treating the installation as production-ready.

1. Check the public endpoints:

   ```bash
   curl -fsS https://api.sijaku.web.id/health
   curl -fsSI https://app.sijaku.web.id
   ```

2. Open the web application and sign in with the initial production account.
3. Sign out and sign in again to verify cross-subdomain cookies.
4. Confirm that browser requests to the API have no CORS errors.
5. Open optimization monitoring and confirm that its WebSocket connects.
6. Import or create a small academic data set.
7. Submit one optimization job and confirm that the worker completes it.
8. Redeploy the application and confirm that the account and test data remain
   available.
9. Confirm from an external host that ports `3000`, `3001`, `3306`, and `6379`
   are not directly reachable.

## Operate and recover the deployment

Protect the named volumes and keep database backups outside the Compose
application lifecycle.

- Never delete the `mysql_data` or `redis_data` volumes during a redeploy.
- Never use a Docker Compose operation that includes `down -v`.
- Create scheduled MySQL dumps to durable storage outside the Docker volume.
- Retain multiple backup generations and test a restore regularly.
- Review the migrate service logs whenever a deployment does not start the API.
- Roll back to the previous Git revision when an application deployment fails;
  do not roll back or delete database migrations without a tested recovery
  procedure.
