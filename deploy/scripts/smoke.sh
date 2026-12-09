#!/usr/bin/env bash
# Runs the production stack from local images wac/{game,server,migrate}:<tag> (built beforehand) as project
# wac-smoke, checks it through nginx with game-engine/scripts/smoke-test.mjs, checks that the Aspire Dashboard answers
# and has received the server's telemetry, replaces the server container with one at a new address and checks again
# (nginx must find it, as on every deploy), then tears everything down.   Usage: bash deploy/scripts/smoke.sh <tag>
set -euo pipefail

tag="${1:?usage: smoke.sh <tag>}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
env_file="$(mktemp)"
compose=(docker compose -p wac-smoke -f "$root/deploy/compose.yaml" -f "$root/deploy/compose.smoke.yaml" --env-file "$env_file")

cleanup() {
  docker rm -f wac-smoke-ipblock >/dev/null 2>&1 || true
  "${compose[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  rm -f "$env_file"
}
trap cleanup EXIT

dashboard_token="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')"
cat > "$env_file" <<ENV
COMPOSE_PROJECT_NAME=wac-smoke
IMAGE_REPO=wac
GAME_TAG=$tag
SERVER_TAG=$tag
SITE_HOST=localhost
ACME_EMAIL=smoke@example.com
POSTGRES_PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')
DASHBOARD_TOKEN=$dashboard_token
ASPNETCORE_ENVIRONMENT=Production
ENV

smoke() { node "$root/game-engine/scripts/smoke-test.mjs" http://localhost:8080; }

# Waits up to 90 s for the stack to pass, then runs the checks once more with their output shown.
wait_for_stack() {
  for _ in $(seq 1 45); do
    if smoke >/dev/null 2>&1; then smoke; return 0; fi
    sleep 2
  done
  "${compose[@]}" ps
  "${compose[@]}" logs --tail 40 server migrate game
  smoke
}

# Asks the dashboard's telemetry API (from inside the stack, with the token as its API key) which services it has
# heard from.
telemetry_resources() {
  "${compose[@]}" exec -T game wget -qO- --header "x-api-key: $dashboard_token"     http://dashboard:18888/api/telemetry/resources 2>/dev/null || true
}

# The server exports every few seconds; waits up to 60 s for its first batch to reach the dashboard.
wait_for_telemetry() {
  for _ in $(seq 1 30); do
    if [[ "$(telemetry_resources)" == *'"server'* ]]; then
      echo "smoke: the dashboard has the server's telemetry"
      return 0
    fi
    sleep 2
  done
  echo "smoke: the dashboard has no telemetry from the server: $(telemetry_resources)" >&2
  "${compose[@]}" logs --tail 40 dashboard server >&2
  return 1
}

"${compose[@]}" up -d
wait_for_stack
wait_for_telemetry
echo "smoke: replacing the server container at a new address"
"${compose[@]}" rm --stop --force server
# Something else takes the old server's address, so the new server surely gets another one.
docker run -d --name wac-smoke-ipblock --network wac-smoke_internal "wac/game:$tag" >/dev/null
"${compose[@]}" up -d --no-deps server
wait_for_stack
echo "smoke: passed"
