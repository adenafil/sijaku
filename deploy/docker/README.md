# Docker Compose deployment

This guide shows how to run SIJAKU on a single VPS with Docker Compose. It
keeps the same split-domain production layout as the existing VPS guide, but it
runs `web`, `api`, `worker`, `mysql`, `redis`, and `nginx` in one Compose
stack.

## Service layout

Use one VPS for the full stack. Only `nginx` publishes ports to the internet.
All other services stay on the internal Compose network.

- `nginx` terminates TLS and proxies `app.<domain>` and `api.<domain>`
- `web` serves the TanStack Start SSR app on port `3001`
- `api` serves the NestJS API on port `3000`
- `worker` runs the BullMQ queue consumer without public ingress
- `mysql` stores application data in a persistent volume and runs on a MariaDB image
- `redis` backs BullMQ and transient app state in a persistent volume

## Prepare the VPS

Prepare the host before you start the stack so the container build and TLS
bootstrap succeed.

1. Install Docker Engine and the Docker Compose plugin.
2. Clone this repository to a stable path such as `/srv/sijaku`.
3. Copy `deploy/docker/.env.example` to `deploy/docker/.env`.
4. Set `APP_DOMAIN`, `API_DOMAIN`, database passwords, Redis password, and
   `BETTER_AUTH_SECRET`.
5. Point DNS for both domains to the VPS public IP.

## Start the stack

Start the application once with the built-in self-signed fallback certs. That
lets `nginx` come up before you issue real Let's Encrypt certificates.

```bash
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env up -d --build
```

The API container runs `prisma migrate deploy` during startup with the Prisma
CLI bundled from `packages/database/node_modules`. Wait until `api` and `web`
are healthy before you move on to certificate issuance.

## Issue TLS certificates

The `nginx` container serves the ACME challenge path from a shared webroot. Run
Certbot as a one-shot Compose task after the stack is up.

Replace the domain names and email address below with the same values you put in
`deploy/docker/.env`. The shell does not automatically expand variables from
Compose's `--env-file` flag.

```bash
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env run --rm certbot \
  certonly --webroot -w /var/www/certbot \
  -d app.example.com -d api.example.com \
  --email admin@example.com --agree-tos --no-eff-email
```

After Certbot writes the certificates into the shared volume, reload `nginx`.

```bash
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env exec nginx nginx -s reload
```

## Runtime configuration

The Compose file wires the same production env contract already used by the app
code.

- `web` uses `https://$API_DOMAIN` for browser API and WebSocket traffic
- `web` uses `http://api:3000` for server-side API calls inside the Compose network
- `api` trusts forwarded headers from `nginx` and keeps secure cookies enabled
- `worker` uses the internal `mysql` and `redis` service names

The Docker service is still named `mysql` for compatibility with the current
`DATABASE_URL` values, but the image underneath it is MariaDB. That matches the
application's use of `@prisma/adapter-mariadb` and avoids MySQL 8 RSA auth
errors during worker startup.

The Bun-based images use `oven/bun:canary`. On June 15, 2026, the stable
`oven/bun:1` image still resolved to Bun `1.3.14`, which could not parse this
repository's `bun.lock` with `lockfileVersion: 2`.

## Operations

Use these commands for routine updates.

```bash
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env pull
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env up -d --build
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env logs -f api
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env logs -f worker
```

To renew certificates later, run Certbot again and reload `nginx`.

```bash
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env run --rm certbot \
  renew --webroot -w /var/www/certbot
docker compose -f deploy/docker/compose.yml --env-file deploy/docker/.env exec nginx nginx -s reload
```

## Verification

After the stack is up with real certificates, verify the full runtime flow.

1. Open `https://$API_DOMAIN/health` and confirm it returns `200`.
2. Open `https://$API_DOMAIN/api/docs` and confirm Swagger loads.
3. Open `https://$APP_DOMAIN` and confirm SSR renders without startup errors.
4. Sign in from the web app and confirm the auth cookie is secure.
5. Confirm the browser connects to Socket.IO on `https://$API_DOMAIN`.
6. Run one optimization job and confirm the worker consumes the queue.
7. Export one PDF and confirm Playwright works in the API container.

## Next steps

If the single VPS is stable but worker jobs consume too much CPU, split only the
`worker` service to a second host later. Keep `api`, `mysql`, and `redis` on the
primary host for the first production rollout.
