# Deploy pipelines on demand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No settings file on the VM; `build`, `deploy` and `tools` pipelines started by hand; each service deployed
on its own; the Aspire Dashboard receiving the server's telemetry.

**Architecture:** GitHub's `production` environment holds every value; the workflow pipes them as `NAME=value` lines
into `deploy.sh` over SSH. `compose.yaml` gives each built service its own `<NAME>_TAG`; `deploy.sh` reads the tag of
every service it is not given from the running container, checks the `wac.protocol` image label, drains when needed,
and recreates only what was asked (`--no-deps`).

**Tech Stack:** bash, Docker Compose, GitHub Actions, MSBuild container publishing, Aspire Dashboard image.

**Spec:** `docs/superpowers/specs/2026-12-09-deploy-pipelines-design.md`

## Global Constraints

- Commits: prefix by area (`deploy:`, `ci:`, `server:`, `docs:`); **no `Co-Authored-By:` trailer, no tool attribution**.
- No new npm or NuGet packages. Images pinned: `caddy:2.11-alpine`, `postgres:18.7-alpine`,
  `mcr.microsoft.com/dotnet/aspire-dashboard:13.6.5`.
- No secret on the VM's disk, in a log line, or on a command line.
- `--force` skips the drain only, never the protocol check.
- Settings `deploy.sh` accepts (others refused by name, never echoing the value): `SITE_HOST`, `ACME_EMAIL`,
  `POSTGRES_PASSWORD`, `DASHBOARD_TOKEN`, `DRAIN_SECONDS`, `ASPNETCORE_ENVIRONMENT`, `COMPOSE_PROJECT_NAME`,
  `IMAGE_REPO`; rehearsal only: `COMPOSE_FILE`, `COMPOSE_PATH_SEPARATOR`.
- App services and their images: `game` → `game`; `server` → `server` and `migrate` (same tag).
- Container names: `<COMPOSE_PROJECT_NAME>-<service>-1`.
- Gates: `game-engine`: `npm test`, `npm run build`; `backend-server`: `dotnet build`, `dotnet test`; plus
  `deploy/scripts/smoke.sh` and `deploy/scripts/rehearse.sh`.

## Review Focus

- A password containing `=`, `$`, spaces or quotes must reach Postgres and the server intact → rehearsal uses such a
  password (Task 3).
- Settings with Windows line endings (`\r`) must be read as if without → rehearsal feeds CRLF lines (Task 3).
- `deploy.sh --resume` run by hand on the VM, with nothing on standard input and no settings, must not hang or fail
  for want of them → rehearsal case 5 runs it with stdin from `/dev/null` (Task 3).
- The live VM's first run after the switch: its containers run images without the `wac.protocol` label → refused
  with a message naming the missing label and telling to deploy both services (Task 3 test; runbook in Task 5).
- A run whose drain times out must leave every container as it was, including ones `compose.yaml` changes would
  touch → rehearsal case 2 compares container ids before and after (Task 3).

---

### Task 1: The protocol label on every image built here

**Files:**
- Create: `deploy/scripts/protocol-version.sh`
- Modify: `backend-server/src/WarriorsAndCavalry.Server/WarriorsAndCavalry.Server.csproj`,
  `backend-server/src/WarriorsAndCavalry.Migrations/WarriorsAndCavalry.Migrations.csproj`,
  `.github/workflows/checks.yml` (`images` job)

**Interfaces:**
- Produces: `bash deploy/scripts/protocol-version.sh game|server` prints the integer (`3` today), reading
  `PROTOCOL_VERSION = N` from `game-engine/src/multiplayer/protocol.ts` or `Current = N` from
  `backend-server/src/WarriorsAndCavalry.Contracts/Realtime/ProtocolVersion.cs`; exits 1 if not found.
- Produces: MSBuild property `WacProtocol`; when set, the published image has label `wac.protocol=$(WacProtocol)`
  (`<ContainerLabel Include="wac.protocol" Value="$(WacProtocol)" Condition="'$(WacProtocol)' != ''" />`).
- Produces: the game image gets `docker build --label wac.protocol=…`.

- [ ] **Step 1:** Run `bash deploy/scripts/protocol-version.sh game` — expected: fails (no such file).
- [ ] **Step 2:** Write the script. Run it with `game`, `server`, and `nope`: expected `3`, `3`, exit 1.
- [ ] **Step 3:** Add the `ContainerLabel` item to both `.csproj` files.
- [ ] **Step 4:** Publish the server locally with
  `dotnet publish src/WarriorsAndCavalry.Server -c Release -t:PublishContainer -p:ContainerRepository=wac/server -p:ContainerImageTags=label01 -p:WacProtocol=3`
  then `docker image inspect wac/server:label01 --format '{{index .Config.Labels "wac.protocol"}}'` — expected `3`.
  Without `-p:WacProtocol`, the label is absent.
- [ ] **Step 5:** In `checks.yml`'s `images` job, pass the label to all three builds (values from the script).
- [ ] **Step 6:** `dotnet build` and `dotnet test` in `backend-server` pass.
- [ ] **Step 7:** Commit: `server: wac.protocol label on the server and migrate images` and
  `ci: label the images the checks build`.

### Task 2: `compose.yaml` per service, settings from the environment, the dashboard

**Files:**
- Modify: `deploy/compose.yaml`, `deploy/compose.smoke.yaml`, `deploy/scripts/smoke.sh`
- Delete: `deploy/.env.example`

**Interfaces:**
- Produces (compose variables): `IMAGE_REPO`, `GAME_TAG` (game), `SERVER_TAG` (server, migrate), `SITE_HOST`,
  `ACME_EMAIL`, `POSTGRES_PASSWORD`, `DASHBOARD_TOKEN`, `ASPNETCORE_ENVIRONMENT`; each required with `:?`.
  `COMPOSE_PROJECT_NAME` names the project; no top-level `name:`.
- Produces: service `dashboard` as in the spec's "The Aspire Dashboard" (UI `127.0.0.1:18888:18888`, OTLP gRPC 18889
  on `internal`, `BrowserToken` auth from `DASHBOARD_TOKEN`, OTLP `Unsecured`, `mem_limit: 512m`, bounded
  `Dashboard__TelemetryLimits__*`, `restart: unless-stopped`, shared `logging`).
- Produces: `server` and `migrate` get `OTEL_EXPORTER_OTLP_ENDPOINT: http://dashboard:18889`,
  `OTEL_SERVICE_NAME: server|migrate`; `server` takes `ASPNETCORE_ENVIRONMENT` from the variable.

- [ ] **Step 1:** Add to `smoke.sh`, after the stack passes: the dashboard answers on 18888 (from the game container,
  `wget -S http://dashboard:18888` — any HTTP status, not a connection error), and the server's telemetry arrives.
  For the second, probe image 13.6.5 for a telemetry HTTP API first; if it offers none, assert the server's log over
  the run has no OTLP exporter error. Write the env file with the new variables.
- [ ] **Step 2:** Run `bash deploy/scripts/smoke.sh <tag>` on images from Task 1 — expected: FAIL (no `dashboard`
  service / unset `GAME_TAG`).
- [ ] **Step 3:** Change `compose.yaml` as in Interfaces; update its header comment (values come from the deploy, no
  `.env`). In `compose.smoke.yaml` reset the dashboard's `ports` too. Delete `.env.example`.
- [ ] **Step 4:** Run `smoke.sh` — expected: `smoke: passed`, with the two new checks shown.
- [ ] **Step 5:** Commit: `deploy: a tag per service, settings from the environment, the Aspire Dashboard`.

### Task 3: `deploy.sh` per service, settings on standard input

**Files:**
- Modify: `deploy/scripts/deploy.sh`, `deploy/scripts/rehearse.sh`

**Interfaces:**
- Consumes: Task 2's variables; Task 1's label.
- Produces:
  ```
  deploy.sh [--force] game=<tag> [server=<tag>]   settings on stdin
  deploy.sh [--force] tools                        settings on stdin
  deploy.sh --resume                               no stdin needed; COMPOSE_PROJECT_NAME from the env, default wac
  ```
  Exit 0 done, 1 otherwise. Prints `deploy: <service> <old tag> -> <new tag>` per service.
- Behaviour, in order (spec, "The deploy script"): read settings (known names only, strip `\r`, split at the first
  `=`, fail naming any missing required one; refuse a terminal on stdin) → resolve tags (given, else from
  `docker inspect <project>-<service>-1`; neither → `first deploy: give every service a tag`; `tools` needs both
  running → else `deploy the app first`) → pull → protocol check of the game and server images that will run (label
  missing or different → refuse, naming both) → `up -d --no-deps --no-recreate postgres caddy dashboard` → drain
  if `game`, `server`, or (tools) Caddy's image changes → swap: `migrate` to completion before `server`, then
  `server`, then `game`; for `tools`, `caddy` and `dashboard`; always `--no-deps` → health as today → `tools`
  only: Caddy reload → resume.
- `ops` calls go through `docker exec <project>-game-1 wget …`, so `--resume` needs no compose values.

- [ ] **Step 1:** Rewrite `rehearse.sh` to feed settings on stdin from a file in its temp dir (no `.env`), with
  `POSTGRES_PASSWORD` containing `=`, `$`, a space and a quote, CRLF line endings, `COMPOSE_FILE` naming the smoke
  override. Keep cases 1–5 (case 1 now `game=$tag server=$tag`; case 2 also asserts every container id unchanged;
  case 5 runs `--resume < /dev/null`), and add:
  - 0. `deploy.sh game=$tag` on an empty project fails with `first deploy` and starts no container;
  - 6. `deploy.sh game=$tag` after case 4 recreates the game only (server container id unchanged); `server=$tag`
    the other way round;
  - 7. a copy of the server image relabelled `wac.protocol=999` (`docker build` from a one-line `FROM … LABEL`
    Dockerfile, tagged `wac/server:zzzzzzz`) is refused with both values named, before any drain, also with `--force`;
  - 8. an unknown setting name on stdin is refused, its value not printed;
  - 9. `tools` with only the Caddyfile changed (a comment appended) reloads without draining while a match runs, and
    the match is still running;
  - 10. no file in the deploy directory contains the password (`grep -rF` over it).
- [ ] **Step 2:** Run `bash deploy/scripts/rehearse.sh <tag>` — expected: FAIL at case 0 or 1 (old script wants
  `.env`).
- [ ] **Step 3:** Rewrite `deploy.sh` as in Interfaces; keep today's drain, trap and resume logic as it is.
- [ ] **Step 4:** Run `rehearse.sh` — expected: every case `ok`, `rehearse: passed`. Then `smoke.sh` still passes.
- [ ] **Step 5:** Update `checks.yml`'s rehearse step name to list the cases.
- [ ] **Step 6:** Commit: `deploy: deploy.sh per service with settings on stdin; rehearsal of the new cases`.

### Task 4: The pipelines

**Files:**
- Create: `.github/workflows/build.yml`, `.github/workflows/tools.yml`
- Modify: `.github/workflows/deploy.yml`, `.github/workflows/main.yml`, `.github/workflows/checks.yml` (header comment)
- Delete: `.github/workflows/redeploy.yml`

**Interfaces:**
- `build.yml`: `workflow_dispatch` inputs `ref` (string, default empty = head of `main`), `game` (boolean),
  `server` (boolean); at least one ticked. Refuses a commit not on `main` (`git merge-base --is-ancestor`). Tag =
  7-character short commit; labels from `protocol-version.sh`; pushes as `main.yml` does today. Writes the tag to the
  job summary. `packages: write`.
- `deploy.yml`: `workflow_dispatch` inputs `environment` (choice: `production`), `game_tag`, `server_tag`
  (strings, blank = keep, else `^[0-9a-f]{7}$`), `force` (boolean). At least one tag. Checks the images exist
  (`docker manifest inspect`; `server` → `server` and `migrate`). Checks out `main`; `scp` `compose.yaml`,
  `Caddyfile` and `scripts/` to `vars.DEPLOY_DIR` (the Caddyfile so a first deploy has one to mount; only `tools` reloads it); `ssh … "bash $DEPLOY_DIR/scripts/deploy.sh [--force] game=… server=…"` with the
  settings on stdin.
- `tools.yml`: inputs `environment`, `force`; copies `compose.yaml`, `Caddyfile`, `scripts/`; runs
  `deploy.sh [--force] tools`.
- Both: `environment: ${{ inputs.environment }}`; `concurrency: deploy-${{ inputs.environment }}`,
  `cancel-in-progress: false`; settings built in one step from `secrets.POSTGRES_PASSWORD`,
  `secrets.DASHBOARD_TOKEN`, `vars.SITE_HOST`, `vars.ACME_EMAIL`, `vars.DRAIN_SECONDS`,
  `vars.ASPNETCORE_ENVIRONMENT`, `vars.COMPOSE_PROJECT_NAME`, and `IMAGE_REPO=ghcr.io/<repository lower-cased>`,
  passed through `env:` and `printf`, never `echo`ed. The SSH setup step stays as today; a shared piece may move to a
  composite action `.github/actions/ssh-to-vm/action.yml` if both files would repeat it.
- `main.yml`: `checks.yml` only.

- [ ] **Step 1:** Write the four workflow changes and delete `redeploy.yml`.
- [ ] **Step 2:** Lint: `docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:latest` — expected: no findings
  (an image run once, not a project dependency).
- [ ] **Step 3:** `grep -rn "redeploy\|IMAGE_TAG\|\.env" .github` — expected: nothing.
- [ ] **Step 4:** Commit: `ci: build, deploy and tools on demand; main runs the checks only; redeploy removed`.

### Task 5: The runbook and the documents

**Files:**
- Modify: `deploy/README.md`, `docs/superpowers/specs/2026-12-06-internet-play-design.md` (amendment note),
  `AGENTS.md` and `backend-server/AGENTS.md` where they mention `.env`, `redeploy` or deploy-on-merge.

- [ ] **Step 1:** README:
  - the sequence diagram and "How a change reaches players": build → deploy, tools; deploy files from `main`;
  - files table: no `.env.example`;
  - setup step 5: only `/opt/wac`, no `.env`; step 6: the `production` environment's secrets and variables (table
    with every name from the spec, how to make `POSTGRES_PASSWORD` and `DASHBOARD_TOKEN`);
  - step 7 first deploy: `build` both, `deploy` with both tags;
  - **Moving the running VM over** (once): add the new secret and variables; `build` both; `deploy` both tags (the
    old images have no label, so both at once); `tools`; delete `/opt/wac/.env`;
  - **Settings per environment** (`appsettings.{Environment}.json`, the change-one-entry flow, what goes in GitHub);
  - **Aspire Dashboard**: what it shows; `DASHBOARD_TOKEN`; the tunnel command
    `ssh -L 18888:127.0.0.1:18888 deploy@<vm-ip>`; `http://localhost:18888` and the token login; what it does not
    show (Caddy, nginx, Postgres → `docker logs`); in memory only, lost on restart; 512 MB limit;
  - **Rotate the database password** (spec's three steps);
  - day to day: `docker ps`, `docker logs -f wac-server-1`, `docker exec wac-game-1 wget -qO- http://server:8081/ops/status`,
    `docker exec -it wac-postgres-1 psql -U postgres -d game`; rollback = `deploy` with an older tag;
    `deploy.sh --resume`.
- [ ] **Step 2:** Every runbook command checked against the files of Tasks 2–4 (names, ports, paths).
- [ ] **Step 3:** Commit: `docs: runbook for settings in GitHub, the pipelines on demand and the Aspire Dashboard`.

### Task 6: Gates

- [ ] **Step 1:** On HEAD: `npm test` and `npm run build` in `game-engine`; `dotnet build`, `dotnet test` in
  `backend-server`; images built with labels; `smoke.sh` and `rehearse.sh` — all pass; output noted for the PR.
