#!/usr/bin/env bash
# Rehearses deploy.sh against a throwaway environment laid out like /opt/wac/test, from local images
# wac/{game,server,migrate}:<tag> (and wac/game:<tag>-test), with a 5 s drain wait:
#   1. the first deploy, with no server running yet, succeeds;
#   2. a deploy while a match runs gives up after the wait, resumes, and the match is still there;
#   3. a deploy whose SSH session goes away mid-drain (cancelled run, dropped connection) stops and resumes;
#   4. once the match ends, the deploy succeeds;
#   5. --resume leaves drain mode.
# Usage: bash deploy/scripts/rehearse.sh <tag>   (tag: 7-character short commit)
set -euo pipefail

tag="${1:?usage: rehearse.sh <tag>}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
dir="$(mktemp -d)"
holder=""
holder_log="$dir/holder.log"

cleanup() {
  [[ -n "$holder" ]] && kill "$holder" 2>/dev/null || true
  (cd "$dir" && docker compose down -v --remove-orphans >/dev/null 2>&1) || true
  rm -rf "$dir"
}
trap cleanup EXIT

cp "$root/deploy/compose.yaml" "$root/deploy/compose.smoke.yaml" "$dir/"
cp -r "$root/deploy/scripts" "$dir/scripts"
cat > "$dir/.env" <<ENV
COMPOSE_PROJECT_NAME=wac-test
COMPOSE_FILE=compose.yaml:compose.smoke.yaml
COMPOSE_PATH_SEPARATOR=:
IMAGE_REPO=wac
IMAGE_TAG=0000000
GAME_TAG=0000000-test
ASPNETCORE_ENVIRONMENT=Staging
POSTGRES_PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')
EDGE_ALIAS=wac-rehearse-game
DRAIN_SECONDS=5
ENV

deploy() { bash "$dir/scripts/deploy.sh" test "$@"; }
ops() { (cd "$dir" && docker compose exec -T game wget -qO- "$@"); }
status() { ops http://server:8081/ops/status; }
check() { echo "rehearse: ok   $1"; }
fail() { echo "rehearse: FAIL $1" >&2; exit 1; }

echo "rehearse: 1. first deploy, nothing running yet"
deploy "$tag" || fail "the first deploy failed"
check "first deploy"

echo "rehearse: 2. a running match outlasts the drain wait"
node "$root/game-engine/scripts/smoke-test.mjs" http://localhost:8080 --hold-match > "$holder_log" 2>&1 &
holder=$!
for _ in $(seq 1 60); do grep -q MATCH_RUNNING "$holder_log" && break; sleep 1; done
grep -q MATCH_RUNNING "$holder_log" || { cat "$holder_log" >&2; fail "no match started"; }
if deploy "$tag"; then fail "the deploy went ahead while a match ran"; fi
after="$(status)"
[[ "$after" == *'"draining":false'* && "$after" == *'"runningMatches":1'* ]] || fail "after the timeout: $after"
check "timed out, resumed, match kept ($after)"

echo "rehearse: 3. a deploy whose SSH session goes away mid-drain stops within a poll and resumes"
sed -i 's/^DRAIN_SECONDS=.*/DRAIN_SECONDS=120/' "$dir/.env"
mkfifo "$dir/session"
bash "$dir/scripts/deploy.sh" test "$tag" > "$dir/session" 2>&1 &
deployer=$!
# The "SSH session": reads until the drain starts, then goes away, as a cancelled run or a dropped connection does.
while read -r line; do [[ "$line" == *"draining, waiting"* ]] && break; done < "$dir/session"
for _ in $(seq 1 15); do kill -0 "$deployer" 2>/dev/null || break; sleep 1; done
kill -0 "$deployer" 2>/dev/null && { kill "$deployer"; fail "deploy.sh kept waiting after its session went away"; }
wait "$deployer" 2>/dev/null || true
sed -i 's/^DRAIN_SECONDS=.*/DRAIN_SECONDS=5/' "$dir/.env"
after="$(status)"
[[ "$after" == *'"draining":false'* ]] || fail "after the session went away: $after"
check "stopped and resumed after the session went away ($after)"

echo "rehearse: 4. the match ends, the deploy goes ahead"
kill "$holder"
wait "$holder" 2>/dev/null || true
holder=""
deploy "$tag" || fail "the deploy failed after the match ended"
check "deployed after the match"

echo "rehearse: 5. --resume leaves drain mode"
ops --post-data= http://server:8081/ops/drain >/dev/null
deploy --resume >/dev/null
after="$(status)"
[[ "$after" == *'"draining":false'* ]] || fail "after --resume: $after"
check "resumed ($after)"
echo "rehearse: passed"
