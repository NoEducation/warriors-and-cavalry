#!/usr/bin/env bash
# Rehearses deploy.sh and tools.sh against a throwaway copy laid out like /opt/wac on the VM, from local images
# wac/{game,server,migrate}:<tag> (labelled wac.protocol, as the checks build them). The settings come on standard
# input as the deploy pipeline sends them, from a file outside the deploy directory, with Windows line endings and a
# database password full of characters a shell or a parser could mangle:
#   1. a first deploy naming only one service is refused and starts nothing;
#   2. the first deploy, both services, succeeds;
#   3. a deploy while a match runs gives up after the wait, resumes, and every container is still the same one;
#   4. a deploy whose SSH session goes away mid-drain (cancelled run, dropped connection) stops and resumes;
#   5. `tools` with only the Caddyfile changed reloads Caddy without draining; the match keeps running;
#   6. once the match ends, the deploy succeeds;
#   7. --resume, with nothing on standard input, leaves drain mode;
#   8. deploying the game alone leaves the server container alone, and the other way round;
#   9. a server image speaking another protocol than the game is refused before any drain, also with --force;
#  10. an unknown setting is refused by name, its value never printed;
#  11. no file in the deploy directory holds the database password;
#  12. `tools` with a new Caddy image drains first, then recreates Caddy;
#  13. an app deploy applies a changed Caddyfile (a reload), so the file on disk never differs from what Caddy runs;
#  14. `tools` whose dry-run of Caddy fails (here: dies of SIGPIPE) never skips the drain silently.
# Usage: bash deploy/scripts/rehearse.sh <tag>   (tag: 7-character short commit)
set -euo pipefail

tag="${1:?usage: rehearse.sh <tag>}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
project=wac-rehearse
dir="$(mktemp -d)"
secrets="$(mktemp -d)"
settings="$secrets/settings"
holder=""
holder_log="$secrets/holder.log"
other=fffffff

cleanup() {
  [[ -n "$holder" ]] && kill "$holder" 2>/dev/null || true
  docker ps -aq --filter "label=com.docker.compose.project=$project" | xargs -r docker rm -f >/dev/null 2>&1 || true
  docker volume ls -q --filter "label=com.docker.compose.project=$project" | xargs -r docker volume rm >/dev/null 2>&1 || true
  docker network ls -q --filter "label=com.docker.compose.project=$project" | xargs -r docker network rm >/dev/null 2>&1 || true
  docker rmi "wac/server:$other" "wac/migrate:$other" wac/caddy-rehearse:new >/dev/null 2>&1 || true
  rm -rf "$dir" "$secrets"
}
trap cleanup EXIT

cp "$root/deploy/compose.yaml" "$root/deploy/compose.smoke.yaml" "$root/deploy/Caddyfile" "$dir/"
cp -r "$root/deploy/scripts" "$dir/scripts"

password="pa=ss \$HOME 'q\"uote$(head -c 12 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')"
# Writes the settings as the pipeline would send them, with CRLF line endings. $1: DRAIN_SECONDS.
write_settings() {
  printf '%s\r\n' \
    "COMPOSE_PROJECT_NAME=$project" \
    "COMPOSE_FILE=compose.yaml:compose.smoke.yaml" \
    "COMPOSE_PATH_SEPARATOR=:" \
    "SITE_HOST=localhost" \
    "ACME_EMAIL=rehearse@example.com" \
    "IMAGE_REPO=wac" \
    "POSTGRES_PASSWORD=$password" \
    "DASHBOARD_TOKEN=rehearse-token" \
    "ASPNETCORE_ENVIRONMENT=Production" \
    "DRAIN_SECONDS=$1" > "$settings"
}
write_settings 5

deploy() { bash "$dir/scripts/deploy.sh" "$@" < "$settings"; }
tools() { bash "$dir/scripts/tools.sh" "$@" < "$settings"; }
status() { docker exec "$project-game-1" wget -qO- http://server:8081/ops/status; }
id_of() { docker inspect --format '{{.Id}}' "$project-$1-1"; }
ids() { for service in caddy game server postgres dashboard; do id_of "$service"; done; }
check() { echo "rehearse: ok   $1"; }
fail() { echo "rehearse: FAIL $1" >&2; exit 1; }

start_holder() {
  node "$root/game-engine/scripts/smoke-test.mjs" http://localhost:8080 --hold-match > "$holder_log" 2>&1 &
  holder=$!
  for _ in $(seq 1 60); do grep -q MATCH_RUNNING "$holder_log" && break; sleep 1; done
  grep -q MATCH_RUNNING "$holder_log" || { cat "$holder_log" >&2; fail "no match started"; }
}

echo "rehearse: 1. a first deploy naming only one service"
if out="$(deploy "$tag" game 2>&1)"; then fail "a first deploy of the game alone went ahead"; fi
[[ "$out" == *"first deploy"* ]] || fail "no 'first deploy' message: $out"
[[ -z "$(docker ps -aq --filter "label=com.docker.compose.project=$project")" ]] || fail "it started containers"
check "refused, nothing started"

echo "rehearse: 2. first deploy, both services"
deploy "$tag" game server || fail "the first deploy failed"
check "first deploy"

echo "rehearse: 3. a running match outlasts the drain wait"
start_holder
before="$(ids)"
if deploy "$tag" game server; then fail "the deploy went ahead while a match ran"; fi
after="$(status)"
[[ "$after" == *'"draining":false'* && "$after" == *'"runningMatches":1'* ]] || fail "after the timeout: $after"
[[ "$(ids)" == "$before" ]] || fail "a container was replaced although the deploy gave up"
check "timed out, resumed, match and containers kept ($after)"

echo "rehearse: 4. a deploy whose SSH session goes away mid-drain stops within a poll and resumes"
write_settings 120
mkfifo "$secrets/session"
bash "$dir/scripts/deploy.sh" "$tag" game server < "$settings" > "$secrets/session" 2>&1 &
deployer=$!
# The "SSH session": reads until the drain starts, then goes away, as a cancelled run or a dropped connection does.
while read -r line; do [[ "$line" == *"draining, waiting"* ]] && break; done < "$secrets/session"
for _ in $(seq 1 15); do kill -0 "$deployer" 2>/dev/null || break; sleep 1; done
kill -0 "$deployer" 2>/dev/null && { kill "$deployer"; fail "deploy.sh kept waiting after its session went away"; }
wait "$deployer" 2>/dev/null || true
after="$(status)"
[[ "$after" == *'"draining":false'* ]] || fail "after the session went away: $after"
check "stopped and resumed after the session went away ($after)"

echo "rehearse: 5. tools with only the Caddyfile changed: a reload, no drain"
printf '\n# rehearsal: a changed Caddyfile\n' >> "$dir/Caddyfile"
caddy_before="$(id_of caddy)"
out="$(tools 2>&1)" || { echo "$out" >&2; fail "tools failed"; }
[[ "$out" != *"draining"* ]] || fail "tools drained for a Caddyfile change: $out"
[[ "$(id_of caddy)" == "$caddy_before" ]] || fail "tools recreated Caddy for a Caddyfile change"
after="$(status)"
[[ "$after" == *'"runningMatches":1'* ]] || fail "the match did not survive tools: $after"
check "reloaded, match kept ($after)"
write_settings 5

echo "rehearse: 6. the match ends, the deploy goes ahead"
kill "$holder"
wait "$holder" 2>/dev/null || true
holder=""
deploy "$tag" game server || fail "the deploy failed after the match ended"
check "deployed after the match"

echo "rehearse: 7. --resume, with nothing on standard input, leaves drain mode"
docker exec "$project-game-1" wget -qO- --post-data= http://server:8081/ops/drain >/dev/null
COMPOSE_PROJECT_NAME=$project bash "$dir/scripts/deploy.sh" --resume < /dev/null >/dev/null
after="$(status)"
[[ "$after" == *'"draining":false'* ]] || fail "after --resume: $after"
check "resumed ($after)"

echo "rehearse: 8. one service at a time"
server_before="$(id_of server)"; game_before="$(id_of game)"
deploy "$tag" game >/dev/null || fail "the game-only deploy failed"
[[ "$(id_of server)" == "$server_before" ]] || fail "the game-only deploy replaced the server"
[[ "$(id_of game)" != "$game_before" ]] || fail "the game-only deploy did not replace the game"
game_before="$(id_of game)"
deploy "$tag" server >/dev/null || fail "the server-only deploy failed"
[[ "$(id_of game)" == "$game_before" ]] || fail "the server-only deploy replaced the game"
[[ "$(id_of server)" != "$server_before" ]] || fail "the server-only deploy did not replace the server"
check "game alone, then server alone"

echo "rehearse: 9. a server speaking another protocol than the game"
printf 'FROM wac/server:%s\nLABEL wac.protocol=999\n' "$tag" | docker build -q -t "wac/server:$other" - >/dev/null
docker tag "wac/migrate:$tag" "wac/migrate:$other"
before="$(ids)"
if out="$(deploy --force "$other" server 2>&1)"; then fail "a protocol mismatch went ahead"; fi
[[ "$out" == *"999"* && "$out" == *"protocol"* ]] || fail "the refusal does not name both protocols: $out"
[[ "$out" != *"draining"* ]] || fail "it drained before refusing: $out"
[[ "$(ids)" == "$before" ]] || fail "a container was replaced"
check "refused before any drain, also with --force"

echo "rehearse: 10. an unknown setting"
if out="$( (cat "$settings"; printf 'SNEAKY_SETTING=leaked-value\r\n') | bash "$dir/scripts/deploy.sh" "$tag" game 2>&1)"; then
  fail "an unknown setting was accepted"
fi
[[ "$out" == *"SNEAKY_SETTING"* && "$out" != *"leaked-value"* ]] || fail "unknown setting: $out"
check "refused by name, value not printed"

echo "rehearse: 11. the database password is in no file of the deploy directory"
if grep -rlF -- "$password" "$dir"; then fail "a file holds the password"; fi
check "no file holds it"

echo "rehearse: 12. tools with a new Caddy image drains first"
docker tag caddy:2.11-alpine wac/caddy-rehearse:new
sed -i 's|image: caddy:2.11-alpine|image: wac/caddy-rehearse:new|' "$dir/compose.yaml"
caddy_before="$(id_of caddy)"
out="$(tools 2>&1)" || { echo "$out" >&2; fail "tools failed"; }
[[ "$out" == *"draining, waiting"* ]] || fail "tools did not drain for a new Caddy image: $out"
[[ "$(id_of caddy)" != "$caddy_before" ]] || fail "tools did not recreate Caddy"
check "drained, Caddy recreated"

echo "rehearse: 13. an app deploy applies a changed Caddyfile"
# Rewritten in place, as scp does: the Caddyfile is a single-file bind mount, which on Linux keeps pointing at the
# file it was made with; `sed -i` would put a new file at the path and Caddy would never see it.
edited="$(sed 's|reverse_proxy game:80 {|header X-Rehearsal reloaded\n\treverse_proxy game:80 {|' "$dir/Caddyfile")"
printf '%s\n' "$edited" > "$dir/Caddyfile"
grep -q X-Rehearsal "$dir/Caddyfile" || fail "the rehearsal could not edit the Caddyfile"
deploy "$tag" game >/dev/null || fail "the game deploy failed"
docker exec "$project-caddy-1" wget -qO- http://127.0.0.1:2019/config/ | grep -q X-Rehearsal \
  || fail "Caddy does not run the Caddyfile on disk after an app deploy"
check "Caddy runs the Caddyfile on disk"

echo "rehearse: 14. tools whose Caddy dry-run fails"
# A docker that answers the dry-run with "Recreate" and then dies as a closed pipe would kill it; everything else is
# the real docker.
real_docker="$(command -v docker)"
mkdir -p "$secrets/bin"
cat > "$secrets/bin/docker" <<SHIM
#!/usr/bin/env bash
if [[ " \$* " == *" --dry-run "* ]]; then echo "Container $project-caddy-1 Recreate"; exit 141; fi
exec "$real_docker" "\$@"
SHIM
chmod +x "$secrets/bin/docker"
if out="$(PATH="$secrets/bin:$PATH" tools 2>&1)"; then
  [[ "$out" == *"draining, waiting"* ]] || fail "tools skipped the drain after a failed dry-run: $out"
fi
[[ "$out" != *"nothing to drain"* ]] || fail "tools took a failed dry-run for 'Caddy stays': $out"
check "no silent skip of the drain"
echo "rehearse: passed"
