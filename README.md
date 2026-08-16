# SIJAKU monorepo

This repository is the Bun + Turborepo monorepo for SIJAKU. If you are
onboarding locally, start here: install the pinned Bun version, configure the
workspace env files, make sure MySQL and Redis are running, run the database
commands from `packages/database`, and start the apps from the repo root.

The main workspaces are `@sijaku/web`, `@sijaku/api`, `@sijaku/worker`, and
`@sijaku/database`. The frontend talks to the API over HTTP and WebSocket. The
worker is not a UI-facing service; it shares the MySQL database and the
Redis-backed job infrastructure with the API.

## Workspace overview

This monorepo keeps application code under `apps/` and shared packages under
`packages/`.

```text
sijaku/
|- apps/
|  |- api/
|  |- web/
|  `- worker/
|- packages/
|  |- database/
|  |- eslint-config/
|  `- typescript-config/
|- package.json
|- turbo.json
`- README.md
```

- `apps/api` (`@sijaku/api`): NestJS HTTP and WebSocket API.
- `apps/web` (`@sijaku/web`): TanStack Start frontend for the SIJAKU web app.
- `apps/worker` (`@sijaku/worker`): Bun worker that runs background
  optimization jobs.
- `packages/database` (`@sijaku/database`): Prisma schema, generated client,
  seed scripts, and shared database utilities.
- `packages/eslint-config` (`@sijaku/eslint-config`): Shared ESLint presets for
  the workspace.
- `packages/typescript-config` (`@sijaku/typescript-config`): Shared
  TypeScript config presets for the workspace.

## Local requirements

You need a few local dependencies before you can run the monorepo.

- Bun `1.4.0`. The root `package.json` pins `packageManager` to `bun@1.4.0`.
- MySQL, reachable through the `DATABASE_URL` values in the env files.
- Redis, reachable through the `REDIS_HOST`, `REDIS_PORT`, and optional
  `REDIS_PASSWORD` values in the API and worker env files.

Redis is required for the optimization and monitoring flows. The worker uses
MySQL and Redis directly, and it does not expose a standalone UI-facing
service.

## Run the production-style stack locally with Docker

Use Docker Compose when you want to test the built applications together with
MySQL and Redis before deploying them to a server. The Docker build uses the
`oven/bun:canary-debian` image tag.

1. Make sure Docker Desktop is running and available from your WSL shell.

   ```bash
   docker info
   docker compose version
   ```

2. Optional: Copy the local override file if you need to change ports,
   passwords, or public URLs.

   ```bash
   cp deploy/docker/local.env.example deploy/docker/local.env
   ```

3. Build and start the stack from the repository root.

   ```bash
   docker compose -f compose.local.yml up -d --build
   ```

   If you created `deploy/docker/local.env`, load it explicitly:

   ```bash
   docker compose --env-file deploy/docker/local.env \
     -f compose.local.yml up -d --build
   ```

   Compose waits for MySQL and Redis, applies pending Prisma migrations, starts
   the API and worker, and then starts the web application.

4. Seed the local database with the bundled academic data.

   ```bash
   docker compose -f compose.local.yml --profile seed run --rm seed
   ```

5. Create the local administrator account once the API is healthy. Choose a
   unique password with at least 12 characters and do not commit it to the
   repository.

   ```bash
   docker compose -f compose.local.yml exec \
     -e SIJAKU_ADMIN_NAME="Administrator Akademik" \
     -e SIJAKU_ADMIN_EMAIL="admin@example.edu" \
     -e SIJAKU_ADMIN_PASSWORD="a-strong-password-at-least-12-chars" \
     api node apps/api/dist/src/cli/create-admin.js
   ```

6. Open `http://localhost:3001` and sign in with the account you created.

7. Check container status or follow application logs when troubleshooting.

   ```bash
   docker compose -f compose.local.yml ps -a
   docker compose -f compose.local.yml logs -f api worker web
   ```

8. Stop the stack when you finish testing.

   ```bash
   docker compose -f compose.local.yml down
   ```

The `down` command keeps the named MySQL and Redis volumes, so your local data
is available the next time you start the stack. The API is available at
`http://localhost:3000`, the health endpoint is available at
`http://localhost:3000/health`, and the web application is available at
`http://localhost:3001`.

For the production migration from systemd to Docker Compose, follow the
[production deployment runbook](deploy/docker/production-deployment.md). The
production stack keeps Nginx on the host and binds the API and web containers
to loopback addresses only.

## Bootstrap a local environment

Use this flow when you set up the repository for local development.

1. Install Bun and make sure you are using version `1.4.0`.

   ```bash
   curl -fsSL https://bun.sh/install | bash
   bun --version
   ```

   If `bun --version` does not report `1.4.0`, switch to the version pinned by
   the root workspace before you continue.

2. Install dependencies from the repository root.

   ```bash
   bun install
   ```

3. Copy the example env files.

   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   cp apps/worker/.env.example apps/worker/.env
   cp packages/database/.env.example packages/database/.env
   ```

4. Update the copied env files with values for your machine.

5. Start MySQL and Redis locally.

6. Run the database commands from `packages/database`.

   ```bash
   cd packages/database
   bun run db:generate
   bun run db:migrate
   ```

7. Return to the repository root and start the apps with Turbo.

   ```bash
   cd ../..
   bun run dev
   ```

The root workspace does not define `db:migrate` or other database scripts.
Run Prisma-related commands from `packages/database`.

## Runtime map

These values come from the current scripts and env examples in the repo.

- API default port: `3000` from `apps/api/.env.example`.
- Swagger docs: `http://localhost:3000/api/docs` when the API is running.
- Web dev server port: `5173` from the `apps/web` `dev` script.
- Web production env example port: `3001` from `apps/web/.env.example`.
- Web API origins in local development default to `http://localhost:3000`.
- WebSocket traffic goes through the API host, not a separate worker service.

## Run the monorepo

Start from the repository root unless a command explicitly says otherwise.

### Run all apps

Use the root Turbo scripts when you want the normal developer workflow.

```bash
bun run dev
```

### Run one workspace

Use filtered Turbo commands when you only want one package.

```bash
bunx turbo run dev --filter=@sijaku/web
bunx turbo run dev --filter=@sijaku/api
bunx turbo run dev --filter=@sijaku/worker
```

## Common commands

These root scripts exist today in the workspace `package.json`.

```bash
bun run dev
bun run build
bun run lint
bun run lint:fix
bun run test
bun run test:integration
bun run test:e2e
bun run typecheck
bun run boundaries
bun run check:monorepo
bun run clean
bun run format
```

Use filtered Turbo runs for workspace-specific tasks. For example:

```bash
bunx turbo run build --filter=@sijaku/api
bunx turbo run lint --filter=@sijaku/web
bunx turbo run test --filter=@sijaku/worker
bunx turbo run typecheck --filter=@sijaku/database
```

## Database commands

Database lifecycle commands live in `packages/database`.

```bash
cd packages/database
```

```bash
bun run db:generate
bun run db:push
bun run db:migrate
bun run db:deploy
bun run db:status
bun run db:studio
bun run db:seed
```

## Reference points

This README is only the root onboarding entry point. For deeper context, use
the workspace directories and current source code instead of the stale nested
README files.

- API workspace: [`apps/api/`](./apps/api)
- Web workspace: [`apps/web/`](./apps/web)
- Worker workspace: [`apps/worker/`](./apps/worker)
- Database package: [`packages/database/`](./packages/database)

## Next steps

After the initial bootstrap works, run `bun run lint`, `bun run typecheck`, and
`bun run test` from the root before you start a larger change.
