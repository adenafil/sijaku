#!/usr/bin/env bash
set -euo pipefail

cd /app

./node_modules/.bin/prisma migrate deploy \
  --schema=packages/database/prisma/schema.prisma

exec node apps/api/dist/src/main

