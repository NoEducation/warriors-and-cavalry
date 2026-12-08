#!/usr/bin/env bash
# Runs the production stack from local images wac/{game,server,migrate}:<tag> (built beforehand) as project
# wac-smoke, checks it through nginx with game-engine/scripts/smoke-test.mjs, replaces the server container with one at a
# new address and checks again (nginx must find it, as on every deploy), then tears everything down.   Usage: bash deploy/scripts/smoke.sh <tag>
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

cat > "$env_file" <<ENV
COMPOSE_PROJECT_NAME=wac-smoke
IMAGE_REPO=wac
IMAGE_TAG=$tag
GAME_TAG=$tag
ASPNETCORE_ENVIRONMENT=Staging
POSTGRES_PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')
EDGE_ALIAS=wac-smoke-game
DRAIN_SECONDS=0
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

"${compose[@]}" up -d
wait_for_stack
echo "smoke: replacing the server container at a new address"
"${compose[@]}" rm --stop --force server
# Something else takes the old server's address, so the new server surely gets another one.
docker run -d --name wac-smoke-ipblock --network wac-smoke_internal "wac/game:$tag" >/dev/null
"${compose[@]}" up -d --no-deps server
wait_for_stack
echo "smoke: passed"
