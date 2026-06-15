# Deployment guide

This guide describes the repository changes and host layout required to deploy
SIJAKU without Coolify. It covers the runtime expectations for the web app,
API, worker, Redis, and MySQL so you can provision a single VPS or a split
worker host with the same repository state.

## Deployment model

The repository now supports explicit production entrypoints and environment
configuration for all runtime services. The intended layout keeps `web` and
`api` on the same host when possible, runs `api` with Playwright available for
PDF generation, and lets you move `worker` to a second host if you need to
cap sustained CPU usage on the main host.

Use these defaults unless you have a reason to diverge:

- Run `web` on port `3001`.
- Run `api` on port `3000`.
- Run `worker` as a separate background service.
- Keep MySQL and Redis close to the API host.

## Prepare the host

Prepare each host before you build or start the services.

1. Clone the repository to `/skripsi/sijaku`.
2. If the repository already exists elsewhere, move it to `/skripsi/sijaku`.
3. Install Bun `1.4.0`.
4. Confirm `bun --version` returns `1.4.0` and `.bun-version` contains
   `1.4.0`.
5. Run `bun install --frozen-lockfile` from the repository root.
6. Copy the relevant `.env.example` file to `.env` for each service you run.
7. Build the monorepo with `bun run build`.

If the host runs the API, install Playwright's Chromium runtime dependencies.
On Ubuntu, that usually means installing `chromium` or the libraries required
by Playwright before you start `apps/api`.

## Configure environment files

Each service now has a dedicated example environment file. Use only the files
needed on the host.

- `apps/web/.env.example` configures browser-visible API and WebSocket URLs,
  plus the internal API origin used by TanStack Start server functions.
- `apps/api/.env.example` configures public API URLs, Better Auth, CORS,
  trusted origins, Redis, and MySQL.
- `apps/worker/.env.example` configures Redis, MySQL, heartbeat, and worker
  logging.
- `packages/database/.env.example` documents the shared MySQL connection
  string format.

For production, set these values explicitly:

- `WEB_PUBLIC_URL`
- `API_PUBLIC_URL`
- `VITE_API_URL`
- `VITE_WS_URL`
- `API_INTERNAL_URL` when the web host calls a colocated or private API
- `CORS_ORIGINS`
- `TRUSTED_ORIGINS`
- `COOKIE_SECURE`

In the default two-domain layout, set `VITE_API_URL` and `VITE_WS_URL` to the
API host. For example, if the browser app runs on `https://app.sijaku.web.id`
and the API runs on `https://api.sijaku.web.id`, the web build must use:

```env
VITE_API_URL="https://api.sijaku.web.id"
VITE_WS_URL="https://api.sijaku.web.id"
```

The web client falls back to `window.location.origin` when `VITE_WS_URL` is
missing. In production, that fallback points Socket.IO at the app host, which
does not proxy `/socket.io` in the default Nginx layout.

## CI/CD workflow

GitHub Actions runs CI on pull requests and on pushes to `main`. Production
deploy runs only after the `checks` job succeeds for a push to `main`.

The workflow expects these repository secrets:

- `VPS_HOST`
- `VPS_PORT`
- `VPS_USER`
- `VPS_SSH_KEY`

The deploy job connects to the VPS over SSH and runs this sequence from
`/skripsi/sijaku`:

1. `git fetch origin main`
2. `git checkout main`
3. `git pull --ff-only origin main`
4. Verify `bun --version` is exactly `1.4.0`
5. `bun --version`
6. `bun --revision`
7. `bun install --frozen-lockfile`
8. `bun run --cwd packages/database db:deploy`
9. `bun run build`
10. Restart `sijaku-api`, `sijaku-web`, and `sijaku-worker`
11. Confirm all three services are active
12. Run `curl -f http://127.0.0.1:3000/health`

The workflow does not manage `.env` files. Keep production `.env` files on the
host and out of Git.

## Start services with systemd

The `deploy/systemd/` directory contains baseline unit files for the API, web,
and worker services. They assume:

- the users and groups declared in each unit file
- the repository lives at `/skripsi/sijaku`
- each service has a local `.env` file

The SSH user used by GitHub Actions must be able to:

- `cd /skripsi/sijaku`
- run `bun`, with `bun --version` returning `1.4.0`
- run `sudo systemctl restart sijaku-api sijaku-web sijaku-worker` without a
  password prompt
- access the GitHub repository from the VPS, typically through a deploy key

Install a unit file by copying it into `/etc/systemd/system/`, then enable and
start it.

1. Copy the unit file for the service.
2. Run `systemctl daemon-reload`.
3. Run `systemctl enable --now <unit-name>`.
4. Check logs with `journalctl -u <unit-name> -f`.

The worker unit includes conservative resource controls with `CPUQuota`,
`Nice`, and `MemoryMax`. Adjust those values based on the host you assign to
the worker.

## Route traffic with Nginx

The `deploy/nginx/sijaku.conf` file provides a simple two-domain layout:

- `app.example.com` proxies to the web service on `127.0.0.1:3001`
- `api.example.com` proxies to the API service on `127.0.0.1:3000`

In that layout, WebSocket traffic also goes to the API host. Do not expect the
app host to terminate or proxy `/socket.io` unless you add that route
explicitly.

The API server trusts the reverse proxy and uses forwarded headers when it
builds Better Auth request URLs and secure cookies. If you terminate TLS at
Nginx, keep `X-Forwarded-Proto` intact.

## Split-worker deployment

If you move only the worker to a second host, keep the API, MySQL, and Redis
on the primary host. Point the worker host at the primary host with its own
`DATABASE_URL`, `REDIS_HOST`, and `REDIS_PORT` values.

Lock down network access aggressively in that setup:

- allow MySQL only from the worker host IP
- allow Redis only from the worker host IP
- keep all other inbound access denied

## Next steps

After the services start successfully, verify the runtime behavior.

1. Open the web app and confirm it can log in.
2. Call the API health endpoint.
3. Run one optimization job and confirm the worker consumes it.
4. Export one PDF to verify Playwright works on the API host.
