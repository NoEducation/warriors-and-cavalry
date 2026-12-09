#!/usr/bin/env bash
# Deploys app services on the VM. Run from its copy, <DEPLOY_DIR>/scripts/deploy.sh. GitHub Actions runs it over SSH
# (deploy.yml) with the settings on standard input as NAME=value lines (lib.sh); there is no settings file.
#
#   deploy.sh [--force] <tag> <service>...   deploy those services (game, server) at that tag, a 7-character short
#                                            commit; every other service keeps the tag its container runs
#   deploy.sh --resume                       leave drain mode by hand (needs no settings; the project is
#                                            COMPOSE_PROJECT_NAME, default wac)
#
# The server's tag also names its migrations image. In order: pull, protocol check (the game and server images that
# will run side by side must carry the same `wac.protocol` label; --force does not skip it), drain (lib.sh), swap
# (migrations to completion, then the server, then the game), health and resume. Exit 0 on a finished run, 1 otherwise.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

usage() {
  echo "usage: deploy.sh [--force] <tag> <service>... | deploy.sh --resume" >&2
  echo "       services: ${app_services[*]}; settings as NAME=value lines on standard input" >&2
  exit 1
}

if [[ "${1:-}" == --resume ]]; then
  [[ $# -eq 1 ]] || usage
  ops resume
  echo
  exit 0
fi

# Arguments.
force=false
[[ "${1:-}" == --force ]] && { force=true; shift; }
(( $# >= 2 )) || usage
tag="$1"
shift
[[ "$tag" =~ ^[0-9a-f]{7}$ ]] || { echo "deploy: the tag must be a 7-character short commit" >&2; usage; }
declare -A wanted=()
for service in "$@"; do
  [[ " ${app_services[*]} " == *" $service "* ]] || { echo "deploy: unknown service $service" >&2; usage; }
  wanted[$service]=1
done

read_settings

# 1. Every service's tag: the one given, else the one its container runs.
read_running_tags
for service in "${!wanted[@]}"; do export "${service^^}_TAG=$tag"; done
for service in "${app_services[@]}"; do
  name="${service^^}_TAG"
  [[ -n "${!name:-}" ]] \
    || { echo "deploy: no $service runs yet: a first deploy names every service (${app_services[*]})" >&2; exit 1; }
done

# 2. Pull what will change, from ghcr.io (images already here are not pulled again).
images=()
for service in "${!wanted[@]}"; do
  # shellcheck disable=SC2207 # images_of prints plain words
  images+=($(images_of "$service"))
done
echo "deploy: pulling ${images[*]}"
docker compose pull --policy missing --quiet "${images[@]}"

# 3. The game and the server that will run side by side must speak one protocol.
protocol_of() {
  local label
  label="$(docker image inspect --format '{{index .Config.Labels "wac.protocol"}}' "$IMAGE_REPO/$1:$2" 2>/dev/null || true)"
  [[ "$label" == "<no value>" ]] && label=""
  echo "$label"
}
game_protocol="$(protocol_of game "$GAME_TAG")"
server_protocol="$(protocol_of server "$SERVER_TAG")"
if [[ -z "$game_protocol" || "$game_protocol" != "$server_protocol" ]]; then
  echo "deploy: the game $GAME_TAG (protocol ${game_protocol:-no wac.protocol label}) and the server $SERVER_TAG" \
    "(protocol ${server_protocol:-no wac.protocol label}) do not speak one protocol; nothing deployed." >&2
  echo "deploy: deploy both services at tags that match (images without the label: deploy both at once)" >&2
  exit 1
fi

# 4. What every deploy relies on: Postgres (healthy), Caddy and the dashboard. Started when missing, never recreated
# here: changing Caddy or the dashboard is tools.sh's job.
docker compose up -d --no-deps --no-recreate --wait postgres
docker compose up -d --no-deps --no-recreate caddy dashboard

# 5. Drain: the swap recreates what carries the matches (the game's nginx holds the WebSockets; the server runs them).
drain "$force"

# 6. Swap only what was asked; --no-deps, so nothing else is recreated even when compose.yaml changed around it.
for service in "${app_services[@]}"; do
  [[ -n "${wanted[$service]:-}" ]] || continue
  if [[ "$service" == server ]]; then
    # The migrations first, to completion: a failed one leaves the old server running.
    docker compose up --no-deps --force-recreate --abort-on-container-exit --exit-code-from migrate migrate
  fi
  docker compose up -d --no-deps --force-recreate "$service"
done

# 7. Health, the Caddyfile, take players again.
finish
for service in "${app_services[@]}"; do
  name="${service^^}_TAG"
  echo "deploy: $service ${running[$service]:-(none)} -> ${!name}"
done
echo "deploy: done"
