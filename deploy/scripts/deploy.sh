#!/usr/bin/env bash
# Deploys one environment on the VM, from its directory's copy (/opt/wac/<env>/scripts/deploy.sh); it works in the
# directory above it, where compose.yaml and .env are.
#
#   deploy.sh <prod|test> <tag> [--force]   pull the images of <tag> (7-character short commit), drain, swap, check
#   deploy.sh <prod|test> --resume          leave drain mode by hand (after an SSH session was lost mid-drain)
#
# Drain: unless --force, DRAIN_SECONDS is 0 or no server runs yet, the server stops taking new lobbies and matches and
# the script waits up to DRAIN_SECONDS for running matches to end. If they do not, it resumes, swaps nothing and
# exits 1. Any failure or interruption before the swap resumes too. Exit 0 on a finished deploy, 1 otherwise.
set -euo pipefail

usage() {
  echo "usage: deploy.sh <prod|test> <tag> [--force] | deploy.sh <prod|test> --resume" >&2
  exit 1
}

env_name="${1:-}"
[[ "$env_name" == prod || "$env_name" == test ]] || usage
cd "$(dirname "$0")/.."
[[ -f compose.yaml && -f .env ]] || { echo "deploy: compose.yaml and .env must be in $(pwd)" >&2; exit 1; }

# A value from .env (the last line that sets it).
setting() { sed -n "s/^$1=//p" .env | tail -n 1 | tr -d '\r'; }

# Calls the server's operations port from inside the stack: the game container has busybox wget; the server image
# has no HTTP client.
ops() {
  local post=()
  [[ "$1" == status ]] || post=(--post-data=)
  docker compose exec -T game wget -qO- "${post[@]}" "http://server:8081/ops/$1"
}

if [[ "${2:-}" == --resume ]]; then
  ops resume
  echo
  exit 0
fi

# The environment named must be this directory's: a TEST game image (dev aids on) must never land on PROD.
project="$(setting COMPOSE_PROJECT_NAME)"
[[ "$project" == "wac-$env_name" ]] || { echo "deploy: this directory's stack is '$project', not wac-$env_name" >&2; exit 1; }

tag="${2:-}"
[[ "$tag" =~ ^[0-9a-f]{7}$ ]] || usage
force=false
case "${3:-}" in
  "") ;;
  --force) force=true ;;
  *) usage ;;
esac
game_tag="$tag"
[[ "$env_name" == test ]] && game_tag="$tag-test"
drain_seconds="$(setting DRAIN_SECONDS)"
drain_seconds="${drain_seconds:-0}"

# 1. Pull the new images, under a copy of .env that names them.
next_env="$(mktemp .env.next.XXXXXX)"
trap 'rm -f "$next_env"' EXIT
grep -v -e '^IMAGE_TAG=' -e '^GAME_TAG=' .env > "$next_env" || true
printf 'IMAGE_TAG=%s\nGAME_TAG=%s\n' "$tag" "$game_tag" >> "$next_env"
echo "deploy: pulling $tag"
docker compose --env-file "$next_env" pull --policy missing --quiet

# 2. Drain, so no running match is cut.
server_running=false
docker compose ps --status running --services | grep -qx server && server_running=true
if [[ "$force" == true ]]; then
  echo "deploy: --force, running matches will be cut"
elif [[ "$drain_seconds" == 0 ]]; then
  echo "deploy: no drain wait for $env_name"
elif [[ "$server_running" == false ]]; then
  echo "deploy: no server running yet, nothing to drain"
else
  # Resume on any way out before the swap: a failure, a timeout, Ctrl-C, or the SSH session going away (a cancelled
  # run or a dropped connection: the next progress line then fails to write, SIGPIPE). Set before the drain call, so a
  # drain that reached the server but answered badly is undone too.
  trap 'trap "" PIPE; ops resume >/dev/null 2>&1 || true; rm -f "$next_env"' EXIT
  trap 'exit 1' INT TERM HUP PIPE
  ops drain >/dev/null
  echo "deploy: draining, waiting up to $drain_seconds s for running matches to end"
  waited=0
  # Ask after a beat, not at once: a match starting as the drain lands is counted only once it is made.
  while true; do
    sleep 5
    waited=$((waited + 5))
    status="$(ops status)"
    [[ "$status" == *'"runningMatches":0'* ]] && break
    if (( waited >= drain_seconds )); then
      echo "deploy: matches still running after $waited s; resumed, nothing deployed ($status)" >&2
      exit 1
    fi
    # One line per poll: keeps the SSH session busy, and notices at once when nobody reads any more.
    echo "deploy: still draining after $waited s ($status)"
  done
  echo "deploy: no match running after $waited s"
fi

# 3. Swap: the new tags go into .env, migrate runs, then the new server.
cp "$next_env" .env
docker compose up -d --remove-orphans

# 4. Wait for the server to be healthy, then make sure it takes players (a server left unchanged by the swap would
# still be draining; a new one never is).
for _ in $(seq 1 60); do
  if [[ "$(docker compose exec -T game wget -qO- http://server:8080/health 2>/dev/null || true)" == *Healthy* ]]; then
    ops resume >/dev/null
    trap - INT TERM HUP PIPE
    trap 'rm -f "$next_env"' EXIT
    echo "deploy: deployed $env_name $tag"
    exit 0
  fi
  sleep 2
done
echo "deploy: the server did not report healthy within 120 s" >&2
docker compose ps >&2
docker compose logs --tail 40 migrate server >&2
exit 1
