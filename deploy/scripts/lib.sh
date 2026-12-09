# Shared by deploy.sh and tools.sh, sourced, never run on its own. Moves to the deploy directory (the one above
# scripts/, where compose.yaml and the Caddyfile are) and gives them: the app services, the settings from standard
# input, the running tags, the server's operations port, the drain and the finish.

cd "$(dirname "${BASH_SOURCE[0]}")/.."
[[ -f compose.yaml ]] || { echo "deploy: compose.yaml must be in $(pwd)" >&2; exit 1; }

# The services built here, in the order a deploy swaps them, each with its own <NAME>_TAG in compose.yaml. A new one:
# add it here and to images_of, give it a compose entry and a checkbox in build.yml and deploy.yml.
app_services=(server game)
# The images one service's tag names.
images_of() {
  case "$1" in
    server) echo server migrate ;;
    *) echo "$1" ;;
  esac
}

project="${COMPOSE_PROJECT_NAME:-wac}"
container() { echo "$project-$1-1"; }

# Calls the server's operations port from inside the stack, with plain docker (no compose values needed): the game
# container has busybox wget; the server image has no HTTP client.
ops() {
  local post=()
  [[ "$1" == status ]] || post=(--post-data=)
  docker exec "$(container game)" wget -qO- "${post[@]}" "http://server:8081/ops/$1"
}

required_settings=(COMPOSE_PROJECT_NAME IMAGE_REPO SITE_HOST ACME_EMAIL POSTGRES_PASSWORD DASHBOARD_TOKEN
  ASPNETCORE_ENVIRONMENT DRAIN_SECONDS)
# Only the rehearsal sends these (deploy/scripts/rehearse.sh), to add compose.smoke.yaml.
optional_settings=(COMPOSE_FILE COMPOSE_PATH_SEPARATOR)

# The settings, from standard input as NAME=value lines: known names only, live for this run, never written down. A
# refusal names the setting, never its value.
read_settings() {
  local line name service
  [[ -t 0 ]] && { echo "deploy: the settings come on standard input (NAME=value lines), not from a terminal" >&2; exit 1; }
  for service in "${app_services[@]}"; do unset "${service^^}_TAG"; done
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    [[ "$line" == *=* ]] || { echo "deploy: a settings line without '='" >&2; exit 1; }
    name="${line%%=*}"
    [[ " ${required_settings[*]} ${optional_settings[*]} " == *" $name "* ]] \
      || { echo "deploy: unknown setting $name" >&2; exit 1; }
    export "$name=${line#*=}"
  done
  for name in "${required_settings[@]}"; do
    [[ -n "${!name:-}" ]] || { echo "deploy: setting $name is missing" >&2; exit 1; }
  done
  [[ "$DRAIN_SECONDS" =~ ^[0-9]+$ ]] || { echo "deploy: DRAIN_SECONDS must be a number of seconds" >&2; exit 1; }
  project="$COMPOSE_PROJECT_NAME"
}

# Every app service's running tag in running[<service>], also exported as <NAME>_TAG for compose; empty when its
# container does not exist.
declare -A running=()
read_running_tags() {
  local service
  for service in "${app_services[@]}"; do
    running[$service]="$(docker inspect --format '{{.Config.Image}}' "$(container "$service")" 2>/dev/null \
      | sed -n 's/.*:\([0-9a-f]\{7\}\)$/\1/p' || true)"
    [[ -n "${running[$service]}" ]] && export "${service^^}_TAG=${running[$service]}"
  done
  return 0
}

# Drains before a swap that would cut running matches: the server stops taking new lobbies and matches, and this
# waits up to DRAIN_SECONDS for running ones to end. Skipped with --force ($1 = true), DRAIN_SECONDS 0 or no server
# running. Matches still running after the wait: resume, change nothing, exit 1.
drain() {
  local force="$1" waited=0 status
  if [[ "$force" == true ]]; then
    echo "deploy: --force, running matches will be cut"
    return
  elif [[ "$DRAIN_SECONDS" == 0 ]]; then
    echo "deploy: DRAIN_SECONDS is 0, no wait"
    return
  elif [[ "$(docker inspect --format '{{.State.Running}}' "$(container server)" 2>/dev/null || true)" != true ]]; then
    echo "deploy: no server running yet, nothing to drain"
    return
  fi
  # Resume on any way out before the swap: a failure, a timeout, Ctrl-C, or the SSH session going away (a cancelled
  # run or a dropped connection: the next progress line then fails to write, SIGPIPE). Set before the drain call, so a
  # drain that reached the server but answered badly is undone too. finish clears it.
  trap 'trap "" PIPE; ops resume >/dev/null 2>&1 || true' EXIT
  trap 'exit 1' INT TERM HUP PIPE
  ops drain >/dev/null
  echo "deploy: draining, waiting up to $DRAIN_SECONDS s for running matches to end"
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
}

# After the swap: waits for the server to be healthy, applies the Caddyfile, and makes sure the server takes players
# (one left unchanged by the swap would still be draining; a new one never is). Exits 1 if it never gets healthy.
finish() {
  for _ in $(seq 1 60); do
    if [[ "$(docker exec "$(container game)" wget -qO- http://server:8080/health 2>/dev/null || true)" == *Healthy* ]]; then
      # Every run copies the Caddyfile, so every run applies it: the file on disk never differs from what Caddy runs
      # (a later restart would otherwise apply it unseen). Open connections stay (stream_close_delay).
      # MSYS_NO_PATHCONV keeps the container path as it is under Git Bash on Windows (the rehearsal); no effect on Linux.
      MSYS_NO_PATHCONV=1 docker exec "$(container caddy)" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
      ops resume >/dev/null
      trap - EXIT INT TERM HUP PIPE
      return
    fi
    sleep 2
  done
  echo "deploy: the server did not report healthy within 120 s" >&2
  docker compose ps >&2
  docker compose logs --tail 40 migrate server >&2
  exit 1
}
