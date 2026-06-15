# Coolify deployment

This guide shows how to deploy SIJAKU to Coolify from this monorepo with one
repository and five services. It keeps the browser app, API, and worker as
separate application services, while MySQL and Redis stay internal to the same
Coolify project.

## Service layout

Use a split-domain layout so the web app and API have different public hosts.
That matches the current runtime configuration in `apps/web` and `apps/api`,
including Socket.IO and Better Auth cookie handling.

- `web`: public app on `app.<domain>`
- `api`: public API on `api.<domain>`
- `worker`: private BullMQ worker with no ingress
- `mysql`: internal MySQL 8 service with persistent storage
- `redis`: internal Redis service with a password

## Application services

Create three Docker-based application services from the same repository. Use
the repository root as the build context for every service.

| Service | Dockerfile path | Container port | Public domain | Health check |
| --- | --- | --- | --- | --- |
| `web` | `deploy/coolify/Dockerfile.web` | `3001` | `app.<domain>` | `/` |
| `api` | `deploy/coolify/Dockerfile.api` | `3000` | `api.<domain>` | `/health` |
| `worker` | `deploy/coolify/Dockerfile.worker` | none | none | process only |

The worker does not expose an HTTP port. Let Coolify manage it with restart
policy and process health instead of an HTTP probe.

## Data services

Create two internal data services in the same Coolify project before you deploy
the applications.

- `mysql`: MySQL 8 with a persistent volume and an initial database named
  `sijaku`
- `redis`: Redis with a password; persistent volume is optional

Use Coolify's internal service names so the app containers can reach them as
`mysql` and `redis` on the private network.

## Environment variables

Set production variables explicitly for each service. The values below match
the runtime env readers currently used in `apps/web`, `apps/api`, and
`apps/worker`.

### Web service

Configure the web service with the public app URL and the API origin that the
browser and server-side TanStack Start handlers use.

```env
NODE_ENV=production
PORT=3001
WEB_PUBLIC_URL=https://app.<domain>
API_INTERNAL_URL=http://api:3000
API_URL=http://api:3000
VITE_API_URL=https://api.<domain>
VITE_WS_URL=https://api.<domain>
```

### API service

Configure the API service with the internal MySQL and Redis hostnames, then set
public URL and auth values for the split-domain deployment.

```env
NODE_ENV=production
PORT=3000
DATABASE_URL=mysql://<user>:<pass>@mysql:3306/sijaku
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=<redis-password>
BETTER_AUTH_SECRET=<32+ chars>
BETTER_AUTH_URL=https://api.<domain>
API_PUBLIC_URL=https://api.<domain>
WEB_PUBLIC_URL=https://app.<domain>
CORS_ORIGINS=https://app.<domain>
TRUSTED_ORIGINS=https://api.<domain>,https://app.<domain>
COOKIE_SECURE=true
```

### Worker service

Configure the worker with the same database and Redis targets as the API. Leave
the heartbeat URL empty unless you actively consume it elsewhere.

```env
NODE_ENV=production
DATABASE_URL=mysql://<user>:<pass>@mysql:3306/sijaku
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=<redis-password>
WORKER_HEARTBEAT_URL=
```

## First deployment order

Bring the stack up in a fixed order so Prisma migrations run before the worker
starts consuming jobs.

1. Start `mysql` and `redis`.
2. Deploy `api` and wait for the container to complete `prisma migrate deploy`.
3. Deploy `worker`.
4. Deploy `web`.
5. Point DNS for `app.<domain>` and `api.<domain>` to the Coolify host.

## Runtime behavior

These Dockerfiles are intentionally conservative for the first Coolify deploy.
They build directly from the root workspace and avoid `turbo prune` so the
runtime keeps the workspace layout Bun already builds successfully on June 15,
2026.

On June 15, 2026, the stable `oven/bun:1` image still resolved to Bun
`1.3.14`, which cannot parse this repository's `bun.lock` with
`lockfileVersion: 2`. The Bun-based stages therefore use `oven/bun:canary` so
`bun install --frozen-lockfile` can run without rewriting dependencies during
the build.

The Prisma generate step uses `bun run --cwd packages/database db:generate`.
The older `bun --cwd packages/database run db:generate` form prints Bun help
instead of running `prisma generate` on Bun 1.4, which leaves Prisma Client
missing in a clean container build.

- `web` builds `@sijaku/web` and runs `bun .output/server/index.mjs`
- `api` runs `prisma migrate deploy` before `node apps/api/dist/src/main`
- `api` uses a Playwright Debian image so Chromium-based PDF export keeps
  working in the container
- `worker` keeps `apps/worker/src` in the runtime image and starts with
  `bun src/worker.ts`

## Verification checklist

After the services are healthy in Coolify, verify the production behavior from
outside and inside the app.

1. Open `https://api.<domain>/health` and confirm it returns `200`.
2. Open `https://api.<domain>/api/docs` and confirm Swagger loads.
3. Open `https://app.<domain>` and confirm SSR renders without startup errors.
4. Sign in from the web app and confirm the auth cookie is marked secure.
5. Confirm the browser connects to Socket.IO on `https://api.<domain>`.
6. Run one optimization job and confirm the worker consumes the BullMQ queue.
7. Export one PDF from the API to verify Playwright Chromium works in the
   container.
8. Confirm `prisma migrate deploy` completed and all tables from
   `packages/database/prisma/migrations` exist in MySQL.

## Troubleshooting notes

If the web app loads but live optimization updates fail, check `VITE_WS_URL`
first. In this split-domain setup, it must point to `https://api.<domain>` so
the browser does not try to open Socket.IO on the web host.

If the API container starts but PDF export fails, verify that the service uses
`deploy/coolify/Dockerfile.api`. That image is the only one of the three that
includes the Playwright runtime base.
