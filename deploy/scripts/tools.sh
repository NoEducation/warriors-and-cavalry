#!/usr/bin/env bash
# Applies the technical tools on the VM: Caddy (its image in compose.yaml, its Caddyfile) and the Aspire Dashboard.
# Run from its copy, <DEPLOY_DIR>/scripts/tools.sh. GitHub Actions runs it over SSH (tools.yml) with the settings on
# standard input as NAME=value lines (lib.sh). The app services keep the tags they run.
#
#   tools.sh [--force]
#
# A changed Caddyfile is only reloaded, which keeps running matches. A new Caddy image recreates Caddy, which cuts them,
# so that drains first (lib.sh), unless --force. Exit 0 on a finished run, 1 otherwise.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

force=false
case "$*" in
  "") ;;
  --force) force=true ;;
  *) echo "usage: tools.sh [--force]   (settings as NAME=value lines on standard input)" >&2; exit 1 ;;
esac

read_settings

# 1. The app's running tags, which compose needs to read compose.yaml.
read_running_tags
for service in "${app_services[@]}"; do
  [[ -n "${running[$service]}" ]] || { echo "tools: $service is not running: deploy the app first" >&2; exit 1; }
done

# 2. Pull the tools' images (those already here are not pulled again); make sure Postgres, Caddy and the dashboard run.
echo "tools: pulling caddy dashboard"
docker compose pull --policy missing --quiet caddy dashboard
docker compose up -d --no-deps --no-recreate --wait postgres
docker compose up -d --no-deps --no-recreate caddy dashboard

# 3. Drain only if Caddy would be recreated. The plan is captured, then matched: a pipe into `grep -q` could end compose
# early (SIGPIPE) and, under pipefail, read as "no recreate". A failed dry-run stops the run rather than skip the drain.
plan="$(docker compose up --dry-run -d --no-deps caddy 2>&1)" \
  || { echo "tools: the dry-run of Caddy failed; nothing changed: $plan" >&2; exit 1; }
if [[ "$plan" == *Recreate* ]]; then
  drain "$force"
else
  echo "tools: Caddy stays, nothing to drain"
fi

# 4. Recreate what changed, then health, the Caddyfile (a reload), take players again.
docker compose up -d --no-deps caddy dashboard
finish
echo "tools: done"
