#!/usr/bin/env bash
set -Eeuo pipefail

DEPLOY_DIR="${SIJAKU_DEPLOY_DIR:-/opt/sijaku}"
BACKUP_DIR="${SIJAKU_BACKUP_DIR:-/var/backups/sijaku}"
COMPOSE_FILE="${DEPLOY_DIR}/compose.production.yml"
ENV_FILE="${DEPLOY_DIR}/production.env"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="${BACKUP_DIR}/sijaku-${TIMESTAMP}.sql.gz"

install -d -m 700 "${BACKUP_DIR}"

docker compose \
  --project-name sijaku-prod \
  --env-file "${ENV_FILE}" \
  --file "${COMPOSE_FILE}" \
  exec --no-TTY mysql sh -c \
  'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --events --triggers --hex-blob --default-character-set=utf8mb4 --databases "$MYSQL_DATABASE"' \
  | gzip --best >"${TARGET}"

gzip --test "${TARGET}"
chmod 600 "${TARGET}"
find "${BACKUP_DIR}" -type f -name 'sijaku-*.sql.gz' -mtime +14 -delete
echo "Created ${TARGET}"
