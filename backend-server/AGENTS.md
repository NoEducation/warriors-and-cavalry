# Agent Instructions — backend-server

The repository-wide rules (commits, authorship, pull requests, design documents) are in the root `AGENTS.md`; this file adds the rules for the server. Every path below is relative to `backend-server/`, and every `dotnet` command runs from this folder.

## Project

The multiplayer web server for the game in `../game-engine/`: .NET 10, ASP.NET Core with SignalR, Postgres, orchestrated by Aspire. The design is in `../docs/superpowers/specs/2026-12-03-backend-server-scaffold-design.md`; the module layout in `../docs/superpowers/specs/2026-12-06-backend-modules-design.md`.

Planned responsibilities: hosting the game site, accounts and lobby, creating matches, and relaying player commands between clients. The game simulation is deterministic (lockstep), so the server forwards and orders commands and checks world checksums; it does not run its own copy of the rules unless a spec says so.

## Layout

| Project | Holds |
| --- | --- |
| `src/WarriorsAndCavalry.AppHost` | Aspire app model: `postgres` (+ pgAdmin), the `gamedb` database, `migrate`, `server`, `game` (the Vite client); also the Docker Compose publisher |
| `src/WarriorsAndCavalry.ServiceDefaults` | OpenTelemetry, health checks (`/health`, `/alive`), resilience, service discovery |
| `src/WarriorsAndCavalry.Contracts` | Records sent between server and clients; no ASP.NET dependency |
| `src/WarriorsAndCavalry.Migrations` | Console app: waits for Postgres, applies `Scripts/*.sql` with DbUp, exits 0 or 1 |
| `src/WarriorsAndCavalry.Shared` | What every module and the host share: `OperationResult` and `OperationErrors`, `Player`/`PlayerId`, the command/query dispatcher (`Cqrs/`) |
| `src/WarriorsAndCavalry.Matches` | The matches module: running matches, the turn clock, the checksum judge |
| `src/WarriorsAndCavalry.Lobby` | The lobby module: rooms where players meet; makes matches through `IMatchService` |
| `src/WarriorsAndCavalry.Server` | The ASP.NET Core host: `Program.cs`, `Realtime/` (the SignalR hub, notifiers, connections and their limits, simulated latency), `Operations/` (`/ops/status`, `/ops/drain`, `/ops/resume` on port 8081 only, never published; not found on any other port), `Persistence/` (`GameDb`, the database health check) |
| `tests/WarriorsAndCavalry.Shared.Tests` | `OperationResult`, the error codes, the dispatcher |
| `tests/WarriorsAndCavalry.Matches.Tests`, `tests/WarriorsAndCavalry.Lobby.Tests` | Each module's rules and services as plain classes, without a host |
| `tests/WarriorsAndCavalry.Server.Tests` | The real host: hub, protocol, latency, health and development endpoints (ServiceDefaults is covered here) |
| `tests/WarriorsAndCavalry.Contracts.Tests`, `tests/WarriorsAndCavalry.AppHost.Tests` | Serialisation of the contracts; the whole app started by Aspire (this also runs the real migrations) |

Migrations have no test project of their own: the AppHost tests run `migrate` end to end.

`WarriorsAndCavalry.slnx` lists every project. `Directory.Packages.props` holds every NuGet version, `global.json` pins the SDK and the test runner (Microsoft.Testing.Platform).

## Modules

The server is a modular monolith: one project per module (`WarriorsAndCavalry.Lobby`, `WarriorsAndCavalry.Matches`, later `Accounts` …), wired together by the `Server` host.

- **Folders.** Each module has three folders, and the namespaces follow them (`WarriorsAndCavalry.Matches.Domain` …):
  - `Domain/` holds the rules (`Match`, `LobbyRoom`, their options) in plain C#: only `System`, `Contracts` and `Shared`. No ASP.NET, EF Core, SignalR, `ILogger` or `IOptions`, and no reference to `Application/`.
  - `Application/` holds the services, the in-memory registries of live state, the notifier interfaces, and the commands and queries (`Application/Commands/`, `Application/Queries/`: one file per request, one per handler).
  - `Infrastructure/` holds what talks to the outside: the module's DbContext and entity configurations, background writers.
- **Entry point.** One `XxxModule.cs` at the project root exposes `AddXxx(...)` and `MapXxx(...)`; `Program.cs` calls only those.
- **Boundaries.** A module's types are `internal`, except its `XxxModule`, its service and notifier interfaces, its options and the records those use. Modules talk only through those public interfaces (Lobby uses `IMatchService`; Matches never references Lobby), never through each other's tables or internals. `InternalsVisibleTo` goes to the module's own test project and `WarriorsAndCavalry.Server.Tests`.
- **References.** Modules reference `Shared`, `Contracts` and `<FrameworkReference Include="Microsoft.AspNetCore.App" />`, never the host. The host owns SignalR: modules declare notifier interfaces (`IMatchNotifier`), the host implements them over the hub.
- **Tables.** A module's tables live in its own Postgres schema (`lobby.*`, `matches.*`), mapped by its own DbContext in `Infrastructure/` (`MatchesDb`, registered with `AddNpgsqlDbContext` on the `gamedb` connection). Until a module has tables, the host's empty `GameDb` carries the database health check.

### Live state and stored data

- **Live path.** A running match or an open lobby is an object in memory, owned by its module's registry and changed only by its service. The hub and the turn clock call service methods directly. This path runs many times a second per player: no dispatcher, no handler lookup and no database call on it.
- **Stored path.** Reading or writing the database goes through `IDispatcher` from `Shared/Cqrs`: an `ICommand`, `ICommand<T>` or `IQuery<T>` with exactly one handler. Each module calls `services.AddCqrs(typeof(XxxModule).Assembly)`, which registers its handlers as scoped. The dispatcher opens a scope per call.
- **Plain services** hold work that neither stores nor queries data (hashing, tokens, email).
- **Persisting live state.** When live state reaches a point worth keeping (a match starts or ends), the service writes an event to a `Channel<T>` and returns at once. A `BackgroundService` in the module's `Infrastructure/` reads the channel and dispatches the command that stores it. Never await the database from the live path.

### Saying no

- Player-facing results and refusals are codes, never sentences: the game translates them into English and Polish (`game-engine/src/i18n/`).
- An expected "no" is an `OperationError` from `Shared/Results`, never an exception. The codes are the static properties of `OperationErrors`. Each is part of the protocol and is listed in `../docs/multiplayer-protocol.md`, so never change one, and add new ones there too.
- Services, commands and queries return `OperationResult` or `OperationResult<T>`. Both are immutable, made with `Ok(...)`/`Fail(...)` or implicitly from a value or an error. `Domain/` methods return `OperationError?` (null for yes), so an accepted command allocates nothing.
- Hub methods return the service's result as it is. `Realtime/HubResultFilter.cs`, the outermost hub filter, sends every
  answer as `HubResult` (`{ ok, value?, error? }`). It is also the one place unexpected exceptions are handled: it
  logs them, answers `ServerError` without detail and closes the connection. So nothing else catches exceptions to
  make results, and only `ProtocolMismatch` is still a `HubException`.

## Database migrations

- The schema belongs to the SQL scripts in `src/WarriorsAndCavalry.Migrations/Scripts/`. EF Core in the server maps tables but never creates or changes them (no EF migrations, no `EnsureCreated`).
- To change the schema, add `Scripts/NNNN_Description.sql` (the next four-digit number). Never edit a script that has been applied anywhere.
- One run is one transaction: if a script fails, nothing from that run stays, `migrate` exits 1, and the server does not start.

## Gate

`dotnet build` and `dotnet test` from `backend-server/`, both green on the committed HEAD. **Docker must be running**: the tests start Postgres containers, and the AppHost tests start the whole app with a throwaway Postgres (`AppHost:Ephemeral=true`: no data volume, no pgAdmin). The `game` test is skipped when `../game-engine/node_modules` is missing, and fails at once if something already listens on port 5180 (stop a hand-started `npm run dev` first). While iterating, run one project (`dotnet test --project tests/<Project>.Tests`) or one test (`--filter-method "*Name*"`).

## Code conventions

- Nullable reference types and implicit usings on; warnings treated as errors.
- One public type per file, the file named after the type. File-scoped namespaces matching the folder path.
- Every public member has an XML doc comment: what it does and when to call it. Test projects are exempt.
- Data sent between server and clients is described by named records in `Contracts` and documented in `../docs/` together with the client side; the game's command format stays plain serialisable data.
- Configuration lives in `appsettings.json` and strongly typed options classes, never in scattered constants. Secrets never go in the repository: use user secrets or environment variables. Connection strings come from Aspire (`ConnectionStrings:gamedb`).
- Tests exercise real behaviour (a real host via `WebApplicationFactory`, a real Postgres via Testcontainers, real serialisation) rather than mocks where that is practical.
- No new NuGet packages without asking the owner.

## Limits and operations

Options validated at start, in `appsettings.json`:

| Option | Default | Does |
| --- | --- | --- |
| `Realtime:MaxConnectionsPerIp` | 8 | Connections per client address, counted at `Hello`; past it `TooManyConnections` |
| `Realtime:MaxConnections` | 500 | Connections in total; past it `ServerFull` |
| `Lobby:MaxOpenLobbies` | 200 | Lobbies open at once; past it `CreateLobby` answers `ServerFull` |
| `Operations:Port` | 8081 | The only port the `/ops` endpoints answer on. Under the Aspire AppHost the server gets another port, so `/ops` is not reachable locally unless `Operations__Port` is set to it |

The client address is the forwarded one when `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true` (set in `../deploy/compose.yaml`).
Drain mode (`POST /ops/drain`) refuses `CreateLobby`, `JoinLobby` and `StartMatch` with `ServerDraining` while running
matches play on; it lives in memory, so a restarted server is not draining.

## Simulated latency

To play two tabs as if across the internet, start the AppHost with `-- --AppHost:Latency=80 --AppHost:Jitter=30`
(milliseconds each way). It sets the server's `Realtime:SimulatedLatency`, which delays every hub call, reply and
message per connection, in order; the server honours it only in Development.
