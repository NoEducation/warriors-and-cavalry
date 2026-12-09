#!/usr/bin/env bash
# Deploys on the VM. Run from its copy, <DEPLOY_DIR>/scripts/deploy.sh; it works in the directory above it, where
# compose.yaml and the Caddyfile are. GitHub Actions runs it over SSH (deploy.yml, tools.yml); there is no settings
# file: the settings come on standard input as NAME=value lines, live for this run only, and are never written down.
#
#   deploy.sh [--force] game=<tag> [server=<tag>]   deploy those services at those tags (7-character short commits);
#                                                    every other service keeps the tag its container runs
#   deploy.sh [--force] tools                        apply Caddy and the Aspire Dashboard as compose.yaml and the
#                                                    Caddyfile say
#   deploy.sh --resume                               leave drain mode by hand (needs no settings; the project is
#                                                    COMPOSE_PROJECT_NAME, default wac)
#
# The server's tag also names its migrations image. Before anything is swapped, the game and server images that will
# run side by side must carry the same `wac.protocol` label; --force does not skip that.
#
# Drain: an app deploy, or `tools` that would recreate Caddy, drops running matches, so unless --force, DRAIN_SECONDS
# is 0 or no server runs yet, the server stops taking new lobbies and matches and the script waits up to DRAIN_SECONDS
# for running matches to end. If they do not, it resumes, swaps nothing and exits 1. Any failure or interruption
# before the swap resumes too. Exit 0 on a finished run, 1 otherwise.
set -euo pipefail

# The services built here, each with its own <NAME>_TAG in compose.yaml. A new one: add it here and to images_of.
app_services=(game server)
# The images a service's tag names.
images_of() {
  case "$1" in
    server) echo server migrate ;;
    *) echo "$1" ;;
  esac
}

required_settings=(COMPOSE_PROJECT_NAME IMAGE_REPO SITE_HOST ACME_EMAIL POSTGRES_PASSWORD DASHBOARD_TOKEN
  ASPNETCORE_ENVIRONMENT DRAIN_SECONDS)
# Only the rehearsal sends these (deploy/scripts/rehearse.sh), to add compose.smoke.yaml.
optional_settings=(COMPOSE_FILE COMPOSE_PATH_SEPARATOR)

usage() {
  echo "usage: deploy.sh [--force] <service>=<tag>... | deploy.sh [--force] tools | deploy.sh --resume" >&2
  echo "       services: ${app_services[*]}; settings as NAME=value lines on standard input" >&2
  exit 1
}

cd "$(dirname "$0")/.."
[[ -f compose.yaml ]] || { echo "deploy: compose.yaml must be in $(pwd)" >&2; exit 1; }

project="${COMPOSE_PROJECT_NAME:-wac}"
container() { echo "$project-$1-1"; }

# Calls the server's operations port from inside the stack, with plain docker (no compose values needed): the game
# container has busybox wget; the server image has no HTTP client.
ops() {
  local post=()
  [[ "$1" == status ]] || post=(--post-data=)
  docker exec "$(container game)" wget -qO- "${post[@]}" "http://server:8081/ops/$1"
}

if [[ "${1:-}" == --resume ]]; then
  [[ $# -eq 1 ]] || usage
  ops resume
  echo
  exit 0
fi

# Arguments.
force=false
tools=false
declare -A wanted=()
for arg in "$@"; do
  case "$arg" in
    --force) force=true ;;
    tools) tools=true ;;
    *=*)
      service="${arg%%=*}"
      tag="${arg#*=}"
      [[ " ${app_services[*]} " == *" $service "* ]] || { echo "deploy: unknown service $service" >&2; usage; }
      [[ "$tag" =~ ^[0-9a-f]{7}$ ]] || { echo "deploy: $service: the tag must be a 7-character short commit" >&2; usage; }
      wanted[$service]="$tag"
      ;;
    *) usage ;;
  esac
done
if [[ "$tools" == true ]]; then
  (( ${#wanted[@]} == 0 )) || { echo "deploy: tools and service tags are separate runs" >&2; usage; }
else
  (( ${#wanted[@]} > 0 )) || usage
fi

# Settings, from standard input. Known names only; a refusal names the setting, never its value.
[[ -t 0 ]] && { echo "deploy: the settings come on standard input (NAME=value lines), not from a terminal" >&2; exit 1; }
for service in "${app_services[@]}"; do unset "${service^^}_TAG"; done
while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line%$'\r'}"
  [[ -z "$line" || "$line" == \#* ]] && continue
  [[ "$line" == *=* ]] || { echo "deploy: a settings line without '='" >&2; exit 1; }
  name="${line%%=*}"
  if [[ " ${required_settings[*]} ${optional_settings[*]} " == *" $name "* ]]; then
    export "$name=${line#*=}"
  else
    echo "deploy: unknown setting $name" >&2
    exit 1
  fi
done
for name in "${required_settings[@]}"; do
  [[ -n "${!name:-}" ]] || { echo "deploy: setting $name is missing" >&2; exit 1; }
done
[[ "$DRAIN_SECONDS" =~ ^[0-9]+$ ]] || { echo "deploy: DRAIN_SECONDS must be a number of seconds" >&2; exit 1; }
project="$COMPOSE_PROJECT_NAME"

# 1. Every service's tag: the one given, else the one its container runs.
running_tag() {
  docker inspect --format '{{.Config.Image}}' "$(container "$1")" 2>/dev/null \
    | sed -n 's/.*:\([0-9a-f]\{7\}\)$/\1/p' || true
}
declare -A old=() new=()
for service in "${app_services[@]}"; do
  old[$service]="$(running_tag "$service")"
  new[$service]="${wanted[$service]:-${old[$service]}}"
  if [[ -z "${new[$service]}" ]]; then
    if [[ "$tools" == true ]]; then
      echo "deploy: $service is not running: deploy the app first" >&2
    else
      echo "deploy: no $service runs yet: a first deploy must give every service a tag (${app_services[*]/%/=<tag>})" >&2
    fi
    exit 1
  fi
  export "${service^^}_TAG=${new[$service]}"
done

# 2. Pull what will change, from ghcr.io (images already here are not pulled again).
if [[ "$tools" == true ]]; then
  changing=(caddy dashboard)
else
  changing=()
  for service in "${!wanted[@]}"; do
    # shellcheck disable=SC2207 # images_of prints plain words
    changing+=($(images_of "$service"))
  done
fi
echo "deploy: pulling ${changing[*]}"
docker compose pull --policy missing --quiet "${changing[@]}"

# 3. The game and the server that will run side by side must speak one protocol.
if [[ "$tools" == false ]]; then
  protocol_of() {
    local label
    label="$(docker image inspect --format '{{index .Config.Labels "wac.protocol"}}' "$IMAGE_REPO/$1:$2" 2>/dev/null || true)"
    [[ "$label" == "<no value>" ]] && label=""
    echo "$label"
  }
  game_protocol="$(protocol_of game "$GAME_TAG")"
  server_protocol="$(protocol_of server "$SERVER_TAG")"
  if [[ -z "$game_protocol" || -z "$server_protocol" || "$game_protocol" != "$server_protocol" ]]; then
    echo "deploy: the game $GAME_TAG (protocol ${game_protocol:-no wac.protocol label}) and the server $SERVER_TAG" \
      "(protocol ${server_protocol:-no wac.protocol label}) do not speak one protocol; nothing deployed." >&2
    echo "deploy: deploy both services at tags that match (images without the label: deploy both at once)" >&2
    exit 1
  fi
fi

# 4. What every deploy relies on: Postgres (healthy), Caddy and the dashboard. Started when missing, never recreated
# here: changing Caddy or the dashboard is `tools`' job.
docker compose up -d --no-deps --no-recreate --wait postgres
docker compose up -d --no-deps --no-recreate caddy dashboard

# 5. Drain, so no running match is cut: an app deploy recreates what carries the matches (the game's nginx holds the
# WebSockets; the server runs them); `tools` does only when Caddy would be recreated (a reload keeps them).
needs_drain=true
if [[ "$tools" == true ]]; then
  # Captured, then matched: a pipe into `grep -q` could end compose early (SIGPIPE) and, under pipefail, read as "no
  # recreate". A failed dry-run stops the run rather than skip the drain.
  plan="$(docker compose up --dry-run -d --no-deps caddy 2>&1)" \
    || { echo "deploy: the dry-run of Caddy failed; nothing changed: $plan" >&2; exit 1; }
  [[ "$plan" == *Recreate* ]] || needs_drain=false
fi
server_running=false
[[ "$(docker inspect --format '{{.State.Running}}' "$(container server)" 2>/dev/null || true)" == true ]] && server_running=true
if [[ "$needs_drain" == false ]]; then
  echo "deploy: Caddy stays, nothing to drain"
elif [[ "$force" == true ]]; then
  echo "deploy: --force, running matches will be cut"
elif [[ "$DRAIN_SECONDS" == 0 ]]; then
  echo "deploy: DRAIN_SECONDS is 0, no wait"
elif [[ "$server_running" == false ]]; then
  echo "deploy: no server running yet, nothing to drain"
else
  # Resume on any way out before the swap: a failure, a timeout, Ctrl-C, or the SSH session going away (a cancelled
  # run or a dropped connection: the next progress line then fails to write, SIGPIPE). Set before the drain call, so a
  # drain that reached the server but answered badly is undone too.
  trap 'trap "" PIPE; ops resume >/dev/null 2>&1 || true' EXIT
  trap 'exit 1' INT TERM HUP PIPE
  ops drain >/dev/null
  echo "deploy: draining, waiting up to $DRAIN_SECONDS s for running matches to end"
  waited=0
  # Ask after a beat, not at once: a match starting as the drain lands is counted only once it is made.
  while true; do
    sleep 5
    waited=$((waited + 5))
    status="$(ops status)"
    [[ "$status" == *'"runningMatches":0'* ]] && break
    if (( waited >= DRAIN_SECONDS )); then
      echo "deploy: matches still running after $waited s; resumed, nothing deployed ($status)" >&2
      exit 1
    fi
    # One line per poll: keeps the SSH session busy, and notices at once when nobody reads any more.
    echo "deploy: still draining after $waited s ($status)"
  done
  echo "deploy: no match running after $waited s"
fi

# 6. Swap only what was asked; --no-deps, so nothing else is recreated even when compose.yaml changed around it.
if [[ "$tools" == true ]]; then
  docker compose up -d --no-deps caddy dashboard
else
  if [[ -n "${wanted[server]:-}" ]]; then
    # The migrations first, to completion: a failed one leaves the old server running.
    docker compose up --no-deps --force-recreate --abort-on-container-exit --exit-code-from migrate migrate
    docker compose up -d --no-deps --force-recreate server
  fi
  if [[ -n "${wanted[game]:-}" ]]; then
    docker compose up -d --no-deps --force-recreate game
  fi
fi

# 7. Wait for the server to be healthy, then make sure it takes players (a server left unchanged by the swap would
# still be draining; a new one never is).
for _ in $(seq 1 60); do
  if [[ "$(docker exec "$(container game)" wget -qO- http://server:8080/health 2>/dev/null || true)" == *Healthy* ]]; then
    # Every run copies the Caddyfile, so every run applies it: the file on disk never differs from what Caddy runs
    # (a later restart would otherwise apply it unseen). Open connections stay (stream_close_delay). MSYS_NO_PATHCONV
    # keeps the container path as it is under Git Bash on Windows (the rehearsal); it has no effect on Linux.
    MSYS_NO_PATHCONV=1 docker exec "$(container caddy)" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
    ops resume >/dev/null
    trap - EXIT INT TERM HUP PIPE
    for service in "${app_services[@]}"; do
      echo "deploy: $service ${old[$service]:-(none)} -> ${new[$service]}"
    done
    echo "deploy: done"
    exit 0
  fi
  sleep 2
done
echo "deploy: the server did not report healthy within 120 s" >&2
docker compose ps >&2
docker compose logs --tail 40 migrate server >&2
exit 1
