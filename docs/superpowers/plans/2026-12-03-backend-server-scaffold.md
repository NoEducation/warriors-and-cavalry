# Backend Server Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A clean, buildable `backend-server/` solution. One Aspire command runs Postgres, migrations, an ASP.NET Core
server with a SignalR hub, and the existing Vite game client. The same AppHost publishes a Docker Compose system.

**Architecture:** An Aspire AppHost orchestrates four resources: `postgres`, `migrate` (a DbUp console app that
applies SQL scripts and exits), `server` and `game`. The Server is one project with a folder per feature, each with one
`AddXxx`/`MapXxx` entry point. The browser reaches `/hubs` through the game's own origin: the Vite proxy in
development, nginx in production.

**Tech Stack:** .NET 10, ASP.NET Core, SignalR, EF Core + Npgsql (data access only), DbUp (schema), Aspire (latest stable), xUnit v3, Testcontainers,
Vite 8, nginx.

**Spec:** `docs/superpowers/specs/2026-12-03-backend-server-scaffold-design.md`

## Global Constraints

- Target `net10.0`. `global.json` pins SDK `10.0.100` with `rollForward: latestFeature`.
- Every NuGet version lives in `backend-server/Directory.Packages.props`. Use only the packages in the spec's table.
  No npm packages are added to `game-engine/`.
- The existing `Directory.Build.props` applies: nullable, implicit usings, warnings as errors, XML docs on every
  public member.
- One public type per file, the file named after the type, file-scoped namespaces matching the folder path. The root
  namespace is `WarriorsAndCavalry.<Project>`.
- Aspire resource names: `postgres`, `gamedb` (the database resource and the connection-string name; the Postgres
  database itself is called `game`), `migrate`, `server`, `game` (the client, in run and publish mode). The hub path
  is `/hubs/game`. The game dev port is `5180`.
- Secrets only in user secrets or environment variables. Compose output goes to `backend-server/artifacts/compose`
  (git-ignored).
- Neither project imports the other's source.
- Commit after each task with the prefix the task names (`server:` for backend-server, `repo:` for game-engine build
  files, `docs:` for documentation). Commits carry **no** `Co-Authored-By` trailer and no
  AI attribution (root `AGENTS.md`).
- Gates: `dotnet build` and `dotnet test` from `backend-server/` (Docker running). Any task that touches
  `game-engine/` also runs `npm test` and `npm run build` there.

## Review Focus

1. **Postgres is down or unreachable.** `/health` must report unhealthy (503), not 200. Pinned in Task 3.
2. **A migration script that fails partway through a run** must leave the database as it was and give exit code 1,
   so `server` (`WaitForCompletion(migrate)`) never starts on a half-migrated database. Pinned in Task 4.
3. **`Ping` with an empty echo string** returns an empty echo, not an error. Pinned in Task 3.
4. **The game run without the AppHost** (no `services__server__http__0`): Vite starts with no proxy and no error.
   Pinned in Task 6.
5. **Port 5180 already taken** (a dev server started by hand or by `.claude/launch.json`): with `--strictPort`, the
   `game` resource fails visibly on the dashboard instead of moving to another port. There is no automated test; the
   README states it in Task 8.

---

### Task 0: Prerequisite — .NET 10 GA SDK (owner, by hand)

- [ ] **Step 1:** The owner installs the .NET 10 SDK (GA, not preview or RC), for example
  `winget install Microsoft.DotNet.SDK.10`.
- [ ] **Step 2:** Run `dotnet --list-sdks`. Expected: a line starting with `10.0.1` and without `preview` or `rc`.
- [ ] **Step 3:** Install the Aspire CLI per machine (needed only for Task 7's `aspire publish`), following Aspire's
  current install instructions. Run `aspire --version`. Expected: a version is printed.

### Task 1: Toolchain, solution and Contracts

**Files:**
- Create: `backend-server/global.json`, `backend-server/Directory.Packages.props`,
  `backend-server/WarriorsAndCavalry.slnx`
- Create: `backend-server/src/WarriorsAndCavalry.Contracts/WarriorsAndCavalry.Contracts.csproj`,
  `.../Realtime/PingRequest.cs`, `.../Realtime/PongResponse.cs`, `.../ContractJson.cs`
- Test: `backend-server/tests/WarriorsAndCavalry.Contracts.Tests/` (`.csproj`, `Realtime/PingContractsTests.cs`)
- Delete: `backend-server/src/.gitkeep`, `backend-server/tests/.gitkeep`

**Interfaces:**
- Produces: `public sealed record PingRequest(string Echo);`
  `public sealed record PongResponse(string Echo, DateTimeOffset ServerTimeUtc);` (namespace
  `WarriorsAndCavalry.Contracts.Realtime`).
  `public static class ContractJson { public static JsonSerializerOptions Options { get; } }`: `JsonSerializerDefaults.Web`,
  the same camelCase settings SignalR's JSON protocol uses.

- [ ] **Step 1:** Create `global.json` and `Directory.Packages.props` (`ManagePackageVersionsCentrally=true`, versions
  for every package in the spec's table, with the latest stable of each).
- [ ] **Step 2:** Create the Contracts class library and the Contracts.Tests xUnit v3 project. Add both to a new
  `WarriorsAndCavalry.slnx` (`dotnet new sln --format slnx`, `dotnet sln add`).
- [ ] **Step 3: Write the failing tests** in `PingContractsTests`:
  - `PingRequest_SerialisesCamelCase`: `JsonSerializer.Serialize(new PingRequest("hi"), ContractJson.Options)` equals
    `{"echo":"hi"}`.
  - `PongResponse_RoundTrips`: a `PongResponse("hi", new DateTimeOffset(2026,12,3,12,0,0,TimeSpan.Zero))` survives
    serialise and deserialise unchanged (record equality).
- [ ] **Step 4:** Run `dotnet test --filter PingContractsTests`. Expected: FAIL (the types do not exist).
- [ ] **Step 5:** Implement the two records and `ContractJson`, with XML docs.
- [ ] **Step 6:** Run `dotnet build` and `dotnet test` from `backend-server/`. Expected: build with 0 warnings and 2
  tests passed.
- [ ] **Step 7:** Commit with `server: solution, toolchain pins and Contracts with the Ping records`.

### Task 2: ServiceDefaults

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.ServiceDefaults/` from the Aspire ServiceDefaults template
  (`dotnet new aspire-servicedefaults -n WarriorsAndCavalry.ServiceDefaults`).

**Interfaces:**
- Produces: `IHostApplicationBuilder.AddServiceDefaults()` and `WebApplication.MapDefaultEndpoints()`, the template
  names.

- [ ] **Step 1:** Generate the project and add it to the solution. Move its package versions into
  `Directory.Packages.props` (remove `Version=` from the `.csproj`).
- [ ] **Step 2:** Change `MapDefaultEndpoints` so `/health` (all checks) and `/alive` (the `live` tag) are mapped in
  **every** environment, not only Development. In Compose only the `game` container is public, and nginx forwards only
  `/hubs`.
- [ ] **Step 3:** Add the XML docs the template lacks, so warnings-as-errors passes. Run `dotnet build`. Expected: 0
  warnings.
- [ ] **Step 4:** Commit with `server: ServiceDefaults with health endpoints in every environment`. It is tested
  through Server in Task 3.

### Task 3: Server host, GameDb registration and GameHub

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.Server/` (`.csproj` as `Microsoft.NET.Sdk.Web`, `Program.cs`,
  `appsettings.json`, `appsettings.Development.json`, `Properties/launchSettings.json` with only an `http` profile)
- Create: `.../Persistence/GameDb.cs`, `.../Persistence/PersistenceFeature.cs`
- Create: `.../Realtime/GameHub.cs`, `.../Realtime/IGameClient.cs`, `.../Realtime/RealtimeFeature.cs`
- Test: `backend-server/tests/WarriorsAndCavalry.Server.Tests/` (`.csproj`, `ServerFactory.cs`,
  `PostgresContainer.cs`, `HealthTests.cs`, `Realtime/GameHubTests.cs`)

**Interfaces:**
- Consumes: `PingRequest`, `PongResponse` (Task 1), `AddServiceDefaults`/`MapDefaultEndpoints` (Task 2).
- Produces:
  - `public sealed class GameDb(DbContextOptions<GameDb> options) : DbContext(options)`, with no entities yet.
  - `public static class PersistenceFeature { public static IHostApplicationBuilder AddPersistence(this IHostApplicationBuilder builder); }`,
    which calls `builder.AddNpgsqlDbContext<GameDb>("gamedb")`.
  - `public interface IGameClient { }` (empty).
  - `public sealed class GameHub(TimeProvider clock) : Hub<IGameClient>` with `public const string Path = "/hubs/game";`
    and `public Task<PongResponse> Ping(PingRequest request)`.
  - `public static class RealtimeFeature` with `AddRealtime(this IServiceCollection)` (SignalR, and
    `TimeProvider.System` as a singleton) and `MapRealtime(this IEndpointRouteBuilder)` (maps `GameHub` at
    `GameHub.Path`).
  - `Program` must be visible to tests. .NET 10 generates a public `Program`; add a documented
    `public partial class Program;` only if the test project cannot see it.
  - Test helpers: `ServerFactory : WebApplicationFactory<Program>, IAsyncLifetime`, which starts one
    `PostgreSqlContainer` and sets `ConnectionStrings:gamedb` with `builder.UseSetting`, and
    `ServerFactory.CreateHubConnection() : HubConnection`, which uses `Server.CreateHandler()` and
    `HttpTransportType.LongPolling`.

- [ ] **Step 1:** Create the Server and Server.Tests projects and add them to the solution. Write the failing tests:
  - `HealthTests.Health_IsHealthy_WhenPostgresIsUp`: `GET /health` returns 200.
  - `HealthTests.Health_IsUnhealthy_WhenPostgresIsDown`: a factory whose `ConnectionStrings:gamedb` points at
    `Host=127.0.0.1;Port=1;Database=game;Username=x;Password=x;Timeout=2` returns 503 on `GET /health`.
    (Review Focus 1)
  - `GameHubTests.Ping_EchoesAndStampsTime`: `InvokeAsync<PongResponse>("Ping", new PingRequest("hello"))` gives
    `Echo == "hello"` and `ServerTimeUtc` within 1 minute of `DateTimeOffset.UtcNow`.
  - `GameHubTests.Ping_EmptyEcho_ReturnsEmpty`: `new PingRequest("")` gives `Echo == ""`. (Review Focus 3)
- [ ] **Step 2:** Run `dotnet test --project tests/WarriorsAndCavalry.Server.Tests`. Expected: FAIL (compile errors,
  the types do not exist).
- [ ] **Step 3:** Implement the interfaces above. `Program.cs` is just:
  `AddServiceDefaults`, `AddPersistence`, `AddRealtime`, `Build`, `MapDefaultEndpoints`, `MapRealtime`, `Run`.
- [ ] **Step 4:** Run the Server tests. Expected: 4 passed (Docker running).
- [ ] **Step 5:** Run the gate (`dotnet build`, `dotnet test`). Expected: green with 0 warnings.
- [ ] **Step 6:** Commit with `server: ASP.NET Core host with health, GameDb and the GameHub Ping`.

### Task 4: Migrations console app with DbUp

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.Migrations/` (`.csproj`: `Microsoft.NET.Sdk`, `OutputType Exe`,
  `EnableSdkContainerSupport true`, `Scripts/*.sql` as `EmbeddedResource`), `Program.cs`, `MigrationRunner.cs`,
  `Scripts/0001_Initial.sql`
- Test: `backend-server/tests/WarriorsAndCavalry.Migrations.Tests/` (`.csproj`, `PostgresContainer.cs`,
  `MigrationRunnerTests.cs`)

**Interfaces:**
- Produces:
  - `public static class MigrationRunner` (namespace `WarriorsAndCavalry.Migrations`):
    - `public static DatabaseUpgradeResult Run(string connectionString, TextWriter log)`: applies the embedded
      scripts.
    - `internal static DatabaseUpgradeResult Run(string connectionString, TextWriter log, IEnumerable<SqlScript> scripts)`:
      the same pipeline with given scripts, for the rollback test (`InternalsVisibleTo` the test project).
    - Pipeline: `EnsureDatabase.For.PostgresqlDatabase(connectionString)` (inside the try, so an unreachable host is a
      failed result, not an unhandled throw), then
      `DeployChanges.To.PostgresqlDatabase(connectionString).WithScripts(...).WithTransaction().LogTo(<TextWriter-backed IUpgradeLog>).Build().PerformUpgrade()`.
      Embedded scripts are ordered by name (DbUp's default).
  - `Program.cs`: reads `ConnectionStrings:gamedb` from environment variables (and `appsettings.json` if present) with
    `ConfigurationBuilder`. If it is missing, it writes an error and returns 1. Otherwise it returns
    `MigrationRunner.Run(cs, Console.Out).Successful ? 0 : 1`.
  - `0001_Initial.sql`: a header comment stating the naming rule (`NNNN_Description.sql`; never edit an applied
    script) and `SELECT 1;`.
  - The Migrations.Tests `PostgresContainer` fixture exposes
    `NewDatabaseConnectionString(): string`, which gives a fresh, not-yet-created database name per test (so
    `EnsureDatabase` is exercised).

- [ ] **Step 1:** Create both projects and add them to the solution. Write the failing tests in
  `MigrationRunnerTests`:
  - `Run_EmptyDatabase_AppliesInitial`: `Successful`, and `SELECT scriptname FROM public.schemaversions` returns
    exactly one row ending in `0001_Initial.sql`.
  - `Run_Twice_SecondRunExecutesNothing`: the second result is `Successful` with `Scripts` empty.
  - `Run_UnreachableDatabase_Fails`: with `Host=127.0.0.1;Port=1;Database=game;Username=x;Password=x;Timeout=2`,
    `Successful` is false and nothing throws.
  - `Run_FailingScript_RollsBackTheWholeRun` (Review Focus 2): the internal overload with scripts
    `0001_a.sql` = `CREATE TABLE rollback_probe(id int);` and `0002_b.sql` = `SELECT * FROM no_such_table;`. The
    result is not `Successful`; afterwards `to_regclass('public.rollback_probe')` is null, and the journal has no row
    for `0001_a.sql`.
- [ ] **Step 2:** Run `dotnet test --project tests/WarriorsAndCavalry.Migrations.Tests`. Expected: FAIL (no
  `MigrationRunner`).
- [ ] **Step 3:** Implement `MigrationRunner`, `Program.cs` and `0001_Initial.sql`, with XML docs.
- [ ] **Step 4:** Run the Migrations tests. Expected: 4 passed.
- [ ] **Step 5:** Run the app once against a test database by hand:
  `$env:ConnectionStrings__gamedb = "<a local connection string>"; dotnet run --project src/WarriorsAndCavalry.Migrations`,
  then `echo $LASTEXITCODE`. Expected: the log names `0001_Initial.sql`, and the exit code is 0. A second run logs that
  no scripts are pending and also exits 0. (Skip this step if no local Postgres is at hand; Task 5 covers it through
  the AppHost.)
- [ ] **Step 6:** Run the gate. Expected: green, 0 warnings.
- [ ] **Step 7:** Commit with `server: Migrations console app applying SQL scripts with DbUp`.

### Task 5: AppHost with Postgres, migrate, server and game

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.AppHost/` (`dotnet new aspire-apphost`), `AppHost.cs`
  (or `Program.cs`, whichever the template uses)
- Test: `backend-server/tests/WarriorsAndCavalry.AppHost.Tests/` (`.csproj`, `AppHostFixture.cs`,
  `AppHostTests.cs`)

**Interfaces:**
- Consumes: the Server project (Task 3) and the Migrations project (Task 4).
- Produces: resources `postgres`, `gamedb`, `migrate`, `server`, `game` (Global Constraints).
  - `postgres = AddPostgres("postgres").WithDataVolume()`, plus `.WithPgAdmin()` only when
    `ExecutionContext.IsRunMode`; `db = postgres.AddDatabase("gamedb", databaseName: "game")`.
  - `migrate = AddProject<Projects.WarriorsAndCavalry_Migrations>("migrate").WithReference(db).WaitFor(db)`.
  - `server = AddProject<Projects.WarriorsAndCavalry_Server>("server").WithReference(db).WaitForCompletion(migrate).WithHttpHealthCheck("/health")`.
  - In run mode, `game`: the Aspire JavaScript hosting call that runs the npm script `dev` in `../../../game-engine`
    (`AddJavaScriptApp(..., runScriptName: "dev")` in current Aspire, `AddNpmApp(..., scriptName: "dev")` in older
    releases), `.WithHttpEndpoint(port: 5180, isProxied: false)`, `.WithReference(server)`, `.WaitFor(server)`.
    Turn off any automatic package install the API does by default.
  - `AppHostFixture : IAsyncLifetime`: builds with `DistributedApplicationTestingBuilder.CreateAsync<Projects.WarriorsAndCavalry_AppHost>()`,
    starts once per test class, and exposes `App : DistributedApplication`.

- [ ] **Step 1: Write the failing test** `AppHostTests.Server_BecomesHealthy`: wait (up to 3 minutes) until `server`
  is healthy (`ResourceNotificationService.WaitForResourceHealthyAsync`), then
  `App.CreateHttpClient("server").GetAsync("/health")` returns 200.
- [ ] **Step 2:** Run `dotnet test --project tests/WarriorsAndCavalry.AppHost.Tests`. Expected: FAIL (no AppHost).
- [ ] **Step 3:** Implement the AppHost as above, with the package versions in `Directory.Packages.props`.
- [ ] **Step 4:** Run the AppHost tests. Expected: PASS.
- [ ] **Step 5:** Run `dotnet run --project src/WarriorsAndCavalry.AppHost` once by hand. Expected: the dashboard
  lists `postgres`, `pgadmin`, `gamedb`, `migrate` (Finished, exit code 0), `server` (Healthy) and `game` (Running on
  `http://localhost:5180`), and the game opens there.
- [ ] **Step 6:** Run the gate, then commit with
  `server: Aspire AppHost running Postgres, migrations, the server and the game client`.

### Task 6: Vite proxy to the server

**Files:**
- Modify: `game-engine/vite.config.ts`
- Test: `game-engine/tests/viteConfig.test.ts`, and add a test to
  `backend-server/tests/WarriorsAndCavalry.AppHost.Tests/AppHostTests.cs`

**Interfaces:**
- Produces: `export function hubProxy(serverUrl: string | undefined): Record<string, ProxyOptions> | undefined` in
  `vite.config.ts` (`ProxyOptions` from `vite`). It returns `undefined` for `undefined` or `''`, otherwise
  `{ '/hubs': { target: serverUrl, ws: true, changeOrigin: true } }`. The config is
  `defineConfig({ server: { proxy: hubProxy(process.env.services__server__http__0) } })`.

- [ ] **Step 1: Write the failing tests** in `viteConfig.test.ts`:
  - `hubProxy(undefined)` and `hubProxy('')` are `undefined`. (Review Focus 4)
  - `hubProxy('http://localhost:5300')` equals
    `{ '/hubs': { target: 'http://localhost:5300', ws: true, changeOrigin: true } }`.
- [ ] **Step 2:** Run `npm test -- viteConfig` in `game-engine/`. Expected: FAIL (`hubProxy` is not exported).
- [ ] **Step 3:** Implement `hubProxy` and use it in the config, with a doc comment as game-engine's `AGENTS.md`
  requires.
- [ ] **Step 4:** Add `AppHostTests.Game_ProxiesHubNegotiate`. Skip with `Assert.Skip("game-engine/node_modules
  missing; run npm install")` when the folder is absent (found by walking up from `AppContext.BaseDirectory` to the
  folder that holds `game-engine/`). Otherwise wait for `game` to be running, then:
  `GET http://localhost:5180/` returns 200, and
  `POST http://localhost:5180/hubs/game/negotiate?negotiateVersion=1` returns 200 with a JSON body containing
  `connectionToken`.
- [ ] **Step 5:** Run `npm test` and `npm run build` in `game-engine/`, then the backend gate. Expected: all green.
- [ ] **Step 6:** Commit with `repo: Vite proxies /hubs to the server when run under the AppHost`.

### Task 7: Docker images and Compose publishing

**Files:**
- Create: `game-engine/Dockerfile`, `game-engine/.dockerignore`, `game-engine/nginx/default.conf.template`
- Modify: the AppHost from Task 5

**Interfaces:**
- Consumes: the `server` and `game` resources (Task 5); the publish-mode `game` replaces the run-mode one.
- Produces:
  - `game-engine/Dockerfile`: stage `build` from `node:24-alpine`, which runs `npm ci` and `npm run build`; stage
    `runtime` from `nginx:alpine`, which copies `dist/` to `/usr/share/nginx/html` and the template to
    `/etc/nginx/templates/`.
  - `.dockerignore`: `node_modules`, `dist`, `tests`.
  - `default.conf.template`: `listen 80;`; `location /hubs/` uses `proxy_pass ${SERVER_URL};` with
    `proxy_http_version 1.1`, `Upgrade`/`Connection "upgrade"` headers and `proxy_read_timeout 1h`; `location /`
    uses `try_files $uri $uri/ /index.html`.
  - AppHost: `builder.AddDockerComposeEnvironment("compose")`. In publish mode, instead of the npm app:
    `AddDockerfile("game", "../../../game-engine").WithHttpEndpoint(targetPort: 80).WithExternalHttpEndpoints().WithEnvironment("SERVER_URL", server.GetEndpoint("http"))`.
    If the Aspire release can publish a Vite app as a static nginx site on its own, use that and drop the Dockerfile,
    as the spec allows, keeping the `/hubs` forwarding.

- [ ] **Step 1:** Build the game image alone: `docker build -t wac-game ../game-engine` from `backend-server/`.
  Expected: the build succeeds.
- [ ] **Step 2:** Add the Compose environment and the publish-mode branch. Run the gate (the run-mode AppHost tests
  must still pass).
- [ ] **Step 3:** Run `aspire publish -o artifacts/compose`. Expected: `artifacts/compose/docker-compose.yaml` and
  `.env` with services `postgres`, `migrate`, `server` and `game`, and only `game` publishing a host port.
- [ ] **Step 4:** Fill in `.env` (the Postgres password), then run
  `docker compose -f artifacts/compose/docker-compose.yaml --env-file artifacts/compose/.env up -d`. If Compose
  reports missing images, build them first: `dotnet publish src/WarriorsAndCavalry.Server -t:PublishContainer`, the
  same for `src/WarriorsAndCavalry.Migrations`, and
  `docker build` of `game-engine` under the image names the compose file uses.
- [ ] **Step 5:** Expected: `migrate` exits 0, `server` is up, the game loads on its published port, and
  `curl -X POST "http://localhost:<port>/hubs/game/negotiate?negotiateVersion=1"` returns JSON with `connectionToken`.
  Then run `docker compose ... down`.
- [ ] **Step 6:** Run `npm test` and `npm run build` in `game-engine/` (the build is unchanged, but the gate is
  required). Commit with `repo: Docker images for the game and server, Compose publishing from the AppHost`.

### Task 8: Documentation

**Files:**
- Modify: `backend-server/AGENTS.md`, `backend-server/README.md`, `game-engine/AGENTS.md`, root `AGENTS.md`

- [ ] **Step 1:** `backend-server/AGENTS.md`: replace "not scaffolded yet" with the real layout, the feature-folder
  rules (spec decision 3), how to add a migration (a new `src/WarriorsAndCavalry.Migrations/Scripts/NNNN_Description.sql`;
  never edit an applied script; EF Core never changes the schema), and "the gate needs Docker running".
- [ ] **Step 2:** `backend-server/README.md`: how to start everything
  (`dotnet run --project src/WarriorsAndCavalry.AppHost`), that `npm install` in `game-engine/` comes first, that a
  dev server already on port 5180 makes `game` fail (Review Focus 5), and how to publish and run Compose (Task 7
  commands).
- [ ] **Step 3:** `game-engine/AGENTS.md`: one line saying the game also runs under the backend AppHost, which
  proxies `/hubs`, and that `npm run dev` on its own still works without a server. Root `AGENTS.md`: the
  `backend-server/` row drops "(planned)".
- [ ] **Step 4:** Run both gates on the final HEAD. Expected: all green. Commit with
  `docs: backend server setup, AppHost and Compose instructions`.
