# Agent Instructions — backend-server

The repository-wide rules (commits, authorship, pull requests, design documents) are in the root `AGENTS.md`; this file adds the rules for the server. Every path below is relative to `backend-server/`, and every `dotnet` command runs from this folder.

## Project

The multiplayer web server for the game in `../game-engine/`: .NET 10, ASP.NET Core with SignalR, Postgres, orchestrated by Aspire. The design is in `../docs/superpowers/specs/2026-12-03-backend-server-scaffold-design.md`.

Planned responsibilities: hosting the game site, accounts and lobby, creating matches, and relaying player commands between clients. The game simulation is deterministic (lockstep), so the server forwards and orders commands and checks world checksums; it does not run its own copy of the rules unless a spec says so.

## Layout

| Project | Holds |
| --- | --- |
| `src/WarriorsAndCavalry.AppHost` | Aspire app model: `postgres` (+ pgAdmin), the `gamedb` database, `migrate`, `server`, `game` (the Vite client); also the Docker Compose publisher |
| `src/WarriorsAndCavalry.ServiceDefaults` | OpenTelemetry, health checks (`/health`, `/alive`), resilience, service discovery |
| `src/WarriorsAndCavalry.Contracts` | Records sent between server and clients; no ASP.NET dependency |
| `src/WarriorsAndCavalry.Migrations` | Console app: waits for Postgres, applies `Scripts/*.sql` with DbUp, exits 0 or 1 |
| `src/WarriorsAndCavalry.Server` | The ASP.NET Core host: one folder per feature (`Realtime/`, `Persistence/`, …) |
| `tests/<Project>.Tests` | One test project per project above (ServiceDefaults is covered through Server) |

`WarriorsAndCavalry.slnx` lists every project. `Directory.Packages.props` holds every NuGet version, `global.json` pins the SDK and the test runner (Microsoft.Testing.Platform).

## Features in the Server project

- A feature lives in one folder with one entry point, `XxxFeature.cs`, exposing `AddXxx(...)` and `MapXxx(...)`. `Program.cs` calls only those.
- A feature's types are `internal` unless another feature needs them; features talk through a small public interface, never through each other's tables.
- A feature's tables live in its own Postgres schema (`lobby.*`, `matches.*`) and are mapped by its own `IEntityTypeConfiguration` classes in the one `GameDb`.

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

## Simulated latency

To play two tabs as if across the internet, start the AppHost with `-- --AppHost:Latency=80 --AppHost:Jitter=30`
(milliseconds each way). It sets the server's `Realtime:SimulatedLatency`, which delays every hub call, reply and
message per connection, in order; the server honours it only in Development.
