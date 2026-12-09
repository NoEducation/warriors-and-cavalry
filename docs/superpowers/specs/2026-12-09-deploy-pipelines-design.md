# Deploy: secrets only in GitHub, pipelines on demand, per-service deploys, Aspire Dashboard — design

Status: design, awaiting the owner's approval (2026-12-09). Changes what Phase 6
(`docs/superpowers/specs/2026-12-06-internet-play-design.md`, with its 2026-12-08 amendment) built in `deploy/` and
`.github/workflows/`. The game and the server code stay as they are, apart from one image label on each.

## Intent

The owner wants three things from the deploy, now that it runs:

- **One source of truth for settings.** Today the settings and the database password sit in `/opt/wac/.env` on the
  VM, written by hand, while the SSH secrets sit in GitHub. The owner does not want two places, and does not want
  `/opt/wac/.env` at all: every value lives in the GitHub `production` environment.
- **A simpler, more deliberate deploy.** Today every merge builds all three images and then waits for approval;
  `redeploy.yml` puts an older commit back. The owner wants two pipelines started by hand instead: one **builds**
  images, one **deploys** a built tag. The technical tools (Caddy, the Aspire Dashboard) get a pipeline of their own.
- **Services deployed separately**, the game without the server and the other way round, and room for more services
  later that deploy on their own too (owner, 2026-12-09).
- **Ready for a second environment.** TEST is dropped for now, but when it returns, changing one server setting for
  PROD or TEST only must be a matter of one file in the repo, and adding TEST must not reshape the pipelines
  (owner, 2026-12-09).
- **Live logs and metrics** from the server, through the Aspire Dashboard, with the setup written in
  `deploy/README.md`. (ELK was weighed and set aside: it needs 2–3 GB of the VM's 4 GB.)

## Goals

- No settings file on the VM. The deploy pipeline hands every value to the VM for the length of one deploy; nothing
  is written to disk there.
- `build` pipeline: by hand, from a commit on `main`, builds and pushes the images of the services ticked.
- `deploy` pipeline: by hand, takes a tag per service (blank = leave it as it runs), drains, swaps only those
  services, checks health. A rollback is a deploy of an older tag.
- `tools` pipeline: by hand, applies Caddy (image or Caddyfile) and the Aspire Dashboard.
- Adding a service later means: a compose entry with its own `<NAME>_TAG`, a checkbox in `build`, an input in
  `deploy`, a line in the deploy script's service list.
- Settings that differ per environment live in `appsettings.{Environment}.json` in the repo; the same server image
  runs in every environment. Each pipeline that touches the VM takes the environment as an input.
- The Aspire Dashboard on the VM receives the server's and the migrations' logs, metrics and traces, and the owner
  opens it through an SSH tunnel, behind a login token.

## Non-goals

- Logs of Caddy, nginx and Postgres in the dashboard: they do not speak OpenTelemetry. They stay in `docker logs`.
- Keeping telemetry across restarts: the dashboard holds it in memory only.
- Postgres upgrades through a pipeline: the deploy only makes sure Postgres runs.
- Building images from branches other than `main`.
- Game-specific metrics (running matches, players online): a later change adds a `Meter` to the server.
- Building TEST itself: no `test` GitHub environment, no second stack on the VM yet. Only what makes adding it later
  a matter of settings.
- Per-environment settings of the game client: Vite bakes them in at build time (`DEV_AIDS`, the build id). A TEST
  client needs its own image or a runtime config file served by nginx; decided when TEST comes back.
- Overriding a server setting from GitHub without a rebuild, beyond the names below.

## Anti-goals

- A secret written to the VM's disk, a log line, or a command line (`ps` shows command lines).
- A deploy that cuts a running match without `--force`.
- Game and server running with different `PROTOCOL_VERSION`s: every player would be refused.
- A record of "what runs" that can drift from what actually runs.

## What exists today (found while designing)

- `main.yml`: on every push to `main`, the checks, then the `game`, `server` and `migrate` images pushed as
  `ghcr.io/noeducation/warriors-and-cavalry/<image>:<short sha>`, then `deploy.yml` (approval, `scp` of the deploy
  files, `ssh … deploy.sh <tag>`). `redeploy.yml` deploys an older commit the same way.
- `compose.yaml` takes every value from `.env` (`IMAGE_REPO`, one `IMAGE_TAG` for all three images, `SITE_HOST`,
  `ACME_EMAIL`, `POSTGRES_PASSWORD`, `DRAIN_SECONDS`, `COMPOSE_PROJECT_NAME`) and refuses to run without them (`:?`).
- `deploy.sh` reads `.env`, pulls, drains through the server's operations port (8081, `/ops/drain|status|resume`),
  rewrites `IMAGE_TAG` in `.env`, runs `docker compose up -d`, waits for `/health`, reloads Caddy, resumes.
- **The game container carries the WebSockets**: nginx in it proxies `/hubs/` to the server. Recreating the game drops
  every running match, exactly like recreating the server. Recreating Caddy does too; reloading it does not
  (`stream_close_delay 2h`).
- **Game and server only need the same protocol.** The build id compares the two players' clients with each other,
  not with the server. The server refuses a client whose `PROTOCOL_VERSION` (now 3, in
  `game-engine/src/multiplayer/protocol.ts` and `ProtocolVersion.Current`) differs.
- The server already sends logs, metrics and traces over OTLP when `OTEL_EXPORTER_OTLP_ENDPOINT` is set
  (`ServiceDefaults/Extensions.cs`). In production it is not set.
- After a reboot Docker restarts the containers from their stored configuration: no file is needed for that.

## Approaches considered

Where the VM records which tag each service runs, once there is no `.env`:

| Approach | Trade-off | Verdict |
| --- | --- | --- |
| **A. The running containers are the record.** One `<NAME>_TAG` per service in `compose.yaml`; on each run the script reads every service's tag from its running container and replaces only those given | No extra state, cannot drift. The first deploy has to name every service | **Chosen** (owner, 2026-12-09) |
| B. GitHub environment variables hold the tags; the deploy writes them back | Visible in GitHub, but the workflow token cannot write variables (needs a personal access token as one more secret), and a failed write-back leaves a wrong record | Set aside |
| C. One compose project per service on shared external networks | Cleanest for many services; more files, networks made by hand, and the drain still couples game and server | Too much for two services |

Separately vs. together: deploying game, server and migrate always from one tag was simpler and could not mismatch;
the owner chose **separately**, with future services in mind.

## Design

### Settings: the GitHub `production` environment

| Name | Kind | Value |
| --- | --- | --- |
| `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`, `SSH_HOST`, `SSH_USER` | secrets | as today |
| `POSTGRES_PASSWORD` | secret | as today |
| `DASHBOARD_TOKEN` | secret | the Aspire Dashboard's login token (`openssl rand -hex 32`) |
| `SITE_HOST`, `ACME_EMAIL` | variables | as today |
| `DRAIN_SECONDS` | variable | as today (2700) |
| `ASPNETCORE_ENVIRONMENT` | variable | `Production` (a TEST environment: `Staging`) |
| `COMPOSE_PROJECT_NAME` | variable | `wac` (TEST: `wac-test`); container names follow it (`wac-server-1`) |
| `DEPLOY_DIR` | variable | `/opt/wac` (TEST: `/opt/wac-test`) |

`IMAGE_REPO` is derived in the workflow (`ghcr.io/<owner>/<repo>`, lower-cased). The three new variables are what
makes a second environment a matter of settings: the same names, other values, in another GitHub environment.

**How the values reach the VM.** The workflow sends them as `NAME=value` lines on the SSH session's standard input:
`ssh … 'bash /opt/wac/scripts/deploy.sh <arguments>' <<< "$settings"`. `deploy.sh` reads standard input before
anything else, accepts only the names it knows, and exports them for the run. Nothing is written to disk; nothing is
on a command line. When the session ends, the values are gone from the VM except inside the containers' own
configuration, where Docker keeps them as today.

**Postgres password.** Postgres reads `POSTGRES_PASSWORD` only when the `pgdata` volume is first made. Changing the
secret later does not change the database's password; the runbook gets a "rotate the database password" section
(`ALTER USER postgres PASSWORD …` inside the container, then the secret, then a server deploy).

### Settings per environment

ASP.NET Core layers its configuration; a later layer overrides an earlier one:

1. `appsettings.json` — the defaults every environment shares (as today);
2. `appsettings.{ASPNETCORE_ENVIRONMENT}.json` — only the entries that differ: `appsettings.Production.json`, later
   `appsettings.Staging.json`;
3. environment variables (`Section__Key`) — only the values the deploy passes (the database, telemetry, the
   environment's name).

The rule:

- **A setting that differs per environment and is not secret** (limits, timeouts, log levels) goes in
  `appsettings.{Environment}.json`, in the repo, reviewed in a pull request. Every server image holds all of these
  files; `ASPNETCORE_ENVIRONMENT`, from the GitHub environment, picks one when the container starts. So one tag can be
  tried on TEST and then deployed to PROD unchanged.
- **A secret or a host-specific value** (passwords, tokens, host names) goes in the GitHub environment, under the same
  name in each environment, and reaches the containers as an environment variable through `compose.yaml`.
- Changing one entry for one environment: edit its `appsettings.{Environment}.json`, merge, `build` with `server`
  ticked, `deploy` to that environment with the new `server_tag`. Only the server is recreated.

`compose.yaml` sets `ASPNETCORE_ENVIRONMENT: ${ASPNETCORE_ENVIRONMENT:?…}` instead of the fixed `Production`.
`appsettings.Production.json` is not created until it has an entry; .NET skips a missing file.

**Commands by hand on the VM.** `docker compose ps|logs|exec` would fail without the values (the `:?` checks). The
runbook switches to `docker ps`, `docker logs wac-server-1`, `docker exec wac-postgres-1 …`, which need nothing.

### `compose.yaml`

- No top-level `name:`: the project name comes from `COMPOSE_PROJECT_NAME`, so two stacks can sit side by side.
- `ASPNETCORE_ENVIRONMENT` from the settings (above).
- One tag per service built here: `GAME_TAG` for `game`, `SERVER_TAG` for `server` **and** `migrate` (the migrations
  belong to the server's schema). Future services: `<NAME>_TAG`.
- `IMAGE_REPO` stays a variable (set by the workflow; `wac` in the smoke test and rehearsal).
- Caddy and the dashboard keep their versions pinned in the file (`caddy:2.11-alpine`,
  `mcr.microsoft.com/dotnet/aspire-dashboard:13.6.5`).
- New service `dashboard` (below); `server` and `migrate` get `OTEL_EXPORTER_OTLP_ENDPOINT: http://dashboard:18889`
  and `OTEL_SERVICE_NAME`.

### The deploy script: `deploy/scripts/deploy.sh`

One script for the app services and the tools:

```
deploy.sh [--force] game=<tag> server=<tag> …   deploy those services at those tags
deploy.sh [--force] tools                        apply Caddy and the dashboard from compose.yaml and the Caddyfile
deploy.sh --resume                               leave drain mode by hand
```

In order:

1. **Read the settings** from standard input (known names only); fail if a required one is missing.
2. **Work out every tag.** For each app service in its list (`game`, `server`), the tag is the one given, else the one
   its running container runs (`docker inspect <project>-<service>-1`, the image's tag). A service with neither fails the
   run: "first deploy: give every service a tag".
3. **Pull** the images that change.
4. **Protocol check.** Read the label `wac.protocol` of the game image and the server image that will run (new or
   current). Different, or missing → refuse before draining, naming both values. `--force` does **not** skip this.
5. **Make sure Postgres runs** (`up -d --no-deps postgres`; no recreate when unchanged).
6. **Drain** when the run will recreate something that carries matches: `game`, `server`, or Caddy with a new image.
   Same rules as today (`DRAIN_SECONDS`, `--force`, resume on any way out, give up after the wait).
7. **Swap only what was asked**: for `server`, run `migrate` to completion first, then recreate `server`; then
   `game`; for `tools`, `caddy` and `dashboard`. Always `--no-deps`, so a service not asked for is never recreated,
   even when `compose.yaml` changed around it.
8. **Health**: as today (`/health` through the game container), then a Caddy reload (picks up a changed Caddyfile,
   keeps connections), then resume.

Exit 0 on a finished run, 1 otherwise, as today. Output names every service with its old and new tag.

### Image labels

Each image built here carries `wac.protocol=<PROTOCOL_VERSION>`:

- game: `docker build --label wac.protocol=…`, the value read from `protocol.ts` by the build pipeline;
- server and migrate: a `ContainerLabel` item in the two `.csproj` files, from an MSBuild property the pipeline passes
  (`-p:WacProtocol=…`, read from `ProtocolVersion.cs`). Without the property, no label (local builds).

The checks' `images` job builds with the same labels, so the smoke test and the rehearsal see them.

### Pipelines (`.github/workflows/`)

| File | When | Does |
| --- | --- | --- |
| `pr.yml` | every PR | unchanged: `checks.yml` |
| `main.yml` | every push to `main` | `checks.yml` only; builds and deploys nothing |
| `build.yml` (new) | by hand: `ref` (a commit on `main`, default its head), ticks `game`, `server` | refuses a commit not on `main`; builds and pushes the ticked images as `<short sha>` with the protocol label; prints the tag. `server` builds `server` and `migrate` |
| `deploy.yml` (reworked) | by hand: `environment` (choice: `production`), `game_tag`, `server_tag` (blank = keep), `force` | that GitHub environment; checks each tag's images exist in ghcr.io; copies `compose.yaml`, `Caddyfile`, `scripts/` from the run's `main` checkout to `DEPLOY_DIR`; runs `deploy.sh game=… server=…` with the settings on standard input |
| `tools.yml` (new) | by hand: `environment` (choice: `production`), `force` | that GitHub environment; same copy; runs `deploy.sh tools` |
| `redeploy.yml` | — | removed: a rollback is `deploy` with an older tag |

Adding TEST later: a `test` GitHub environment with the same names, `test` added to the `environment` choice, its
directory and DNS name made once by the runbook. `deploy` and `tools` share the concurrency group
`deploy-<environment>`, so runs on one environment never overlap. Both stay in the `production`
environment, which holds the secrets; whether it also keeps its required reviewer is the owner's choice in GitHub
(the run is already started by hand).

**Deploy files come from `main` at the time of the run**, not from the deployed commit. A rollback therefore runs
today's `compose.yaml` with older images. This is deliberate: services may run tags from different commits, so no
single commit's files would be right.

### The Aspire Dashboard

```yaml
dashboard:
  image: mcr.microsoft.com/dotnet/aspire-dashboard:13.6.5
  environment:
    Dashboard__Frontend__AuthMode: BrowserToken
    Dashboard__Frontend__BrowserToken: ${DASHBOARD_TOKEN:?…}
    Dashboard__Otlp__AuthMode: Unsecured          # reached only inside the internal network
    Dashboard__TelemetryLimits__MaxLogCount: …    # bounded, to fit the VM
  ports: ["127.0.0.1:18888:18888"]                # the UI, on the VM's loopback only
  mem_limit: 512m
  restart: unless-stopped
  networks: [internal]
```

- OTLP (gRPC 18889) is reached by the server and migrate inside `internal`; nothing outside.
- The UI is bound to `127.0.0.1` on the VM, so the Hetzner firewall and Docker's own rules never expose it. The owner
  opens it with `ssh -L 18888:127.0.0.1:18888 deploy@<vm>` and `http://localhost:18888`, logging in with
  `DASHBOARD_TOKEN`.
- If the dashboard is down, the server's exporter drops telemetry and carries on; the game is not affected.
- `deploy/README.md` gets a section: what it shows, the secret, the tunnel, the login, what it does not show and
  where to look instead, the memory limit, and what a restart loses.

## Testing

- `smoke.sh`: the stack from local images with the new tag variables and the dashboard; the existing checks plus
  "the dashboard answers on 18888" and "the server's telemetry arrives" (the dashboard's API or its log of a received
  export — builder's choice).
- `rehearse.sh` (settings on standard input, no `.env`), the existing five cases plus:
  - a first deploy with only one service named fails before touching anything;
  - deploying `game` alone leaves the server container (its id) untouched, and the other way round;
  - a game and server image with different `wac.protocol` labels are refused before draining (a relabelled copy of
    the local image);
  - no file with a setting is left in the deploy directory afterwards;
  - `tools` reloads Caddy without draining when only the Caddyfile changed.
- Both projects' gates; the checks workflow runs the smoke test and the rehearsal as today.

## Done when

- `/opt/wac/.env` is gone from the VM and from the runbook; every value is in the `production` environment.
- `build` → `deploy` puts a server-only change on the VM without recreating the game, and a game-only change without
  recreating the server.
- `deploy` with an older tag rolls back; `tools` applies a Caddyfile change without cutting a match.
- The owner sees the server's live logs and metrics in the dashboard through the tunnel.

## Delivery

On the current branch (`claude/internet-play-deploy`), in small commits: workflows, compose and script, labels,
tests, runbook. Moving the live VM over is the owner's, once, from the runbook: create the new secret and variables,
run `tools`, run `deploy` with both tags, then delete `/opt/wac/.env`.

## Left to the builder

- How `deploy.sh` parses standard input and its argument list; its exact messages.
- How the smoke test proves telemetry arrived.
- The dashboard's telemetry limits.
- Whether `build` waits for `main`'s checks of that commit or only requires the commit to be on `main`.

## Decisions

| Topic | Decision | By |
| --- | --- | --- |
| Where settings live | Only the GitHub `production` environment; no `.env` on the VM | Owner, 2026-12-09 |
| Pipelines | `build` and `deploy` by hand, `tools` separate; `main` runs checks only; `redeploy` removed | Owner, 2026-12-09 |
| Deploy unit | Each service on its own, room for more | Owner, 2026-12-09 |
| Record of what runs | The running containers (approach A) | Owner, 2026-12-09 |
| Observability | Aspire Dashboard now; ELK set aside for memory | Owner, 2026-12-09 |
| Settings transport | `NAME=value` lines on SSH standard input, exported for one run | My call |
| `deploy` inputs | A tag per service, blank = keep (instead of one tag and ticks) | My call |
| Migrate | Deployed with the server, same tag | My call |
| Protocol guard | Image label `wac.protocol`, checked before draining, not skippable | My call |
| Deploy files | From `main` at the time of the run | My call |
| Dashboard access | Loopback port, SSH tunnel, browser token | My call |
| Settings per environment | Non-secret differences in `appsettings.{Environment}.json` in the repo; secrets and host values in the GitHub environment; one image for every environment | Owner, 2026-12-09 |
| Ready for TEST | `ASPNETCORE_ENVIRONMENT`, `COMPOSE_PROJECT_NAME`, `DEPLOY_DIR` from the GitHub environment; an `environment` input on `deploy` and `tools` | Owner, 2026-12-09 |
| Dashboard version | `13.6.5`, the newest dashboard image (no 17.x image exists) | My call |
