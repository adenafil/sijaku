#!/usr/bin/env bash
set -euo pipefail

cd /app

node packages/database/node_modules/prisma/build/index.js migrate deploy \
  --schema=packages/database/prisma/schema.prisma

exec node apps/api/dist/src/main
