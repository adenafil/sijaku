#!/bin/sh
set -eu

template_path="/etc/nginx/templates/sijaku.conf.template"
config_path="/etc/nginx/conf.d/default.conf"

require_env() {
  var_name="$1"
  eval "var_value=\${$var_name:-}"
  if [ -z "$var_value" ]; then
    echo "$var_name must be set" >&2
    exit 1
  fi
}

ensure_cert() {
  domain="$1"
  cert_dir="/etc/letsencrypt/live/$domain"
  fullchain="$cert_dir/fullchain.pem"
  privkey="$cert_dir/privkey.pem"

  mkdir -p "$cert_dir"

  if [ -f "$fullchain" ] && [ -f "$privkey" ]; then
    return 0
  fi

  openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
    -subj "/CN=$domain" \
    -keyout "$privkey" \
    -out "$fullchain" >/dev/null 2>&1
}

require_env APP_DOMAIN
require_env API_DOMAIN

mkdir -p /var/www/certbot
ensure_cert "$APP_DOMAIN"
ensure_cert "$API_DOMAIN"

envsubst '${APP_DOMAIN} ${API_DOMAIN}' < "$template_path" > "$config_path"

exec nginx -g 'daemon off;'

