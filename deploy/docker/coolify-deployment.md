# Deploy SIJAKU with Coolify

This runbook deploys SIJAKU from private GHCR images. GitHub Actions builds and
publishes the application images, then calls the Coolify deploy webhook.
Coolify only pulls the images and starts the Compose services, which keeps the
memory-intensive build workload off the VPS.

## Deployment flow

Every push to `main` runs the production image workflow. The workflow publishes
the `api`, `web`, `worker`, and `migrate` images with two tags:

- `main` tracks the latest successful build from the default branch.
- The full Git commit SHA provides an immutable rollback reference.

After all four images are available, the workflow calls Coolify. MySQL and
Redis remain private services with persistent named volumes in the same Compose
application.

## Prerequisites

Confirm that GitHub, Coolify, and the server are ready before enabling the
workflow.

- Use Coolify v4 with a working proxy and GitHub repository integration.
- Reserve enough disk space for the four application images, MySQL data, Redis
  data, and backups.
- Allow inbound TCP traffic on ports `80` and `443`.
- Keep ports `3000`, `3001`, `3306`, and `6379` closed to the public internet.
- Confirm that Coolify can read the private `adenafil/sijaku` repository and its
  `main` branch.
- Create a GitHub personal access token with `read:packages` permission for the
  VPS to pull private GHCR images.

## Configure private GHCR access

Authenticate Docker on the deployment server before the first image-based
deployment. Coolify mounts the root Docker credential file into its deployment
helper when it pulls private images.

1. Create a classic GitHub personal access token with the `read:packages`
   permission. If the account uses an organization with SSO, authorize the
   token for that organization.
2. Run the following command from a trusted workstation, then enter the token
   when prompted:

   ```bash
   read -rsp "GHCR PAT: " GHCR_PAT
   printf '%s' "$GHCR_PAT" | \
     ssh vpsku 'docker login ghcr.io -u adenafil --password-stdin'
   unset GHCR_PAT
   ```

3. Confirm that `/root/.docker/config.json` exists on the VPS and contains an
   authentication entry for `ghcr.io`. Don't print the encoded credential in
   logs or issue trackers.
4. After the first workflow run, confirm that all four GHCR packages are
   private and grant the `adenafil/sijaku` repository access if GitHub did not
   inherit it automatically.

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

Create one Docker Compose application for all six SIJAKU services. Disable
Coolify repository auto-deploy because GitHub Actions must publish every image
before Coolify starts a deployment.

1. In Coolify, create or select the production project and environment.
2. Add a new resource from the GitHub repository.
3. Select the `main` branch and the Docker Compose build pack.
4. Set the Compose file location to `compose.coolify.yml` at the repository
   root.
5. Disable **Auto Deploy** for repository pushes.
6. Leave MySQL, Redis, worker, and migrate without public domains or host port
   mappings.
7. Do not deploy until every required environment variable is configured and
   the GHCR images have been published.

## Configure environment variables

Add the following values in the Coolify environment variable editor. Mark all
passwords, authentication secrets, and encryption keys as secrets.

```dotenv
SIJAKU_IMAGE_TAG=main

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

## Configure the deployment webhook

Store the Coolify webhook and API token as GitHub Actions secrets. The workflow
uses them only after every image has been pushed successfully.

1. In Coolify, copy the application's deploy webhook URL.
2. In Coolify, create an API token that can deploy the application.
3. In the GitHub repository, open **Settings**, **Secrets and variables**,
   **Actions**, then add these repository secrets:

   - `COOLIFY_WEBHOOK`: the complete deploy webhook URL.
   - `COOLIFY_TOKEN`: the Coolify API token.

4. Confirm that repository Actions have permission to read contents and write
   packages. The workflow declares only these required permissions.

## Publish and deploy

Publish the workflow files only after Coolify auto-deploy is disabled. This
prevents Coolify from racing the image build for the same commit.

1. Push the deployment changes to `main`, or manually run the **Publish
   production images** workflow from GitHub Actions.
2. Confirm that the workflow publishes these private packages:

   - `ghcr.io/adenafil/sijaku-api`
   - `ghcr.io/adenafil/sijaku-web`
   - `ghcr.io/adenafil/sijaku-worker`
   - `ghcr.io/adenafil/sijaku-migrate`

3. Confirm that every package has both `main` and full commit SHA tags.
4. Confirm that the final workflow step calls the Coolify webhook.
5. In Coolify, confirm that the deployment pulls images instead of running a
   Docker build.
6. Confirm that MySQL becomes healthy before `migrate` starts.
7. Confirm that `migrate` finishes with exit code `0`. An `Exited (0)` state is
   expected for this one-shot service.
8. Confirm that API and web health checks pass and that the worker remains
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

## Roll back an application release

Use the full commit SHA tag to roll back all four application images as one
release. Database migrations remain forward-only unless a separate, tested
database recovery procedure exists.

1. Identify the last known-good commit SHA from the GitHub Actions run or GHCR
   package tags.
2. Change `SIJAKU_IMAGE_TAG` in Coolify from `main` to the full commit SHA.
3. Deploy the application manually in Coolify.
4. Confirm that all four application services use the same SHA tag.
5. Run the deployment verification checks.
6. After a corrected release is published, change `SIJAKU_IMAGE_TAG` back to
   `main` and deploy again.

## Operate and recover the deployment

Protect the named volumes and keep database backups outside the Compose
application lifecycle.

- Never delete the `mysql_data` or `redis_data` volumes during a redeploy.
- Never use a Docker Compose operation that includes `down -v`.
- Use the
  [database backup runbook](./coolify-database-backup-restore.md)
  to create or restore MySQL dumps without relying on dynamic container IDs.
- Create scheduled MySQL dumps to durable storage outside the Docker volume.
- Retain multiple backup generations and test a restore regularly.
- Review the migrate service logs whenever a deployment does not start the API.
- Rotate the GHCR personal access token and Coolify API token before they
  expire, then update the Docker login or GitHub secret.
- Check `/proc/user_beancounters` after deployment. The `physpages` failure
  count must not increase during an image-only deployment.

## Next steps

After the first successful release, configure off-server MySQL backups and
record one tested SHA rollback in the operations log.
