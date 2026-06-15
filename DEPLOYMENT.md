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

1. Clone the repository to `/srv/sijaku`.
2. Install Bun `1.4.0`.
3. Run `bun install --frozen-lockfile` from the repository root.
4. Copy the relevant `.env.example` file to `.env` for each service you run.
5. Build the monorepo with `bun run build`.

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

## Start services with systemd

The `deploy/systemd/` directory contains baseline unit files for the API, web,
and worker services. They assume:

- a `sijaku` user and group
- the repository lives at `/srv/sijaku`
- each service has a local `.env` file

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
