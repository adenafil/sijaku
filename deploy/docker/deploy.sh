#!/usr/bin/env bash
set -Eeuo pipefail

DEPLOY_DIR="${SIJAKU_DEPLOY_DIR:-/opt/sijaku}"
COMPOSE_FILE="${DEPLOY_DIR}/compose.production.yml"
ENV_FILE="${DEPLOY_DIR}/production.env"
LOCK_FILE="${DEPLOY_DIR}/deploy.lock"
RELEASE_FILE="${DEPLOY_DIR}/current-release"
NEW_TAG="${1:-}"

if [[ ! "${NEW_TAG}" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Usage: $0 <40-character-git-sha>" >&2
  exit 2
fi

for file in "${COMPOSE_FILE}" "${ENV_FILE}"; do
  if [[ ! -f "${file}" ]]; then
    echo "Required deployment file is missing: ${file}" >&2
    exit 1
  fi
done

exec 9>"${LOCK_FILE}"
if ! flock -n 9; then
  echo "Another SIJAKU deployment is already running." >&2
  exit 1
fi

compose() {
  IMAGE_TAG="${IMAGE_TAG}" docker compose \
    --project-name sijaku-prod \
    --env-file "${ENV_FILE}" \
    --file "${COMPOSE_FILE}" \
    "$@"
}

wait_for_url() {
  local name="$1"
  local url="$2"
  local attempts="${3:-30}"

  for ((attempt = 1; attempt <= attempts; attempt++)); do
    if curl --fail --silent --show-error --output /dev/null "${url}"; then
      return 0
    fi
    sleep 2
  done

  echo "Timed out waiting for ${name}: ${url}" >&2
  return 1
}

PREVIOUS_TAG=""
if [[ -f "${RELEASE_FILE}" ]]; then
  PREVIOUS_TAG="$(<"${RELEASE_FILE}")"
fi

rollback() {
  local exit_code=$?
  trap - ERR

  echo "Deployment of ${NEW_TAG} failed." >&2
  if [[ "${PREVIOUS_TAG}" =~ ^[0-9a-f]{40}$ ]]; then
    echo "Rolling application containers back to ${PREVIOUS_TAG}." >&2
    IMAGE_TAG="${PREVIOUS_TAG}"
    compose pull api worker web || true
    compose up --detach --no-deps api worker web || true
  else
    echo "No previous release is recorded; automatic rollback is unavailable." >&2
  fi

  compose ps --all >&2 || true
  exit "${exit_code}"
}
trap rollback ERR

IMAGE_TAG="${NEW_TAG}"
export IMAGE_TAG

compose config --quiet
compose pull api worker web migrate
compose up --detach mysql redis
compose up --no-deps migrate
compose up --detach --no-deps api worker
wait_for_url "API" "http://127.0.0.1:3000/health"
compose up --detach --no-deps web
wait_for_url "web" "http://127.0.0.1:3001/"
if [[ "${SIJAKU_ENABLE_PUBLIC_HEALTHCHECK:-false}" == "true" ]]; then
  wait_for_url "public API" "https://api.sijaku.web.id/health"
  wait_for_url "public web" "https://app.sijaku.web.id/"
fi

printf '%s\n' "${NEW_TAG}" >"${RELEASE_FILE}"
compose ps --all
echo "SIJAKU ${NEW_TAG} deployed successfully."
