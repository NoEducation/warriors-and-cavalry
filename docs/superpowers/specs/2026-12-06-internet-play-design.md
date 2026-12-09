# Online multiplayer, Phase 6: internet play — design

Status: design, approved (owner, 2026-12-06). Phase 6 of
`docs/superpowers/specs/2026-12-05-online-multiplayer-design.md` (the roadmap spec), which left this phase to its own
spec. Covers both projects and the new deployment files. `docs/multiplayer-protocol.md` stays the source of truth for
the wire and gains the new refusal codes below.

> **Amended 2026-12-08 (owner): one environment.** TEST is dropped for now; only PROD runs, on `play.<domain>`. Where
> this document describes PROD and TEST, read it as follows, and see `deploy/README.md` for what was built:
> - Every merge to `main` runs the checks, pushes the three images and then **waits for the owner's approval** (the
>   `production` environment's required reviewer) before deploying. `promote.yml` is replaced by `redeploy.yml`, which
>   puts an earlier commit back (a rollback), also after approval.
> - One compose project on the VM (`/opt/wac`): Caddy, game, server, migrate and Postgres together; no separate edge
>   project, one `.env`.
> - One game image per commit (`<sha>`), built without the dev aids; the `DEV_AIDS` flag stays for debug builds by hand.
> - The connection string carries no password; Npgsql reads it from `PGPASSWORD`.
>
> **Amended 2026-12-09 (owner): deploys on demand.** `docs/superpowers/specs/2026-12-09-deploy-pipelines-design.md`
> replaces the pipeline and the settings file described here: no `/opt/wac/.env` (every setting lives in the GitHub
> `production` environment and reaches `deploy.sh` on standard input); `build`, `deploy` and `tools` are started by
> hand, `main` runs the checks only, `redeploy.yml` is gone; the game and the server deploy separately, guarded by the
> `wac.protocol` image label; the Aspire Dashboard runs on the VM.

## Intent

Phases 3–5 made online play work on one machine, on a home network and under simulated lag. Phase 6 puts it **on the
internet**: two players on different networks play a whole match through a hosted server (rung 4 of the test ladder).

The owner also wants to **learn how a common C# and TypeScript application is deployed**, so the setup is built from
plain, widely used pieces (a Linux VM, Docker Compose, nginx, a reverse proxy with automatic HTTPS, GitHub Actions,
a container registry) rather than one provider's platform. Price comes first: the whole thing runs on one small VM.

Beyond the end goal, the owner asked for:

- **Two environments, PROD and TEST**, so changes are tried on TEST before players see them.
- **Checks on every pull request**, so a PR shows whether both projects' gates pass before it is merged.
- **No payment card**: the host is paid by PayPal or SEPA direct debit.

## Goals

- One Hetzner Cloud VM hosts PROD (`play.<domain>`) and TEST (`test.<domain>`) over HTTPS; the client reaches the
  server over `wss://` with no client change.
- The game is served by an **nginx** container that also forwards `/hubs` to the server (owner's choice); the server,
  the migrations and Postgres run as their own containers, one set per environment.
- GitHub Actions: every PR runs both gates and a smoke test of the production images; every merge to `main` deploys
  TEST; the same commit is promoted to PROD by hand, after the owner approves.
- Deploying PROD does not cut running matches: the server drains first.
- Abuse limits fit for a public server, in nginx and in the server.
- A runbook the owner follows once to set up the VM, the domain and the GitHub secrets.

## Non-goals

- Rejoin after a lost connection (Phase 7, first of the later items). Until then a dropped connection ends the match,
  as today.
- A preview environment per pull request.
- More than one server instance, zero-downtime deploys, high availability.
- Backups: Postgres holds no tables yet. They come with the first stored data (match history).
- Accounts, authentication, an admin UI.
- Moving off Aspire for local development: the AppHost stays exactly as it is for `dotnet run`.

## Anti-goals

- **A public dashboard or database.** Only ports 80 and 443 (and SSH) answer on the internet. The Aspire dashboard,
  Postgres, the server's own port and the operations port are never published.
- **Secrets in the repository**: database passwords, the SSH key and host names of the owner's choosing live on the
  VM or in GitHub environment secrets.
- **A deploy that silently kills PROD matches.** A forced deploy is possible, but only on purpose.
- **Fork pull requests reaching secrets or the VM.** The repository is public; PR checks run without secrets.
- **TEST affecting PROD**: separate containers, networks, databases and secrets.
- **Every build reporting the same build id**, which would silently switch off the "different version" check.

## What exists today (found while designing)

- `aspire publish` writes a Docker Compose system (`backend-server/artifacts/compose/`). It is not fit to be public:
  - the Aspire dashboard is published with `ports: - "18888"`, a random host port on every interface, from a
    **nightly** image;
  - the game runs in a .NET **YARP preview** image with `NODE_ENV: development`.
- `buildId()` in `game-engine/vite.config.ts` asks `git` for the commit and falls back to `dev`. A Docker build has no
  `.git`, so **every image would say `dev`** and players on different builds could join each other.
- Limits already in place: display name 32 characters, build id 64, lobby name 40, one lobby or match per player
  (`AlreadyInLobby`, `AlreadyInMatch`), command size and commands per turn (`CommandTooLarge`, `TooManyCommands`),
  SignalR's default 32 KB message size. Missing: anything per IP address and any cap on totals.
- Unknown refusal codes are shown by the client as a generic sentence (`lobbyRefusalText`), so new codes need no
  protocol version bump.
- Lobbies and matches are in memory: any restart of `server` ends them.

## Approaches considered

| Question | Chosen | Rejected, and why |
| --- | --- | --- |
| Where to host | **One Hetzner Cloud CX23 VM** (2 vCPU, 4 GB, ~€6 a month with IPv4), Germany or Finland, holding PROD and TEST; paid by PayPal or SEPA | Azure Container Apps (~$15–32, most .NET-specific learning, but Microsoft refuses prepaid cards and wants a card). AWS EC2/ECS, App Service, Cloud Run: 2–7× the price; Cloud Run also cuts connections after 60 minutes. Free VMs (Oracle, Google e2-micro): reclaim rules, 1 GB, US only. A home PC with a Cloudflare Tunnel: €0, but PROD depends on the PC being on. Owner's call, after a price and learning comparison |
| What serves the game | **nginx** (`nginx:alpine`) with the built `dist/`, forwarding `/hubs` with the WebSocket upgrade | Aspire's static-site container (YARP preview image, not ours to configure). Owner's call |
| TLS and routing two environments on one machine | **Caddy as the edge** on ports 80/443: picks the stack by host name and gets and renews the certificates by itself | nginx as the edge too, with `certbot` and a renewal job: more moving parts for the same result. My call; the owner may switch to nginx-only |
| Where the production compose file comes from | **Hand-written `deploy/` files**, checked in | Patching `aspire publish` output: generated, with images we do not pick, and it would hide the Compose the owner wants to learn. Cost: the AppHost and `deploy/` can drift, so the smoke test (below) starts the production files on every PR. My call |
| Where images are built | **GitHub Actions**, pushed to GitHub's container registry (`ghcr.io`), free for a public repository | Building on the VM: slow on 2 vCPU, needs the source and the SDKs there, and PROD would not run the exact bytes TEST ran. My call |
| How the .NET images are built | **`dotnet publish /t:PublishContainer`** (the SDK's built-in container support; `migrate` already enables it) | Dockerfiles for the .NET projects: more files to keep for no gain. My call |
| Deploying without cutting matches | **Drain through an internal operations port**: the deploy script asks the server to stop taking new lobbies and matches, waits until none run, then swaps the containers | Draining on `SIGTERM`: ASP.NET Core's `ApplicationStopping` makes SignalR close every connection at once, so waiting there cannot keep matches alive without replacing the host lifetime; too clever. Blue/green with two servers: the second server would not have the first one's in-memory matches. My call |
| Dev aids on TEST | **Yes**: TEST's game image is built with the dev aids (`window.__debug`, the match log download, `?selftest`); PROD's without. Server and migrate images are the same on both | No dev aids on TEST: then a desync on TEST could not be downloaded and replayed. My call; it means PROD's game image is a sibling of TEST's (same commit, other flag), not the same bytes |

## Design

### The VM

```
Internet ──80/443──► edge: Caddy ──┬─ play.<domain> ──► wac-prod-game:80
                                   └─ test.<domain> ──► wac-test-game:80

Compose project wac-prod (wac-test is the same):
  game      nginx:alpine           dist/ + /hubs → server:8080          networks: edge, internal
  server    ghcr.io/…/server:<sha> :8080 public API, :8081 operations    network: internal
  migrate   ghcr.io/…/migrate:<sha> runs the scripts once, exits 0/1     network: internal
  postgres  postgres:18            named volume, password from .env      network: internal
```

- Ubuntu 24.04 LTS. The **Hetzner Cloud Firewall** (in Hetzner's console, free) allows only TCP 22, 80 and 443;
  `ufw` is not used, because Docker writes its own iptables rules and goes around it.
- Three compose projects in `/opt/wac/`: `edge/`, `prod/`, `test/`. Each environment has its own `.env` (Postgres
  password, image tag, host name), created on the VM and never committed. The `edge` network is created once and is
  shared by Caddy and both `game` containers (each with its own alias); everything else stays on the stack's
  `internal` network.
- `server` waits for `migrate` (`service_completed_successfully`), `migrate` for `postgres`. Restart policy
  `unless-stopped` for the long-running services.
- Docker's log driver rotates logs (`max-size`, `max-file`), so logs cannot fill the disk.
- Expected memory: about 1–1.5 GB for both stacks and the edge; a 2 GB swap file is the safety margin.

### Images

| Image | Built from | Notes |
| --- | --- | --- |
| `game` | New `game-engine/Dockerfile`: a `node:22` stage runs `npm ci` and `npm run build` with `BUILD_ID` set; an `nginx:alpine` stage gets `dist/` and `game-engine/deploy/nginx.conf` | Two tags per commit: `<sha>` (PROD) and `<sha>-test` (with dev aids) |
| `server` | `dotnet publish src/WarriorsAndCavalry.Server /t:PublishContainer` | Runs as the image's non-root user |
| `migrate` | `dotnet publish src/WarriorsAndCavalry.Migrations /t:PublishContainer` | |

All three are pushed as `ghcr.io/noeducation/warriors-and-cavalry/<image>:<sha>`. The packages are public, so the VM
pulls without logging in.

**nginx (`nginx.conf`)**:

- `/` serves `dist/` with `try_files`; files under `assets/` (hashed names) are cached for a year, `index.html` never.
- `/hubs/` is proxied to `http://server:8080` with HTTP/1.1, `Upgrade` and `Connection` headers, and a read timeout
  well above SignalR's keep-alive (15 s ping, 30 s client timeout), for example one hour.
- The real client address comes from Caddy: `set_real_ip_from` the `edge` network, `real_ip_header
  X-Forwarded-For`; nginx passes it on in `X-Forwarded-For`. The server already honours it
  (`ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`).
- Nothing else is proxied: `/health`, `/alive` and the operations port are not reachable from outside.

### Build id

`vite.config.ts` uses `process.env.BUILD_ID` when it is set and `buildId()` (git) otherwise. CI sets it to the short
commit hash, the same value `git rev-parse --short HEAD` gives locally. Local runs are unchanged.

### Dev aids flag

Today the dev aids are gated by `import.meta.env.DEV`, which is false in every `vite build`. A new compile-time flag
`__DEV_AIDS__` (Vite `define`) replaces those checks: true in `vite` (dev server) and when `DEV_AIDS=true` is set at
build time, false otherwise. TEST's game image is built with `DEV_AIDS=true`. The production build must still strip
them (the existing guarantee, now checked by a test that greps PROD's `dist/` for a dev-aid marker).

### Server configuration per environment

| Setting | PROD | TEST |
| --- | --- | --- |
| `ASPNETCORE_ENVIRONMENT` | `Production` | `Staging` |
| Simulated latency | off (Development only, as today) | off |
| Drain wait before deploy | up to 45 minutes | none (deploys at once) |
| Abuse limits | as below | same |

Telemetry: the OTLP exporter stays off unless `OTEL_EXPORTER_OTLP_ENDPOINT` is set. Optionally a standalone Aspire
dashboard runs in the edge project bound to `127.0.0.1`, reached with `ssh -L`; the runbook describes it, and it is
not required.

### Operations port and draining

The server listens on a second port, **8081**, for operations only. It is not published and nginx does not proxy it,
so only containers on the stack's `internal` network reach it. Endpoints mapped on it (and only on it):

| Endpoint | Does |
| --- | --- |
| `GET /ops/status` | `{ draining, openLobbies, runningMatches, connections }` |
| `POST /ops/drain` | Enters drain mode (idempotent) |
| `POST /ops/resume` | Leaves drain mode (idempotent): the server takes lobbies and matches again |

In **drain mode** the server refuses `CreateLobby`, `JoinLobby` and `StartMatch` with the new code `ServerDraining`;
matches already running go on to their end. Players already in a lobby stay there until they leave. The lobby list
shows "The server is about to update. Try again in a few minutes." Drain mode lives in memory, so the new server
starts without it.

**How the deployment files reach the VM.** The VM holds no source and no git. Each deploy workflow copies the
`deploy/` folder **of the commit being deployed** to `/opt/wac/<env>/` (over the same SSH connection, before running
the script), so new images never run under an older compose file. The environment's `.env` is not in `deploy/` and
is never overwritten. The edge files are copied the same way and Caddy is reloaded when they changed.

The deploy script (`deploy/scripts/deploy.sh <env> <sha> [--force]`, run on the VM over SSH):

1. Pull the new images.
2. Unless `--force` or the environment has no drain wait: `POST /ops/drain`, then poll `GET /ops/status` until
   `runningMatches` is 0 or the wait runs out. If it runs out, call `POST /ops/resume`, report, and exit with an
   error; nothing is swapped and PROD takes players again. The script also resumes on any other failure or
   interruption before the swap (a shell `trap`); if the SSH session itself is lost, the runbook says to run
   `deploy.sh <env> --resume` by hand. (The calls go through a container on the `internal` network; the builder
   picks how, e.g. `docker compose exec game wget`.)
3. Set the image tag in the environment's `.env` and `docker compose up -d`; `migrate` runs, then the new `server`.
4. Wait for `server` to report healthy (`/health` on 8080, from inside the network), then print the new build id.

The TEST and PROD deploys share one Actions concurrency group per environment, so two deploys of one environment
never overlap.

### Abuse limits

Two layers: nginx stops floods before they reach .NET; the server enforces rules that need to know who a player is.

| Layer | Limit | Default | On breach |
| --- | --- | --- | --- |
| nginx | Concurrent `/hubs` connections per IP (`limit_conn`) | 8 | 503 |
| nginx | Requests to `/hubs` per IP (`limit_req`, covers negotiate and reconnect storms) | 5/s, burst 20 | 503 |
| server | Connections per IP (counted in `Hello`) | 8 | `TooManyConnections` |
| server | Connections in total | 500 | `ServerFull` |
| server | Open lobbies in total | 200 | `ServerFull` on `CreateLobby` |
| server | Existing limits (name lengths, one lobby, command size and count, 32 KB messages) | unchanged | as today |

The server's values are options (`Realtime:MaxConnectionsPerIp`, `Realtime:MaxConnections`, `Lobby:MaxOpenLobbies`),
validated at start. The per-IP count uses the forwarded client address; two players behind one home router share it,
so the default leaves room for a few tabs each.

New refusal codes, added to `OperationErrors`, `docs/multiplayer-protocol.md` (*Refusals*) and the client's
sentences: `ServerDraining`, `ServerFull`, `TooManyConnections`. No protocol version bump: an older client shows its
generic sentence for an unknown code.

### Pipeline (GitHub Actions)

| Workflow | Trigger | Does |
| --- | --- | --- |
| `pr.yml` | Pull request | Game gate (`npm ci`, `npm test`, `npm run build`); server gate (`dotnet build`, `dotnet test`, Docker available on the runner; `npm ci` in `game-engine/` first so the AppHost test runs); builds the three images without pushing; **smoke test** (below). No secrets. |
| `main.yml` | Push to `main` | The same checks, then pushes the images (`<sha>`, `<sha>-test` for game) and deploys **TEST** (`environment: test`). |
| `promote.yml` | Started by hand with a commit | `environment: production`, which requires the owner's approval; runs `deploy.sh prod <sha>` with the drain. |

- The SSH private key, the VM's host key (pinned in `known_hosts`, never "accept any") and the host address are
  environment secrets of `test` and `production`.
- PR workflows use the plain `pull_request` trigger, never `pull_request_target`.
- The owner makes both gates required checks on `main` in the repository settings.

**Smoke test**: starts `deploy/compose.yaml` on the runner with the just-built images (an override replaces Caddy
with a published port), then a small Node script using `@microsoft/signalr` (already a dependency) connects through
nginx: loads `/`, opens `/hubs/game` over WebSocket, calls `Hello` and `ListLobbies`, and checks `/ops/status` is
**not** reachable through nginx. This catches nginx and compose mistakes that the unit tests cannot.

### Files

| Path | Holds |
| --- | --- |
| `deploy/compose.yaml` | One environment's stack (game, server, migrate, postgres), parameterised by `.env` |
| `deploy/edge/compose.yaml`, `deploy/edge/Caddyfile` | The edge proxy; host names from `.env` |
| `deploy/scripts/deploy.sh` | The deploy with drain |
| `deploy/README.md` | The runbook (below) |
| `game-engine/Dockerfile`, `game-engine/deploy/nginx.conf` | The game image |
| `.github/workflows/pr.yml`, `main.yml`, `promote.yml` | The pipeline |

The root `AGENTS.md` table gains `deploy/` and `.github/`; each project's `AGENTS.md` names what it now owns (the game
image and `__DEV_AIDS__`; the operations port, the new options and codes).

### Runbook (the owner's one-time steps, written out in `deploy/README.md`)

1. Hetzner account, paid by PayPal or SEPA (ask support first whether a new account can skip the card); a CX23 with
   Ubuntu 24.04 and the owner's SSH key; the Cloud Firewall rules above.
2. A domain (or a free dynamic-DNS name); A and AAAA records for `play.` and `test.` pointing at the VM.
3. On the VM: a `deploy` user with the SSH key, password and root login off, unattended security upgrades, 2 GB swap,
   Docker Engine with the compose plugin, `/opt/wac/` with the three `.env` files (passwords from `openssl rand`).
4. GitHub: environments `test` and `production` (the latter with the owner as required reviewer), their secrets,
   required checks on `main`, the `ghcr.io` packages made public after the first push.
5. First deploy: start `edge`, then run `main.yml`; promote the same commit to PROD.

## Testing

- **Server**: the operations port (reachable on 8081, not on 8080), drain mode refusing the three calls and letting a
  running match finish, each new limit and code, options validation. Real host through `WebApplicationFactory`, as
  the existing hub tests do.
- **Game**: the build id from `BUILD_ID`; `__DEV_AIDS__` true only in dev and `DEV_AIDS=true` builds; the PROD build
  free of dev aids; sentences for the new codes.
- **Pipeline**: the smoke test on every PR; `docker compose config` on the `deploy/` files.
- **Rung 4** (by hand, on PROD, written into the PR): two machines on different networks (one on a phone hotspot)
  play a whole match to the end; a deliberate network drop shows "Connection lost" and "Opponent left"; a hidden tab
  catches up; a PROD deploy started during a match waits for it, a new lobby during the wait is refused with the
  drain sentence, and the deploy finishes after the match.
- The same rung-1 checks once on TEST over the internet.

## Done when

- A PR shows both gates and the smoke test, green.
- A merge to `main` deploys TEST by itself; promoting the commit deploys PROD after approval, waiting for running
  matches.
- Rung 4 passes on PROD, noted in the rung-4 docs PR (see *Delivery*).
- Nothing but 22, 80 and 443 answers on the VM's address (checked with a port scan of the owner's own VM).

## Delivery

Suggested as three PRs, each with its own gates green:

1. **Pipeline on PRs**: `pr.yml` with both gates (no images yet). Useful at once and independent of hosting.
2. **Server and game changes**: `BUILD_ID`, `__DEV_AIDS__`, the operations port and drain, the abuse limits and codes,
   the protocol document.
3. **Deployment**: Dockerfile, nginx, `deploy/`, the smoke test, `main.yml`, `promote.yml`, the runbook. It merges on
   its gates and the smoke test: nothing can reach the VM before `main.yml` exists on `main`, and PROD only ever runs
   a commit that `main.yml` built and deployed to TEST.
4. **Rung 4**: after the owner's runbook steps, the first TEST deploy and the first promotion, a small docs PR records
   the rung-4 results and marks Phase 6 built in the roadmap spec.

## Left to the builder

- Exact nginx and Caddy directives, compose health checks, log rotation sizes, the image base tags (pinned, not
  `latest`; never preview or nightly).
- How the deploy script reaches the operations port from inside the network.
- Whether the operations endpoints sit behind a shared secret in addition to the private port (not required by this
  design).
- The wording of the new sentences.

## Decisions

| Topic | Decision | By |
| --- | --- | --- |
| Host | One Hetzner Cloud CX23 VM for PROD and TEST, paid by PayPal or SEPA | Owner, 2026-12-06 |
| Environments | PROD and TEST | Owner, 2026-12-06 |
| PR checks | Both gates on every PR | Owner, 2026-12-06 |
| Game container | nginx | Owner, 2026-12-06 |
| Server, migrations, database | .NET containers and Postgres | Owner, 2026-12-06 |
| Edge | Caddy, automatic HTTPS | My call |
| Compose files | Hand-written in `deploy/`, Aspire kept for local runs | My call |
| Images | Built in GitHub Actions, `ghcr.io`, SDK container support for .NET | My call |
| Draining | Operations port 8081, deploy script waits up to 45 min on PROD, resumes on timeout or failure | My call |
| Deployment files on the VM | Copied from the deployed commit on every deploy; no git or source on the VM | My call |
| Rung 4 | Recorded in a docs PR after the deployment PR merges; no branch deploys | My call |
| Dev aids on TEST | Yes, via `__DEV_AIDS__` and a `-test` game image | My call |
| Abuse limits | nginx per-IP limits plus server caps and three new codes | My call |
| One environment | PROD only; every merge deploys after the owner's approval; Caddy in the same compose project | Owner, 2026-12-08 |
