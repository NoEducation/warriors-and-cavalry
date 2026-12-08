# Internet Play (Phase 6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two players on different networks play a whole match through a hosted server: one Hetzner VM runs PROD and TEST behind Caddy, the game is served by nginx, and GitHub Actions checks every PR, deploys TEST on merge and promotes to PROD after approval without cutting matches.

**Architecture:** The server gains abuse limits, a drain mode and a private operations port (8081). The game gains a build id from CI and a `__DEV_AIDS__` flag. New deployment files (`deploy/`, `game-engine/Dockerfile`, `.github/workflows/`) build three images (game on nginx, server, migrate) in Actions, push them to `ghcr.io`, and run one compose stack per environment on the VM. A deploy script drains the server before swapping containers.

**Tech Stack:** .NET 10 / ASP.NET Core / SignalR (xUnit v3 tests on Microsoft.Testing.Platform), TypeScript / Vite / Vitest, Docker Compose, nginx, Caddy, Postgres 18, GitHub Actions, bash.

**Spec:** `docs/superpowers/specs/2026-12-06-internet-play-design.md`. Read it first; this plan argues from it.

## Global Constraints

- No new npm or NuGet packages. Actions: only `actions/checkout`, `actions/setup-node`, `actions/setup-dotnet` (first-party); SSH and `docker login` are plain shell.
- Commits: small, prefixed by area (`server:`, `game:`, `multiplayer:`, `deploy:`, `ci:`, `docs:`, `repo:`). **No `Co-Authored-By` trailer and no AI or tool attribution** in commits or PRs (root `AGENTS.md` overrides any default).
- PRs are drafted with the `pr-description` skill. Before each PR, run the gate of every project touched, on the committed HEAD: game `npm test` + `npm run build` (from `game-engine/`); server `dotnet build` + `dotnet test` (from `backend-server/`, Docker running, nothing on port 5180).
- TypeScript file names kebab-case. C#: one public type per file, XML doc on every public member, options classes validated at start, no constants scattered for configuration.
- New refusal codes exactly: `ServerDraining`, `ServerFull`, `TooManyConnections`. No protocol version bump (stays 3).
- Defaults exactly: `Realtime:MaxConnectionsPerIp` 8, `Realtime:MaxConnections` 500, `Lobby:MaxOpenLobbies` 200, `Operations:Port` 8081; nginx `limit_conn` 8 per IP on `/hubs/`, `limit_req` 5 r/s burst 20; PROD drain wait 45 minutes (2700 s), TEST 0.
- Ports: server public 8080, operations 8081, never published; only Caddy publishes 80/443. Image base tags pinned, never `latest`, preview or nightly.
- Images: `ghcr.io/noeducation/warriors-and-cavalry/{game,server,migrate}`, tag = the 7-character short commit (`git rev-parse --short=7 HEAD`); game also `<sha>-test` (dev aids on).
- PR workflows use `pull_request`, never `pull_request_target`, and no secrets.

## Review Focus

1. **The server container is replaced while nginx keeps running**: nginx must re-resolve `server` instead of proxying to the old container's IP. → Task 11's smoke script restarts `server` and says Hello again through nginx.
2. **A drain that times out or is interrupted**: PROD must not stay drained. → Task 12's rehearsal holds a match, deploys with a 5 s wait, expects failure and `draining: false`.
3. **Every player counted as nginx's address**: if forwarded headers are not honoured, the 9th player anywhere is refused. → Task 5 test: two connections with different `X-Forwarded-For` are counted apart.
4. **A rename (second `Hello`) at the per-IP limit, and a freed slot after disconnect**: neither must be refused. → Task 5 tests.
5. **The very first deploy, when no server runs yet**: the script must skip the drain, not fail on it. → Task 12's rehearsal starts from an empty directory.

---

## PR 1 — Checks on every pull request

Branch `claude/internet-play` (holds the spec and this plan).

### Task 1: Reusable checks workflow and the PR trigger

**Files:**
- Create: `.github/workflows/checks.yml` (`on: workflow_call`), `.github/workflows/pr.yml` (`on: pull_request`, calls `checks.yml`)
- Modify: `AGENTS.md` (root table: add a `.github/` row: "GitHub Actions: checks on PRs, deploys (Phase 6)")

**Interfaces:**
- Produces: `checks.yml` with jobs `game` and `server`, callable from other workflows (`uses: ./.github/workflows/checks.yml`). Later tasks add steps to it.

- [ ] **Step 1: Write `checks.yml`.** `permissions: contents: read`. Job `game` (ubuntu-latest, `working-directory: game-engine`): checkout, `setup-node` with `node-version: 22` and npm cache on `game-engine/package-lock.json`, `npm ci`, `npm test`, `npm run build`. Job `server` (ubuntu-latest): checkout, `setup-dotnet` with `global-json-file: backend-server/global.json`, `setup-node` 22, `npm ci` in `game-engine/` (the AppHost test runs the game), then in `backend-server/`: `dotnet build`, `dotnet test`. Docker is preinstalled on the runner; nothing else listens on 5180.
- [ ] **Step 2: Write `pr.yml`.** `on: pull_request: branches: [main]`, `concurrency: { group: pr-${{ github.event.pull_request.number }}, cancel-in-progress: true }`, one job `checks: uses: ./.github/workflows/checks.yml`. No `secrets:`.
- [ ] **Step 3: Commit** `ci: both gates on every pull request`.
- [ ] **Step 4: Push the branch and open the PR** (with the `pr-description` skill; it holds the spec, the plan and the workflows). Expected: the `game` and `server` jobs appear and pass. If `dotnet test` fails only on the runner, fix it here (a test that assumed Windows, a timeout) before moving on.
- [ ] **Step 5: Tell the owner** to make `checks / game` and `checks / server` required status checks on `main` (repository settings, branch protection). Only they can.

---

## PR 2 — Server and game changes

Branch `claude/internet-play-server` from `main` after PR 1 merges.

### Task 2: Build id from CI

**Files:**
- Modify: `game-engine/vite.config.ts`, `game-engine/tests/vite-config.test.ts`, `game-engine/src/multiplayer/build-id.ts` (comment only)

**Interfaces:**
- Produces: `export function resolveBuildId(fromEnv: string | undefined, fromGit: () => string): string` in `vite.config.ts`; `define.__BUILD_ID__` uses `resolveBuildId(process.env.BUILD_ID, buildId)`.

- [ ] **Step 1: Failing tests** in `vite-config.test.ts`, `describe('resolveBuildId')`:
  - `resolveBuildId('a1b2c3d', () => 'zzz')` → `'a1b2c3d'`, and the git function is not called (pass `() => { throw new Error('git asked'); }`).
  - `resolveBuildId(undefined, () => 'f00ba12')` → `'f00ba12'`; `resolveBuildId('', ...)` and `resolveBuildId('   ', ...)` also fall back to git.
- [ ] **Step 2:** `npx vitest run tests/vite-config.test.ts` → FAIL (`resolveBuildId` is not exported).
- [ ] **Step 3: Implement** `resolveBuildId` (trimmed env value if non-blank, else `fromGit()`), and use it in `define`. Update `build-id.ts`'s header comment: CI passes `BUILD_ID`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5: Commit** `game: the build id comes from BUILD_ID when CI sets it`.

### Task 3: The dev aids flag

**Files:**
- Create: `game-engine/src/game/dev-aids.ts`
- Modify: `game-engine/vite.config.ts`, `game-engine/tests/vite-config.test.ts`, `game-engine/src/game/game.ts:128`, `game-engine/src/game/game-launcher.ts:60`, `game-engine/src/game/online-match.ts:89` and `:141`, `.github/workflows/checks.yml`, `game-engine/AGENTS.md`

**Interfaces:**
- Produces: `export function devAidsEnabled(command: 'serve' | 'build', flag: string | undefined): boolean` in `vite.config.ts`; `export const DEV_AIDS: boolean` in `src/game/dev-aids.ts` (reads `declare const __DEV_AIDS__: boolean | undefined`, false when undefined, as `build-id.ts` does). `defineConfig` becomes the function form `defineConfig(({ command }) => ({ ... }))` so `command` is known.

- [ ] **Step 1: Failing tests**, `describe('devAidsEnabled')`: `('serve', undefined)` → true; `('build', undefined)` → false; `('build', 'true')` → true; `('build', 'false')` → false; `('build', 'yes')` → false (only the exact string `true` turns them on).
- [ ] **Step 2:** `npx vitest run tests/vite-config.test.ts` → FAIL.
- [ ] **Step 3: Implement** `devAidsEnabled`, add `__DEV_AIDS__: JSON.stringify(devAidsEnabled(command, process.env.DEV_AIDS))` to `define`, add `dev-aids.ts`, replace the four `import.meta.env.DEV` checks with `DEV_AIDS`. Vitest runs as `serve`, so tests that relied on dev aids keep them.
- [ ] **Step 4:** `npm test` → PASS; `npm run build` → PASS.
- [ ] **Step 5: Prove the PROD build strips them:** `grep -rl "Download match log" dist` prints nothing; `DEV_AIDS=true npm run build && grep -rl "Download match log" dist` prints a file. (Bash; on PowerShell set `$env:DEV_AIDS='true'` and use `Select-String`.)
- [ ] **Step 6: Add that check to CI:** in `checks.yml` job `game`, after `npm run build`: `! grep -rq "Download match log" dist` with the step name "PROD build has no dev aids".
- [ ] **Step 7:** In `game-engine/AGENTS.md`, wherever dev builds or `import.meta.env.DEV` gate the debug aids, say `DEV_AIDS` (`src/game/dev-aids.ts`): on in `npm run dev` and in builds with `DEV_AIDS=true` (the TEST image), off in PROD builds.
- [ ] **Step 8: Commit** `game: dev aids follow DEV_AIDS, on for the dev server and TEST builds`.

### Task 4: The three new refusal codes, both sides

**Files:**
- Modify: `backend-server/src/WarriorsAndCavalry.Shared/Results/OperationErrors.cs`, `docs/multiplayer-protocol.md` (*Refusals*), `game-engine/src/game/lobby-text.ts`, `game-engine/src/game/match-end-text.ts`, `game-engine/tests/lobby-text.test.ts`, `game-engine/tests/match-end-text.test.ts`

**Interfaces:**
- Produces: `OperationErrors.ServerDraining`, `OperationErrors.ServerFull`, `OperationErrors.TooManyConnections` (codes equal to the property names).

- [ ] **Step 1: Failing game tests:**
  - `lobbyRefusalText('ServerDraining')` → `'The server is about to update. Try again in a few minutes.'` (the spec's sentence); `lobbyRefusalText('ServerFull')` → `'The server is full right now. Try again later.'`
  - `onlineFailureText({ _tag: 'HubCallFailed', method: 'Hello', message: 'TooManyConnections' })` → `'Too many connections from your network. Close another tab and try again.'`; the same with `'ServerFull'` → `'The server is full right now. Try again later.'` (Build the failure value the way the existing `match-end-text.test.ts` cases do.)
- [ ] **Step 2:** `npx vitest run tests/lobby-text.test.ts tests/match-end-text.test.ts` → FAIL.
- [ ] **Step 3: Implement:** two entries in `REFUSALS`; two `includes` checks in the `HubCallFailed` case before the generic sentence.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5: Server codes:** add the three properties to `OperationErrors` with XML docs: `ServerDraining` "Creating, joining or starting while the server drains before an update"; `ServerFull` "A connection or a lobby over the server's total limit"; `TooManyConnections` "A Hello from an address that already has the most connections allowed".
- [ ] **Step 6: Protocol document:** add the three codes to the *Refusals* table with the calls that give them (`CreateLobby`, `JoinLobby`, `StartMatch` → `ServerDraining`; `Hello`, `CreateLobby` → `ServerFull`; `Hello` → `TooManyConnections`). Add a status value "**P6** = Phase 6, internet play" to the legend at the top and use it for these rows. Note under the table that no version bump is needed: older clients show their generic sentence.
- [ ] **Step 7:** `dotnet build` (from `backend-server/`) → succeeds.
- [ ] **Step 8: Commit** `multiplayer: ServerDraining, ServerFull and TooManyConnections codes`.

### Task 5: Connection limits in Hello

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.Server/Realtime/ConnectionLimitsOptions.cs`, `backend-server/tests/WarriorsAndCavalry.Server.Tests/Realtime/ConnectionLimitTests.cs`
- Modify: `backend-server/src/WarriorsAndCavalry.Server/Realtime/ConnectionRegistry.cs`, `GameHub.cs` (`Hello`), `RealtimeFeature.cs`, `backend-server/src/WarriorsAndCavalry.Server/appsettings.json`, `backend-server/tests/WarriorsAndCavalry.Server.Tests/ServerFactory.cs` (optional headers)

**Interfaces:**
- Consumes: `OperationErrors.TooManyConnections`, `OperationErrors.ServerFull` (Task 4).
- Produces:
  - `public sealed class ConnectionLimitsOptions { const string Section = "Realtime"; [Range(1, 1000)] int MaxConnectionsPerIp = 8; [Range(1, 100_000)] int MaxConnections = 500; }`, registered with `BindConfiguration(...).ValidateDataAnnotations().ValidateOnStart()` in `AddRealtime`.
  - `ConnectionRegistry(IOptions<ConnectionLimitsOptions> limits)`; `public OperationResult<Player> Register(string connectionId, string? displayName, string? buildId, IPAddress? address)`; `public int Count { get; }`.
  - `GameHub.Hello` returns `OperationResult<HelloResult>`; the address is `Context.GetHttpContext()?.Connection.RemoteIpAddress`.
  - `ServerFactory.CreateHubConnection(IDictionary<string, string>? headers = null)` sets `options.Headers` for the test connection.

- [ ] **Step 1: Failing tests** in `ConnectionLimitTests` (real host via `ServerFactory`, the existing `PostgresContainer` fixture, `TestPlayer`). Under `TestServer` the remote address is null, so all test connections share one address bucket:
  - `AThirdConnectionFromOneAddress_IsRefused`: settings `Realtime:MaxConnectionsPerIp=2`; two players connect; the third's `Hello` throws `Refused` with `Code == "TooManyConnections"`.
  - `ARename_AtTheLimit_IsNotRefused`: limit 2, two players; the second calls `Hello` again with a new name → succeeds, same player id.
  - `AClosedConnection_FreesItsPlace`: limit 2, two players; dispose one; a new player connects.
  - `PastTheTotal_IsServerFull`: settings `Realtime:MaxConnections=2`, `Realtime:MaxConnectionsPerIp=10`; third `Hello` → `ServerFull`.
  - `ForwardedAddresses_AreCountedApart`: settings `FORWARDEDHEADERS_ENABLED=true`, limit 1; two connections with `X-Forwarded-For: 203.0.113.1` and `203.0.113.2` both say Hello; a third with `203.0.113.1` → `TooManyConnections`. (If the host does not pick the setting up through `UseSetting`, set `ASPNETCORE_FORWARDEDHEADERS_ENABLED` for the test the same way the compose file does, and say so in the test's comment.)
  `TestPlayer.Connect` gains an optional `headers` parameter passed to `CreateHubConnection`.
- [ ] **Step 2:** `dotnet test --project tests/WarriorsAndCavalry.Server.Tests --filter-class "*ConnectionLimitTests"` → FAIL (build errors first is fine).
- [ ] **Step 3: Implement.** In `Register`: an already-registered connection is updated as today and never refused; a new one is refused with `ServerFull` when `Count >= MaxConnections`, else with `TooManyConnections` when the connections already registered from the same address (null counts as one address) reach `MaxConnectionsPerIp`. Keep the per-address counts consistent under concurrency (a lock around register/remove is fine: Hello is rare). `Remove` releases the slot. Add the `Realtime` keys to `appsettings.json`: `"Realtime": { "MaxConnectionsPerIp": 8, "MaxConnections": 500 }` (the section already exists in Development for `SimulatedLatency`; keep both).
- [ ] **Step 4:** Same command → PASS. Then the whole server suite: `dotnet test` → PASS (existing hub tests still say Hello).
- [ ] **Step 5: Commit** `server: connection limits per address and in total at Hello`.

### Task 6: Lobby cap and drain mode

**Files:**
- Modify: `backend-server/src/WarriorsAndCavalry.Lobby/Application/LobbyOptions.cs`, `LobbyRegistry.cs`, `ILobbyService.cs`, `LobbyService.cs`, `backend-server/src/WarriorsAndCavalry.Lobby/LobbyModule.cs`, `backend-server/src/WarriorsAndCavalry.Server/appsettings.json`, `backend-server/tests/WarriorsAndCavalry.Lobby.Tests/Application/LobbyTests.cs`
- Create: `backend-server/tests/WarriorsAndCavalry.Server.Tests/Lobby/DrainTests.cs`

**Interfaces:**
- Consumes: `OperationErrors.ServerFull`, `OperationErrors.ServerDraining` (Task 4).
- Produces:
  - `LobbyOptions.MaxOpenLobbies` (`[Range(1, 10_000)]`, default 200).
  - `LobbyRegistry(int capacity, int maxOpenLobbies)`; `Create` refuses `ServerFull` when the open lobbies already number `maxOpenLobbies`.
  - On `ILobbyService`: `bool Draining { get; }`, `void Drain()`, `void Resume()` (both idempotent, thread-safe; `Volatile` or `Interlocked` on a field).

- [ ] **Step 1: Failing tests.**
  - `LobbyTests`: field becomes `new LobbyRegistry(capacity: 2, maxOpenLobbies: 2)`; new `Create_PastTheMaxOpenLobbies_IsServerFull`: ann and bob each create one; cid's `Create` → `OperationErrors.ServerFull`; after ann leaves, cid's `Create` succeeds.
  - `DrainTests` (real host, `TestClock` so the test closes turns): `WhileDraining_CreateJoinAndStart_AreRefused`: ann creates a lobby, bob joins; resolve `ILobbyService` from `factory.Services` and `Drain()`; cid's `CreateLobby` → `ServerDraining`; ann's `StartMatch` → `ServerDraining`; a lobby made before by dan, eve's `JoinLobby` → `ServerDraining`. `ARunningMatch_PlaysOnWhileDraining`: start a match (both ready), `Drain()`, `factory.CloseDueTurns()`, both players still receive the next `TurnClosed`. `Resume_TakesLobbiesAgain`: `Drain()`, `Resume()`, `CreateLobby` succeeds.
- [ ] **Step 2:** `dotnet test --project tests/WarriorsAndCavalry.Lobby.Tests` and `dotnet test --project tests/WarriorsAndCavalry.Server.Tests --filter-class "*DrainTests"` → FAIL.
- [ ] **Step 3: Implement.** `LobbyService.Create`, `Join` and `Start` return `ServerDraining` first when `Draining`. Log drain and resume at Information (`"Draining: new lobbies and matches refused"`, `"Resumed"`). `LobbyModule` passes `MaxOpenLobbies`. `appsettings.json`: `"Lobby": { "Capacity": 2, "MaxOpenLobbies": 200 }`.
- [ ] **Step 4:** Both commands → PASS.
- [ ] **Step 5: Commit** `server: lobby cap and drain mode`.

### Task 7: The operations port

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.Server/Operations/OperationsFeature.cs` (`AddOperations`, `MapOperations`), `Operations/OperationsOptions.cs`, `Operations/OpsStatus.cs`, `backend-server/tests/WarriorsAndCavalry.Server.Tests/Operations/OperationsTests.cs`
- Modify: `backend-server/src/WarriorsAndCavalry.Server/Program.cs`, `appsettings.json`, `backend-server/AGENTS.md`

**Interfaces:**
- Consumes: `ILobbyService.Draining/Drain/Resume/List()` (Task 6), `IMatchService.Describe()`, `ConnectionRegistry.Count` (Task 5).
- Produces:
  - `OperationsOptions { const string Section = "Operations"; [Range(0, 65535)] int Port = 8081; }`.
  - `public sealed record OpsStatus(bool Draining, int OpenLobbies, int RunningMatches, int Connections)`, serialised camelCase (`{ "draining": …, "openLobbies": …, "runningMatches": …, "connections": … }`).
  - `GET /ops/status` → `OpsStatus`; `POST /ops/drain` and `POST /ops/resume` → `OpsStatus` after the change. All three answer **404** unless `HttpContext.Connection.LocalPort == Operations:Port` (an endpoint filter on the route group). In containers the server listens on both ports via `ASPNETCORE_HTTP_PORTS=8080;8081` (Task 10).

- [ ] **Step 1: Failing tests** (`OperationsTests`, real host):
  - `OnThePublicPort_OpsAreNotFound`: default settings (port 8081; `TestServer` requests have local port 0) → `GET /ops/status`, `POST /ops/drain` both 404, and `ILobbyService.Draining` stays false.
  - `OnTheOpsPort_StatusCountsWhatRuns`: setting `Operations:Port=0` (so test requests count as the ops port); ann creates a lobby; `GET /ops/status` → `{ draining: false, openLobbies: 1, runningMatches: 0, connections: 1 }`.
  - `DrainThenResume`: `Operations:Port=0`; `POST /ops/drain` → `draining: true`, and a player's `CreateLobby` → `ServerDraining`; `POST /ops/drain` again → still true (idempotent); `POST /ops/resume` → `draining: false`.
  - `RunningMatches_CountsAStartedMatch`: `Operations:Port=0`; two players start a match → `runningMatches: 1`.
- [ ] **Step 2:** `dotnet test --project tests/WarriorsAndCavalry.Server.Tests --filter-class "*OperationsTests"` → FAIL.
- [ ] **Step 3: Implement** the feature folder as the other host folders are (`Realtime/`), options validated at start, and call `builder.Services.AddOperations()` and `app.MapOperations()` from `Program.cs`. `appsettings.json`: `"Operations": { "Port": 8081 }`. `runningMatches` = `IMatchService.Describe().Count`.
- [ ] **Step 4:** Same command → PASS; then `dotnet build` and `dotnet test` (whole suite) → PASS.
- [ ] **Step 5:** `backend-server/AGENTS.md`: under the host's folders add `Operations/` (port 8081, never published, `/ops/status|drain|resume`, 404 on any other port); list the new options (`Realtime:MaxConnectionsPerIp`, `Realtime:MaxConnections`, `Lobby:MaxOpenLobbies`, `Operations:Port`).
- [ ] **Step 6: Commit** `server: operations port with status, drain and resume`.
- [ ] **Step 7: Gates and PR.** Both gates on HEAD (`npm test`, `npm run build`, `dotnet build`, `dotnet test`), all green; open PR 2 with the `pr-description` skill. The PR checks from PR 1 run too.

---

## PR 3 — Deployment

Branch `claude/internet-play-deploy` from `main` after PR 2 merges.

### Task 8: The game image (nginx)

**Files:**
- Create: `game-engine/Dockerfile`, `game-engine/deploy/nginx.conf`
- Modify: `game-engine/.dockerignore` (add `tests`, `coverage` if present; keep `node_modules`, `dist`), `game-engine/AGENTS.md`

**Interfaces:**
- Produces: an image built with `docker build --build-arg BUILD_ID=<sha> --build-arg DEV_AIDS=<true|false> game-engine` that serves on port 80 and proxies `/hubs/` to `server:8080`.

- [ ] **Step 1: Dockerfile.** Stage `build`: `node:22-bookworm-slim` (pinned minor), `ARG BUILD_ID`, `ARG DEV_AIDS=false`, `ENV` both, `npm ci`, `npm run build`. Stage `runtime`: `nginx:<pinned>-alpine`, copy `dist/` to `/usr/share/nginx/html`, `deploy/nginx.conf` to `/etc/nginx/conf.d/default.conf`. No `BUILD_ID` default: an image built without one says `dev`.
- [ ] **Step 2: nginx.conf** (it is included inside `http {}` by the image's main config):
  - `limit_conn_zone $binary_remote_addr zone=hubconn:10m;` and `limit_req_zone $binary_remote_addr zone=hubreq:10m rate=5r/s;`
  - `real_ip_header X-Forwarded-For; set_real_ip_from 172.16.0.0/12; set_real_ip_from 10.0.0.0/8; set_real_ip_from 192.168.0.0/16;` (Docker networks; only Caddy and the runner reach nginx).
  - `resolver 127.0.0.11 valid=10s ipv6=off;` and in `/hubs/`: `set $server http://server:8080; proxy_pass $server;` **so a replaced server container is found again** (Review Focus 1). `proxy_http_version 1.1`, `Upgrade`/`Connection` headers (with the usual `map $http_upgrade $connection_upgrade`), `proxy_set_header Host $host`, `X-Forwarded-For $proxy_add_x_forwarded_for`, `X-Forwarded-Proto $http_x_forwarded_proto` (Caddy sets it), `proxy_read_timeout 3600s; proxy_send_timeout 3600s;`, `limit_conn hubconn 8; limit_req zone=hubreq burst=20 nodelay;`, `limit_conn_status 503; limit_req_status 503;`.
  - `/` : `try_files $uri /index.html;`; `location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }`; `index.html` with `Cache-Control: no-cache`. Nothing else is proxied.
- [ ] **Step 3: Build it:** `docker build -t wac-game:local --build-arg BUILD_ID=local game-engine` → succeeds. `docker run --rm wac-game:local nginx -t` fails only because `server` is not resolvable? It must **not** fail: with the variable `proxy_pass`, nginx starts without the upstream. Run `docker run --rm -d -p 8088:80 --name wac-game-check wac-game:local`, `curl -s localhost:8088/ | grep -q '<!doctype html>'` (case-insensitive), `curl -s -o /dev/null -w '%{http_code}' localhost:8088/hubs/game/negotiate` → `502`, then `docker rm -f wac-game-check`.
- [ ] **Step 4:** `game-engine/AGENTS.md`: the game image (`Dockerfile`, `deploy/nginx.conf`), its build args `BUILD_ID` and `DEV_AIDS`.
- [ ] **Step 5: Commit** `deploy: the game image on nginx`.

### Task 9: The .NET images

**Files:**
- Modify: `backend-server/src/WarriorsAndCavalry.Server/WarriorsAndCavalry.Server.csproj` (no change needed if the Web SDK publishes containers as is; add `<ContainerRepository>` only if the default name must change), `.github/workflows/checks.yml`

**Interfaces:**
- Produces: the commands, used by Tasks 11 and 13:
  - `dotnet publish src/WarriorsAndCavalry.Server -c Release /t:PublishContainer -p:ContainerRepository=<repo>/server -p:ContainerImageTags=<tag>`
  - the same for `src/WarriorsAndCavalry.Migrations` with `<repo>/migrate`. Base images: the SDK defaults (`mcr.microsoft.com/dotnet/aspnet:10.0` / `runtime:10.0`), non-root user `app`, port 8080.

- [ ] **Step 1:** From `backend-server/`: run both commands with `<repo>=wac` and `<tag>=local` → images `wac/server:local` and `wac/migrate:local` in the local Docker.
- [ ] **Step 2:** `docker run --rm wac/server:local` starts and logs that it listens on `http://[::]:8080` (it then fails on the missing database: expected). `docker image inspect wac/server:local --format '{{.Config.User}}'` → `app` (or its UID).
- [ ] **Step 3: Commit** (only if the csproj changed) `server: container publishing settings`.

### Task 10: The environment stack and the edge

**Files:**
- Create: `deploy/compose.yaml`, `deploy/.env.example`, `deploy/edge/compose.yaml`, `deploy/edge/Caddyfile`, `deploy/edge/.env.example`
- Modify: `AGENTS.md` (root table: `deploy/` row: "Production: compose stacks, the edge proxy, the deploy script, the runbook")

**Interfaces:**
- Consumes: the images of Tasks 8–9.
- Produces: `.env` keys (all required, no defaults in compose for secrets): `IMAGE_REPO` (e.g. `ghcr.io/noeducation/warriors-and-cavalry`), `IMAGE_TAG`, `GAME_TAG` (`<sha>` on PROD, `<sha>-test` on TEST), `ASPNETCORE_ENVIRONMENT` (`Production`/`Staging`), `POSTGRES_PASSWORD`, `EDGE_ALIAS` (`wac-prod-game` / `wac-test-game`), `DRAIN_SECONDS` (2700 / 0). Edge `.env`: `PROD_HOST`, `TEST_HOST`, `ACME_EMAIL`. External network name `edge`.

- [ ] **Step 1: `deploy/compose.yaml`:**
  - `postgres`: `postgres:18-alpine` (pinned), `POSTGRES_PASSWORD`, `POSTGRES_DB: game`, named volume `pgdata` at `/var/lib/postgresql`, healthcheck `pg_isready -U postgres -d game`, network `internal`.
  - `migrate`: `${IMAGE_REPO}/migrate:${IMAGE_TAG}`, `ConnectionStrings__gamedb: Host=postgres;Port=5432;Username=postgres;Password=${POSTGRES_PASSWORD};Database=game`, `depends_on: postgres: condition: service_healthy`, `restart: "no"`.
  - `server`: `${IMAGE_REPO}/server:${IMAGE_TAG}`, the same connection string, `ASPNETCORE_ENVIRONMENT`, `ASPNETCORE_HTTP_PORTS: "8080;8081"`, `ASPNETCORE_FORWARDEDHEADERS_ENABLED: "true"`, `depends_on: migrate: condition: service_completed_successfully`, `restart: unless-stopped`, no `ports:`.
  - `game`: `${IMAGE_REPO}/game:${GAME_TAG}`, `depends_on: [server]`, `restart: unless-stopped`, networks `internal` and `edge` (with `aliases: ["${EDGE_ALIAS}"]`), no `ports:`.
  - `x-logging` anchor on every service: `json-file`, `max-size: 10m`, `max-file: "3"`.
  - Networks: `internal: {}`, `edge: { external: true }`.
- [ ] **Step 2: `deploy/edge/`:** `caddy:2-alpine` pinned to a minor, ports `80:80`, `443:443`, `443:443/udp`, volumes `caddy_data`, `caddy_config`, `./Caddyfile:/etc/caddy/Caddyfile:ro`, env from `.env`, network `edge` declared here as `edge: { name: edge }` (this project creates it; the stacks use it as external). Caddyfile: global `{ email {$ACME_EMAIL} }`; `{$PROD_HOST} { reverse_proxy wac-prod-game:80 }`; `{$TEST_HOST} { reverse_proxy wac-test-game:80 }`. Caddy sets `X-Forwarded-For` and `X-Forwarded-Proto` by itself.
- [ ] **Step 3: `.env.example` files** with every key, placeholder values, and a comment per key; no real secrets.
- [ ] **Step 4: Validate:** `cp deploy/.env.example deploy/.env && docker compose -f deploy/compose.yaml config -q` → exit 0; same for the edge; `docker run --rm -v "$PWD/deploy/edge/Caddyfile:/etc/caddy/Caddyfile:ro" -e PROD_HOST=play.example.com -e TEST_HOST=test.example.com -e ACME_EMAIL=a@example.com caddy:<pinned> caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile` → "Valid configuration". Delete the copied `.env` files; add `deploy/**/.env` to the root `.gitignore`.
- [ ] **Step 5: Commit** `deploy: compose stack per environment and the Caddy edge`.

### Task 11: The smoke test

**Files:**
- Create: `game-engine/scripts/smoke-test.mjs`, `deploy/scripts/smoke.sh`, `deploy/compose.smoke.yaml`
- Modify: `.github/workflows/checks.yml` (job `images`)

**Interfaces:**
- Consumes: Tasks 8–10.
- Produces:
  - `node game-engine/scripts/smoke-test.mjs <baseUrl> [--hold-match]`: exits 0 when every check passes, 1 with a message otherwise. With `--hold-match` it starts a match between two connections, prints `MATCH_RUNNING`, and keeps the connections open until killed.
  - `deploy/scripts/smoke.sh <tag>`: builds nothing; runs the stack from images tagged `<tag>` under project name `wac-smoke`, runs the checks, tears down (`down -v`) on exit.
  - Job `images` in `checks.yml`: builds the three images tagged `${{ github.sha }}` short form (and `-test` for game), runs `smoke.sh`. Outputs nothing; no push.

- [ ] **Step 1: `compose.smoke.yaml`** (override): `game` gains `ports: ["8080:80"]`; `edge` network becomes a normal network (`external: false`) so no Caddy is needed.
- [ ] **Step 2: `smoke-test.mjs`** (Node 22, ESM, imports `@microsoft/signalr` from the game's `node_modules`; reads `PROTOCOL_VERSION` from `src/multiplayer/protocol.ts` with a regex). Checks, in order:
  1. `GET /` → 200 and the body contains `<div` and `type="module"`.
  2. A `HubConnection` to `/hubs/game` with `transport: WebSockets` starts; `invoke('Hello', { protocolVersion, buildId: 'smoke', displayName: 'Smoke' })` → `{ ok: true }`; `invoke('ListLobbies')` → `{ ok: true }`.
  3. `GET /ops/status` through nginx → the body does **not** contain `runningMatches` (nginx serves `index.html` there).
  4. With `--hold-match`: a second connection; first `CreateLobby`, second `JoinLobby`, first `StartMatch`, both `MatchReady` with the `matchId` from `MatchStarting`; print `MATCH_RUNNING`; wait forever.
- [ ] **Step 3: `smoke.sh`:** `set -euo pipefail`; write a temporary `.env` (`IMAGE_REPO=wac`, `IMAGE_TAG=$1`, `GAME_TAG=$1`, `ASPNETCORE_ENVIRONMENT=Staging`, random `POSTGRES_PASSWORD`, `EDGE_ALIAS=wac-smoke-game`, `DRAIN_SECONDS=0`); `docker compose -p wac-smoke -f deploy/compose.yaml -f deploy/compose.smoke.yaml --env-file <tmp> up -d`; wait up to 90 s for `GET /` and a Hello to pass (retry the node script); run `smoke-test.mjs http://localhost:8080`; **`docker compose ... restart server`**, wait, run `smoke-test.mjs` again (Review Focus 1); `trap` tears down with `down -v`.
- [ ] **Step 4: Run it locally** (Git Bash, Docker running): build the three images as `wac/*:local` (Tasks 8–9 commands, game with `BUILD_ID=local`), then `bash deploy/scripts/smoke.sh local` → ends with both passes and exit 0. Break `nginx.conf` on purpose (remove the `Upgrade` header) → the script fails at check 2; restore.
- [ ] **Step 5: CI job `images`** in `checks.yml` (needs `game` and `server`): checkout, `setup-dotnet`, `setup-node` 22, `npm ci` in `game-engine/`, `docker build` game twice (`DEV_AIDS=false` → `wac/game:<sha>`, `DEV_AIDS=true` → `wac/game:<sha>-test`), the two `dotnet publish /t:PublishContainer` commands with `<repo>=wac`, then `bash deploy/scripts/smoke.sh <sha>`. Also `docker compose -f deploy/edge/compose.yaml config -q` with the example env.
- [ ] **Step 6: Commit** `deploy: smoke test of the production stack in CI`.

### Task 12: The deploy script

**Files:**
- Create: `deploy/scripts/deploy.sh`, `deploy/scripts/rehearse.sh`
- Modify: `.github/workflows/checks.yml` (job `images`: run the rehearsal after the smoke test)

**Interfaces:**
- Consumes: the ops endpoints (Task 7), the compose stack (Task 10), `smoke-test.mjs --hold-match` (Task 11).
- Produces: `deploy.sh <env> <tag> [--force]` and `deploy.sh <env> --resume`, run from the environment directory's copy (`/opt/wac/<env>/scripts/deploy.sh`; it works in `$(dirname "$0")/..`, where `compose.yaml` and `.env` are). Exit 0 on a finished deploy; 1 on any failure, after resuming. Variables read from `.env`: `DRAIN_SECONDS`, `IMAGE_TAG`, `GAME_TAG`, `COMPOSE_PROJECT_NAME` (`wac-prod`/`wac-test`, also put in `.env.example`).

- [ ] **Step 1: Write `deploy.sh`** (`set -euo pipefail`):
  1. `<env>` must be `prod` or `test`; `<tag>` must match `^[0-9a-f]{7}$`.
  2. `ops()`: `docker compose exec -T game wget -qO- [--post-data=''] http://server:8081/ops/$1`. `game` has busybox `wget`; the `server` image has neither curl nor wget.
  3. Pull: write the new tags to a temporary copy of `.env` (`IMAGE_TAG=<tag>`, `GAME_TAG=<tag>` or `<tag>-test` on test), `docker compose --env-file <tmp> pull`.
  4. Drain, unless `--force` or `DRAIN_SECONDS` is 0 or `server` is not running (`docker compose ps --status running --services` lacks `server`: first deploy, Review Focus 5): `ops drain`; `trap 'ops resume >/dev/null || true' ERR INT TERM`; poll `ops status` every 5 s until `"runningMatches":0` or `DRAIN_SECONDS` pass; on timeout print "Matches still running after N s; resumed, nothing deployed" and exit 1.
  5. Swap: move the temporary `.env` into place, `docker compose up -d --remove-orphans`, clear the trap (the new server starts undrained).
  6. Health: poll `docker compose exec -T game wget -qO- http://server:8080/health` up to 120 s for `Healthy`; print `Deployed <env> <tag>`; on timeout exit 1 (no resume needed: the new server is not draining).
  `--resume`: `ops resume`, print the status, exit 0.
- [ ] **Step 2: Write `rehearse.sh <tag>`**: a temporary directory laid out like `/opt/wac/test` (copy `deploy/compose.yaml`, `deploy/compose.smoke.yaml`, `deploy/scripts/`, a `.env` with `COMPOSE_PROJECT_NAME=wac-rehearse`, `DRAIN_SECONDS=5`, the smoke override in `COMPOSE_FILE=compose.yaml:compose.smoke.yaml`). Then:
  1. **First deploy from nothing:** `deploy.sh test <tag>` → exit 0 (Review Focus 5).
  2. **Timeout resumes:** start `node game-engine/scripts/smoke-test.mjs http://localhost:8080 --hold-match` in the background, wait for `MATCH_RUNNING`; `deploy.sh test <tag>` → exit 1; `ops status` shows `"draining":false` and `"runningMatches":1` (Review Focus 2).
  3. **Drain completes:** kill the holder (both connections close, the match ends); `deploy.sh test <tag>` → exit 0.
  4. **Manual resume:** `ops drain`, `deploy.sh test --resume` → `"draining":false`.
  Tear down with `down -v` on exit. Tags in the rehearsal use the 7-character form: tag the locally built images with a 7-character tag too.
- [ ] **Step 3: Run locally:** `bash deploy/scripts/rehearse.sh <tag>` with the `wac/*` images from Task 11 → all four pass.
- [ ] **Step 4: Add the rehearsal to the `images` job** after the smoke test.
- [ ] **Step 5: Commit** `deploy: deploy script that drains first, with a rehearsal in CI`.

### Task 13: Push, deploy TEST, promote PROD

**Files:**
- Create: `.github/workflows/main.yml`, `.github/workflows/promote.yml`, `.github/workflows/deploy.yml` (`workflow_call`)

**Interfaces:**
- Consumes: `checks.yml` (Tasks 1, 3, 11, 12), `deploy.sh` (Task 12).
- Produces: `deploy.yml` inputs `environment` (`test`|`production`), `env_dir` (`test`|`prod`), `ref` (the full commit sha), `tag` (its 7-character form); secrets from the GitHub environment: `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`, `SSH_HOST`, `SSH_USER`.

- [ ] **Step 1: `main.yml`:** `on: push: branches: [main]`. Jobs: `checks` (uses `checks.yml`); `push` (needs checks; `permissions: packages: write, contents: read`): `docker login ghcr.io -u ${{ github.actor }} --password-stdin <<< "${{ secrets.GITHUB_TOKEN }}"`, build and push `game:<tag>`, `game:<tag>-test`, and the .NET images with `ContainerRegistry=ghcr.io`, `ContainerRepository=noeducation/warriors-and-cavalry/<name>`, `ContainerImageTags=<tag>` (`/t:PublishContainer` pushes when `ContainerRegistry` is set; it uses the docker login). Tag = `git rev-parse --short=7 HEAD`, set as a job output. `deploy-test` (needs push): `uses: ./.github/workflows/deploy.yml` with `environment: test`, `env_dir: test`, `ref: ${{ github.sha }}`, the tag, `secrets: inherit`.
- [ ] **Step 2: `deploy.yml`:** one job, `environment: ${{ inputs.environment }}`, `concurrency: { group: deploy-${{ inputs.env_dir }}, cancel-in-progress: false }`. Steps: checkout **at `inputs.ref`**, the deployed commit, so the copied `deploy/` files match its images; write the key to `~/.ssh/id_ed25519` (mode 600) and `SSH_KNOWN_HOSTS` to `~/.ssh/known_hosts` (no `StrictHostKeyChecking=no`, ever); `scp -r deploy/compose.yaml deploy/scripts` to `/opt/wac/<env_dir>/`; `scp deploy/edge/compose.yaml deploy/edge/Caddyfile` to `/opt/wac/edge/`, then over ssh `cd /opt/wac/edge && docker compose up -d && docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile`; then `ssh … /opt/wac/<env_dir>/scripts/deploy.sh <env_dir> <tag>`. `.env` files are never copied.
- [ ] **Step 3: `promote.yml`:** `on: workflow_dispatch` with input `commit` (full sha). A job checks that `commit` is on `main` (`git merge-base --is-ancestor`) and that the `game:<tag>` image exists (`docker manifest inspect`, logged in with the token, `packages: read`); then `uses: ./.github/workflows/deploy.yml` with `environment: production`, `env_dir: prod`, `ref: <commit>`, the tag, `secrets: inherit`. The `production` environment's required reviewer (the owner) gates the job.
- [ ] **Step 4: Check the workflows parse:** push the branch; the PR shows `checks` running (from `pr.yml`), and GitHub lists `main.yml` and `promote.yml` without "invalid workflow" errors on the Actions tab. They cannot run until merged.
- [ ] **Step 5: Commit** `ci: push images, deploy TEST on main, promote to PROD`.

### Task 14: The runbook

**Files:**
- Create: `deploy/README.md`

- [ ] **Step 1: Write the runbook** in the spec's order, every step a command or a console path the owner can follow, with the values from *Global Constraints*:
  1. Hetzner: account (PayPal or SEPA; ask support whether a new account can skip the card); CX23, Ubuntu 24.04, location Falkenstein/Nuremberg/Helsinki, the owner's SSH public key; Cloud Firewall inbound TCP 22, 80, 443 only (22 preferably from their own IP), attached to the server.
  2. Domain or a free dynamic-DNS name; A and AAAA records `play.` and `test.` → the VM.
  3. VM: `adduser deploy`, key in `~deploy/.ssh/authorized_keys`, `PasswordAuthentication no` and `PermitRootLogin no` in `/etc/ssh/sshd_config.d/`, `unattended-upgrades`, a 2 GB swap file, Docker Engine and the compose plugin from Docker's apt repository, `deploy` in the `docker` group; `/opt/wac/{edge,prod,test}` owned by `deploy`; each `.env` from its `.env.example` with `openssl rand -base64 32` passwords, `COMPOSE_PROJECT_NAME`, `DRAIN_SECONDS` 2700 (prod) / 0 (test).
  4. Edge first: copy `deploy/edge/` by hand once, `docker compose up -d`; `docker network ls` shows `edge`.
  5. GitHub: environments `test` and `production` (owner as required reviewer on `production`), each with `SSH_PRIVATE_KEY` (a new key pair used only for deploys, its public half in `authorized_keys`), `SSH_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 <host>`, checked against the Hetzner console), `SSH_HOST`, `SSH_USER=deploy`; after the first `main.yml` run, make the three `ghcr.io` packages public.
  6. First deploy: merge → `main.yml` deploys TEST; open `https://test.<domain>`; then Actions → Promote → the same commit → approve.
  7. Day to day: logs (`docker compose logs -f server`), status (`scripts/deploy.sh prod --resume` only after a lost SSH session during a drain; `docker compose exec -T game wget -qO- http://server:8081/ops/status`), a forced deploy (`deploy.sh prod <tag> --force`, cuts matches), the optional dashboard over `ssh -L`.
  8. Check from outside: `nmap -Pn <vm-ip>` from another network shows only 22, 80, 443.
- [ ] **Step 2: Commit** `docs: deployment runbook`.
- [ ] **Step 3: Gates and PR.** Both gates on HEAD plus `bash deploy/scripts/smoke.sh` and `rehearse.sh` locally, all green; open PR 3 with the `pr-description` skill. It merges on its checks (spec, *Delivery*).

---

## PR 4 — Rung 4 (after the owner's runbook steps)

### Task 15: Rung 4 and the roadmap

**Files:**
- Modify: `docs/superpowers/specs/2026-12-05-online-multiplayer-design.md` (Phase 6 → "built", with what was found), `docs/superpowers/specs/2026-12-06-internet-play-design.md` (status: built)

- [ ] **Step 1: The owner (with Claude reading along) runs rung 4 on PROD**, each noted with what was seen:
  - two machines on different networks (one on a phone hotspot) play a whole match to the end;
  - a network drop mid-match: "Connection lost" on the dropped side, "Opponent left" on the other;
  - a hidden tab for a minute catches up;
  - a promote started during a match waits; a new lobby during the wait shows the drain sentence; the deploy finishes after the match;
  - `nmap` from outside shows only 22, 80, 443;
  - the rung-1 checks once on TEST.
- [ ] **Step 2: Write the results** into the roadmap spec's Phase 6 section (the way Phases 4 and 5 record theirs) and mark both specs built.
- [ ] **Step 3: Commit** `docs: Phase 6 built, rung 4 results`, open PR 4 with the `pr-description` skill.
