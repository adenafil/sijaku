# syntax=docker/dockerfile:1.7

ARG BUN_IMAGE_TAG=1.4.0

FROM oven/bun:${BUN_IMAGE_TAG} AS dependencies
WORKDIR /app

ENV CI=true

# Copy workspace manifests first so dependency installation remains cacheable.
COPY package.json bun.lock turbo.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/eslint-config/package.json packages/eslint-config/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json

RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

FROM dependencies AS build

ARG VITE_API_URL=http://localhost:3000
ARG VITE_WS_URL=http://localhost:3000
ARG WEB_PUBLIC_URL=http://localhost:3001

# Prisma generation needs a syntactically valid URL, but no database connection.
ENV DATABASE_URL=mysql://build:build@mysql:3306/build \
    NODE_ENV=production \
    VITE_API_URL=${VITE_API_URL} \
    VITE_WS_URL=${VITE_WS_URL} \
    WEB_PUBLIC_URL=${WEB_PUBLIC_URL}

COPY . .

RUN bun run build

FROM mcr.microsoft.com/playwright:v1.61.0-noble AS api
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

COPY --from=build --chown=pwuser:pwuser /app/node_modules ./node_modules
COPY --from=build --chown=pwuser:pwuser /app/package.json ./package.json
COPY --from=build --chown=pwuser:pwuser /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=pwuser:pwuser /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=pwuser:pwuser /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build --chown=pwuser:pwuser /app/apps/worker/package.json ./apps/worker/package.json
COPY --from=build --chown=pwuser:pwuser /app/apps/worker/dist ./apps/worker/dist
COPY --from=build --chown=pwuser:pwuser /app/apps/worker/node_modules ./apps/worker/node_modules
COPY --from=build --chown=pwuser:pwuser /app/packages/database/package.json ./packages/database/package.json
COPY --from=build --chown=pwuser:pwuser /app/packages/database/dist ./packages/database/dist
COPY --from=build --chown=pwuser:pwuser /app/packages/database/node_modules ./packages/database/node_modules
COPY --from=build --chown=pwuser:pwuser /app/apps/web/public/logo_uisi.png ./apps/web/public/logo_uisi.png

USER pwuser

# Fail image builds when the Playwright package and bundled browser diverge.
RUN node -e "const { chromium } = require('./apps/api/node_modules/playwright'); (async () => { const browser = await chromium.launch({ headless: true }); const page = await browser.newPage(); await page.setContent('<h1>SIJAKU PDF smoke test</h1>'); const pdf = await page.pdf({ format: 'A4' }); await browser.close(); if (pdf.length === 0) process.exit(1) })().catch((error) => { console.error(error); process.exit(1) })"

EXPOSE 3000

CMD ["node", "apps/api/dist/src/main.js"]

FROM oven/bun:${BUN_IMAGE_TAG} AS web
WORKDIR /app/apps/web

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3001

COPY --from=build --chown=bun:bun /app/apps/web/.output ./.output

USER bun
EXPOSE 3001

CMD ["bun", ".output/server/index.mjs"]

FROM oven/bun:${BUN_IMAGE_TAG} AS worker
WORKDIR /app

ENV NODE_ENV=production

COPY --from=build --chown=bun:bun /app/node_modules ./node_modules
COPY --from=build --chown=bun:bun /app/package.json ./package.json
COPY --from=build --chown=bun:bun /app/apps/worker ./apps/worker
COPY --from=build --chown=bun:bun /app/packages/database/package.json ./packages/database/package.json
COPY --from=build --chown=bun:bun /app/packages/database/dist ./packages/database/dist
COPY --from=build --chown=bun:bun /app/packages/database/node_modules ./packages/database/node_modules

USER bun
WORKDIR /app/apps/worker

CMD ["bun", "src/worker.ts"]

FROM build AS migrate

USER bun
WORKDIR /app/packages/database

CMD ["bun", "run", "db:deploy"]
