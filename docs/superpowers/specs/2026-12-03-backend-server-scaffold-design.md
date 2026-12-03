# Backend server scaffold

Date: 2026-12-03
Status: approved 2026-12-03. The owner chose the layout (option A: one Server project with feature folders), approved
every package in the table, and accepted the default for each question under "Settled questions".
Builds on: root `AGENTS.md`, `backend-server/AGENTS.md` (all of their rules still apply).

## Why

`backend-server/` holds only its rules and empty `src/` and `tests/` folders. Before any multiplayer feature (accounts,
lobby, matches, relaying commands) can be written, the server needs a clean, buildable solution: a fixed .NET version,
a project layout every later feature follows, a local environment that starts Postgres and the server with one
command, a way to ship each service as a Docker container, and a green gate.

This spec settles that skeleton only. The wire protocol and every game feature get their own specs.

## Goals

- One command (`dotnet run --project src/WarriorsAndCavalry.AppHost`) starts Postgres in Docker, applies the database
  migrations, starts the server, starts the game client's Vite dev server (`game-engine/`) and opens the Aspire
  dashboard with the logs, traces and health of all of them.
- In development, the game client reaches the server's hubs through its own origin (a Vite proxy), so the browser
  needs no CORS and the client never hard-codes a server address.
- The server answers a health check, accepts a SignalR connection and answers one `Ping` call with a record from the
  shared contracts, which proves the pipeline from client to hub and back.
- The server reaches Postgres through EF Core, and the schema is managed by migrations.
- Each service publishes as a container image without hand-written Dockerfiles, and a Docker Compose file for the
  whole system is generated from the same AppHost.
- `dotnet build` and `dotnet test` from `backend-server/` are green.

## Non-goals (later specs)

- The wire protocol: lobby, match and relay messages, the lockstep command format, checksums.
- Accounts and authentication, the lobby, matches, any game table in the database.
- The client's SignalR connection and any client code that talks to the server (`@microsoft/signalr` is an npm
  dependency the owner must approve). This spec only makes the client and server run side by side and reach each
  other.
- Hosting: a cloud target, TLS, a reverse proxy, CI.

## Decisions

### 1. Toolchain

- **.NET 10 (LTS)**, `net10.0`. `global.json` at `backend-server/` pins the SDK to the 10.0 feature band with
  `rollForward: latestFeature`. The machine has only preview and RC builds of 10 and 11 today, so the GA .NET 10 SDK
  is installed first.
- **Aspire**: the latest stable release at scaffold time, with the AppHost as a normal project (not a single-file
  `apphost.cs`), so it sits in the solution and the tests can start it.
- **Central package management**: `Directory.Packages.props` holds every NuGet version, so each new package shows up as
  one reviewable line.
- The Aspire CLI (`aspire`, used only for `aspire publish`) is installed per machine and is not needed
  to build, run or test.
- The existing `Directory.Build.props` stays: nullable, implicit usings, warnings as errors, XML docs.

### 2. Solution layout

```
backend-server/
├── WarriorsAndCavalry.slnx
├── global.json
├── Directory.Build.props
├── Directory.Packages.props
├── src/
│   ├── WarriorsAndCavalry.AppHost/          Aspire: Postgres, the migration run, the server, the game client,
│   │                                        the compose publisher
│   ├── WarriorsAndCavalry.ServiceDefaults/  OpenTelemetry, health checks, resilience, service discovery
│   ├── WarriorsAndCavalry.Contracts/        records sent between server and clients; no ASP.NET dependency
│   ├── WarriorsAndCavalry.Migrations/       console app: applies the SQL scripts with DbUp, then exits
│   └── WarriorsAndCavalry.Server/           the ASP.NET Core host
└── tests/
    ├── WarriorsAndCavalry.Contracts.Tests/  JSON round trips of every contract record
    ├── WarriorsAndCavalry.Migrations.Tests/ the scripts against a real Postgres
    ├── WarriorsAndCavalry.Server.Tests/     WebApplicationFactory + a real Postgres
    └── WarriorsAndCavalry.AppHost.Tests/    one smoke test of the whole AppHost
```

`ServiceDefaults` has no test project of its own: it is template code, and `Server.Tests` covers it through the health
endpoint.

### 3. Inside the Server project: one folder per feature

```
WarriorsAndCavalry.Server/
├── Program.cs                  composition root: service defaults, options, features, hubs
├── Realtime/
│   ├── GameHub.cs              Hub<IGameClient>, mapped at /hubs/game
│   └── IGameClient.cs          the calls the server makes on a client (empty for now)
├── Persistence/
│   └── GameDb.cs               the single DbContext; maps tables the SQL scripts create
└── appsettings.json
```

Rules for every later feature (`Accounts/`, `Lobby/`, `Matches/` …):

- A feature lives in one folder with one entry point, `XxxFeature.cs`, exposing `AddXxx(this IServiceCollection)` and
  `MapXxx(this IEndpointRouteBuilder)`. `Program.cs` calls only those.
- A feature's types are `internal` unless another feature needs them; features talk through a small public interface,
  never through each other's tables.
- A feature's tables live in its own Postgres schema (`lobby.*`, `matches.*`). The schema and tables are created by
  SQL scripts in the Migrations project (decision 5), and the feature maps them with its own
  `IEntityTypeConfiguration` classes, all in the one `GameDb`.

These rules let a feature move into its own class library later (a modular monolith) without changing its code.

### 4. SignalR

- One strongly typed hub, `GameHub : Hub<IGameClient>`, at `/hubs/game`. The scaffold has one method,
  `Ping(PingRequest) → PongResponse`, where `PongResponse` carries the request's echo value and the server's UTC time.
  Later specs add hubs (for example a `LobbyHub`) or methods.
- Every hub message is a named record in `Contracts`, serialised with the default JSON protocol (System.Text.Json,
  camelCase). MessagePack is a later choice, if the protocol spec wants it.
- The browser always reaches `/hubs/*` on the game client's own origin (decisions 6 and 7), so the server needs no CORS
  setup.

### 5. Postgres and migrations

- The AppHost adds Postgres with a data volume and pgAdmin (`AddPostgres("postgres").WithDataVolume().WithPgAdmin()`)
  and a database resource `gamedb` for the Postgres database `game` (Aspire resource names must be unique, and
  `game` is the client). The Postgres password is an Aspire parameter, kept in user secrets locally and in a git-ignored
  `.env` for Compose.
- The server registers `GameDb` with `AddNpgsqlDbContext<GameDb>("gamedb")`, so the connection string comes from Aspire
  and no connection string is written in config.
- **EF Core reads and writes; it never changes the schema.** The server does not use EF migrations, `EnsureCreated` or
  `Migrate`. The schema belongs to the SQL scripts.
- **Migrations are a DbUp console app**, `WarriorsAndCavalry.Migrations` (`Microsoft.NET.Sdk`, `OutputType Exe`):
  - The scripts are `Scripts/NNNN_Description.sql` (four digits, then a description, e.g. `0001_Initial.sql`), embedded
    resources applied in name order. A script that has been applied is never edited; a change is a new script.
  - The app reads `ConnectionStrings:gamedb` (from Aspire's `WithReference`, or an environment variable in Compose),
    creates the database if it is missing (`EnsureDatabase.For.PostgresqlDatabase`), and applies every script not yet
    in DbUp's journal table (`public.schemaversions`). One transaction covers the whole run, so a failing script
    leaves the database as it was.
  - It logs each script to the console and exits with code **0** on success (including when nothing is pending) and
    **1** on any failure.
  - The scaffold has one script, `0001_Initial.sql`. It creates nothing yet and documents the naming convention, so
    the journal and the pipeline are exercised end to end.
- **Applying them:** the AppHost runs the Migrations project as the resource `migrate`, with `WithReference(db)` and
  `WaitFor(db)`, and the server `WaitForCompletion(migrate)`. A failed migration (exit code 1) therefore keeps the
  server from starting. In Compose, `migrate` is its own image and runs once; the server never migrates on its own
  startup.

### 6. The game client in the AppHost

- **Development.** The AppHost runs the game's existing `npm run dev` script in `../../game-engine` (a path relative
  to the AppHost project) as a resource named `game`, through Aspire's JavaScript hosting. Its HTTP endpoint is fixed
  at port **5180**, which the script already uses with `--strictPort`. So `.claude/launch.json`, `game-engine/AGENTS.md`
  and running `npm run dev` on its own all keep working unchanged. The resource gets `WithReference(server)` and
  `WaitFor(server)`, and its URL appears on the dashboard.
- **Reaching the server.** Aspire passes the server's address to the npm process as an environment variable
  (`services__server__http__0`). `game-engine/vite.config.ts` reads it and, only when it is set, proxies `/hubs` to it
  with WebSocket support. Run without the AppHost, the game starts exactly as today and simply has no server.
- **Independence.** The AppHost only starts the game's npm script. No .NET project imports game code, and the game
  imports nothing from the server. The only game-engine changes are the proxy in `vite.config.ts` and the production
  container below.
- **`npm install`** stays a manual step, as it is today; the AppHost does not install packages.

### 7. Docker

- Server and Migrations images: the .NET SDK's container publishing (`dotnet publish /t:PublishContainer`) on the
  default ASP.NET and .NET runtime images, with no Dockerfile. The console app sets `EnableSdkContainerSupport`.
- Game image: `game-engine/Dockerfile`, a two-stage build. A Node stage runs `npm ci` and `npm run build`, and an
  nginx stage serves `dist/` and proxies `/hubs` (with WebSocket upgrade) to the `server` service, using
  `game-engine/nginx.conf`. The browser therefore uses one origin in production as well. In publish mode the AppHost
  adds this Dockerfile in place of the dev server (`builder.ExecutionContext.IsPublishMode`). If the Aspire release in
  use can publish a Vite app as a static nginx site on its own, the plan uses that and drops the Dockerfile.
- Compose: the AppHost declares a Docker Compose environment, and `aspire publish -o artifacts/compose` writes
  `docker-compose.yaml` plus `.env`. The output is generated and stays untracked (`artifacts/` is already in
  `.gitignore`).
- Each service is its own container: `postgres`, `migrate` (runs once), `server`, `game` (the only one with a public
  port).

### 8. Configuration

`appsettings.json` and `appsettings.Development.json`, with strongly typed options classes, validated on start, for any
setting a feature adds. Secrets go in user secrets or environment variables only.

## Testing

- `Contracts.Tests`: every record round-trips through System.Text.Json with the same options SignalR uses.
- `Server.Tests`: `WebApplicationFactory<Program>` against a real Postgres in a container.
  - `/health` returns healthy.
  - A real SignalR client connects to `/hubs/game` over the test server and `Ping` returns the echo value.
- `Migrations.Tests`, against a real Postgres from Testcontainers:
  - On an empty database, the run succeeds and the journal lists `0001_Initial.sql`.
  - A second run succeeds and executes no script.
  - An unreachable database makes the run fail.
  - A run whose last script fails leaves no trace of the earlier scripts in that run (the transaction).
- `AppHost.Tests`: `DistributedApplicationTestingBuilder` starts the AppHost, waits for the server to be healthy and
  calls `/health`. A second test waits for `game`, then gets `/` and `/hubs/game/negotiate` through the game's
  origin, which proves the Vite proxy reaches the server. That test needs `game-engine/node_modules`, so it is skipped
  with a clear message when they are missing.
- Gates: `dotnet build` and `dotnet test` from `backend-server/`. Docker must be running, because the tests start
  Postgres containers; `backend-server/AGENTS.md` gets that line. The game-engine changes also run its gate,
  `npm test` and `npm run build`.
- By hand, once: `aspire publish`, then `docker compose up`, then open the game on its published port and check that
  `/hubs/game/negotiate` answers through nginx.

## Packages (need the owner's OK)

| Project | Package | Why |
| --- | --- | --- |
| AppHost | `Aspire.Hosting.AppHost` (on `Microsoft.NET.Sdk`; Aspire 17 made the `Aspire.AppHost.Sdk` style obsolete) | the Aspire app model |
| AppHost | `Aspire.Hosting.Dotnet` (approved 2026-12-03) | `AddDotnetProject`, which replaces the obsolete `AddProject<T>` |
| AppHost | `Aspire.Hosting.PostgreSQL` | Postgres and pgAdmin containers |
| AppHost | `Aspire.Hosting.Docker` | Docker Compose publishing |
| AppHost | `Aspire.Hosting.JavaScript` (named `Aspire.Hosting.NodeJs` in older Aspire releases) | running the game's npm dev script |
| ServiceDefaults | `OpenTelemetry.*` (exporter, hosting, ASP.NET Core, HTTP, runtime instrumentation), `Microsoft.Extensions.Http.Resilience`, `Microsoft.Extensions.ServiceDiscovery` | the Aspire ServiceDefaults template |
| Server | `Aspire.Npgsql.EntityFrameworkCore.PostgreSQL` | EF Core on Postgres, wired by Aspire, with health checks and tracing |
| Migrations | `dbup-postgresql` | applying the SQL scripts (requested by the owner) |
| Tests | `xunit.v3`, `xunit.runner.visualstudio`, `Microsoft.NET.Test.Sdk` | test framework |
| Server.Tests | `Microsoft.AspNetCore.Mvc.Testing`, `Microsoft.AspNetCore.SignalR.Client`, `Testcontainers.PostgreSql` | real host, real hub client, real Postgres |
| Migrations.Tests | `Testcontainers.PostgreSql` | real Postgres |
| AppHost.Tests | `Aspire.Hosting.Testing` | starting the AppHost in a test |

SignalR is part of ASP.NET Core; the server needs no package for it. The game client gains no npm package: the proxy
is built into Vite, and the nginx and Node images are Docker base images, not dependencies of the game.

## Documentation updates

- `backend-server/AGENTS.md`: the project now exists. Add the layout above, the feature-folder rules from decision 3,
  how to add a migration (a new `Scripts/NNNN_Description.sql` in the Migrations project, never an edit of an applied
  one), and that the
  gate needs Docker.
- `backend-server/README.md`: how to start everything (`dotnet run --project src/WarriorsAndCavalry.AppHost`) and how
  to produce the Compose file.
- `game-engine/AGENTS.md`: one line saying the game also runs under the backend AppHost, which proxies `/hubs` to the
  server, and that `npm run dev` on its own still works without a server.
- Root `AGENTS.md`: the `backend-server/` row no longer says "planned".

## Settled questions

The owner accepted every default on 2026-12-03:

1. **.NET 10 (LTS)**, not .NET 11 (STS).
2. **xUnit v3** as the test framework.
3. **Testcontainers** for Postgres in `Server.Tests` and `Migrations.Tests`, so those tests stay in-process.
4. **Every package** in the table above is approved.
5. **A separate nginx `game` container** in production, in front of the server, rather than the server serving the
   built game.
6. **Migrations use DbUp in a separate console app** (owner's choice, 2026-12-03), replacing EF Core migrations and
   the `--migrate` flag. EF Core stays for data access only.
7. **`Aspire.Hosting.Dotnet` is approved** (2026-12-03), so the AppHost uses `AddDotnetProject` on a plain
   `Microsoft.NET.Sdk` project. The game's production container stays on Aspire's static-site publishing for now,
   though Aspire currently picks preview or nightly images for it (the YARP proxy and the dashboard); the owner will
   change this later.
