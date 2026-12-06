# Backend modules

Date: 2026-12-06
Status: approved 2026-12-06 by the owner (option B, OperationResult adapted with codes, immutable, no SuccessMessage).
Builds on: root `AGENTS.md`, `backend-server/AGENTS.md`, `2026-12-03-backend-server-scaffold-design.md`,
`2026-12-05-online-multiplayer-design.md`. It replaces the scaffold's "one Server project with feature folders" layout.

## Why

The server will grow: accounts, saved match results, player stats, maybe more. Today every feature lives in the one
`WarriorsAndCavalry.Server` project, so nothing stops one feature from reaching into another's internals, and the
game rules (`Match`, `LobbyRoom`) sit in the same assembly as SignalR and EF Core. The owner wants a layout that stays
resilient as the server grows: features separated, rules separated from plumbing, and a ready place for commands and
queries once data is stored. The owner's other project (FootballNeighborhood) is the reference for the command/query
split and for `OperationResult`.

Stored data is not part of this change. The database still holds no game tables; they come with later specs.

## Goals

- One project per feature (a modular monolith): `Lobby` and `Matches`, each with `Domain/`, `Application/` and
  `Infrastructure/` folders, plus a small `Shared` project and the `Server` host.
- A command/query dispatcher (`ICommand`, `IQuery`, handlers, `IDispatcher`) ready for the first stored data.
- `OperationResult` / `OperationResult<T>` as the one way a feature says "yes, here it is" or "no, because…",
  replacing `Result<T>`, `Refusal?` and `Refusal`.
- The live, high-frequency path of a match stays direct method calls on in-memory state, with no dispatcher.
- `WarriorsAndCavalry.Migrations.Tests` is deleted; migrations get no tests.
- The behaviour seen by the game client does not change: the same hub methods, messages and refusal codes.
  `docs/multiplayer-protocol.md` needs no change.

## Non-goals

- Any table, entity, command or query handler with real work. The dispatcher ships with no handlers in production code.
- The background writer that persists match start/end (described under "Two paths" so later specs follow it, but
  not built now).
- Splitting `Realtime` out of the host, authentication, a REST API.
- MediatR or any other new NuGet package.

## Anti-goals

- A dispatcher, handler lookup or database call on `SubmitCommand`, `ReportChecksum`, `MatchReady` or the turn clock.
- Changing a refusal code or any wire format.
- A module reading another module's tables or internal types.

## Approaches considered

| | Layout | Trade-off |
| --- | --- | --- |
| A | Layers as projects (`Domain`, `Application`, `Infrastructure`, `Server`), feature folders inside each | The compiler enforces layer direction; one feature's files are spread over four projects; matches FootballNeighborhood |
| **B (chosen)** | One project per feature (`Lobby`, `Matches`), layers as folders inside each, plus `Shared` and the host | Scales best as features diverge (a module could later become its own service); the compiler enforces module boundaries, layer rules inside a module are a convention |
| — | Keep one project, layers as folders | Dropped: gives no hard separation, which is what the owner asked for |

For the dispatcher, a hand-written one (about 50 lines) was chosen over MediatR: no new package and no licence (MediatR
is commercial from v13).

## Two paths: live state and stored data

**Live path (in-memory aggregate).** A running match or an open lobby is an in-memory object owned by its module's
registry; only its service changes it. Hub calls and the turn clock call service methods directly
(`IMatchService.Submit`, `CloseDueTurns`, …), which return `OperationResult`. This path runs many times per second
per player and never waits on I/O.

**Stored path (commands and queries).** Anything that reads or writes the database goes through `IDispatcher` as an
`ICommand` or `IQuery` with one handler. Plain services hold work that neither stores nor queries data (later:
password hashing, tokens, email), as in FootballNeighborhood.

**Bridging them (for later specs).** When live state reaches a point worth keeping (a match starts, a match ends), the
service writes an event to a `Channel<T>` and returns at once; a `BackgroundService` in the module's `Infrastructure/`
reads the channel and dispatches the command that stores it. A slow or missing database therefore never stalls a
match. Not built in this change.

## Layout

```
backend-server/
  src/
    WarriorsAndCavalry.AppHost            unchanged
    WarriorsAndCavalry.ServiceDefaults    unchanged
    WarriorsAndCavalry.Contracts          unchanged
    WarriorsAndCavalry.Migrations         unchanged, minus InternalsVisibleTo for the deleted tests
    WarriorsAndCavalry.Shared             new
      Results/      OperationResult, OperationResult<T>, OperationError, OperationErrors (the codes)
      Cqrs/         ICommand, ICommand<T>, IQuery<T>, ICommandHandler<…>, IQueryHandler<…>, IDispatcher,
                    Dispatcher, CqrsRegistration (AddCqrs(params Assembly[]))
      Players/      Player, PlayerId
    WarriorsAndCavalry.Matches            new
      Domain/          Match, MatchPhase, ChecksumJudge, ChecksumVerdict, MatchSnapshot, MatchOptions
      Application/     IMatchService, MatchService, MatchRegistry, IMatchNotifier, TurnClock
      Infrastructure/  empty for now (later: MatchesDb, entity configs, the background writer)
      MatchesModule.cs AddMatches(), MapMatches()
    WarriorsAndCavalry.Lobby              new, same shape
      Domain/          LobbyRoom
      Application/     ILobbyService, LobbyService, LobbyRegistry, ILobbyNotifier, LobbyOptions
      LobbyModule.cs   AddLobby(), MapLobby()
    WarriorsAndCavalry.Server             the host
      Program.cs, Realtime/ (GameHub, HubGroups, notifiers, ConnectionRegistry, outboxes, latency, OperationResults),
      Persistence/ (GameDb, PersistenceFeature)
  tests/
    WarriorsAndCavalry.Shared.Tests       new: OperationResult, Dispatcher
    WarriorsAndCavalry.Matches.Tests      new: MatchTests, ChecksumJudgeTests (moved from Server.Tests)
    WarriorsAndCavalry.Lobby.Tests        new: LobbyTests (moved)
    WarriorsAndCavalry.Server.Tests       hub, health, latency and protocol tests stay
    WarriorsAndCavalry.Contracts.Tests    unchanged
    WarriorsAndCavalry.AppHost.Tests      unchanged
    WarriorsAndCavalry.Migrations.Tests   deleted
```

Namespaces follow the folders (`WarriorsAndCavalry.Matches.Domain`, `WarriorsAndCavalry.Lobby.Application`, …).

### References

```
Server ──► Lobby ──► Matches ──► Shared
  │          │          └──────► Contracts
  │          └─────────────────► Shared, Contracts
  └──► Shared, Contracts, ServiceDefaults
```

- `Lobby` references `Matches` and uses only its public `IMatchService` (a lobby's start makes a match).
- `Matches` never references `Lobby`.
- Module types are `internal` except the module's entry point (`XxxModule`), its service and notifier interfaces,
  and the records those interfaces use. `InternalsVisibleTo` goes to the module's own test project, and to
  `Server.Tests`, whose `ServerFactory` swaps out the internal `TurnClock` to drive turns by hand and whose
  `ProtocolTests` read `MatchOptions`.
- Modules use `<FrameworkReference Include="Microsoft.AspNetCore.App" />` (part of the SDK, not a NuGet package) for
  hosting, options, logging and the development endpoints. `Domain/` uses none of it: plain C# and `Contracts`, so
  the rules stay testable without a host. `Shared` references only `Microsoft.Extensions.DependencyInjection.Abstractions`
  through the same framework reference.

### Persistence

The empty `GameDb` and `AddPersistence` stay in the Server host for now; they carry the database health check. When
the first module gets tables, it gets its own context in its `Infrastructure/` (`MatchesDb` mapping schema
`matches.*`, registered with `AddNpgsqlDbContext` on the same `gamedb` connection), and `GameDb` is removed once every
module that needs the database has one. The schema stays owned by the SQL scripts in `Migrations`.

## OperationResult

Adapted from FootballNeighborhood, with three changes the owner approved: the error is a stable code, the result is
immutable, and there is no `SuccessMessage`.

```csharp
public sealed record OperationError(string Code);           // e.g. "LobbyFull"

public static class OperationErrors                          // the codes in docs/multiplayer-protocol.md
{
    public static OperationError HelloFirst { get; } = new("HelloFirst");
    public static OperationError LobbyFull { get; } = new("LobbyFull");
    // … every code Refusal has today, same names, same strings
}

public class OperationResult
{
    public OperationError? Error { get; }
    public bool Success => Error is null;
    public static OperationResult Ok();                      // a cached instance
    public static OperationResult Fail(OperationError error);
    public static implicit operator OperationResult(OperationError error);
}

public sealed class OperationResult<T> : OperationResult
{
    public T? Value { get; }                                 // set when Success
    public static OperationResult<T> Ok(T value);
    public static new OperationResult<T> Fail(OperationError error);
    public static implicit operator OperationResult<T>(T value);
    public static implicit operator OperationResult<T>(OperationError error);
}
```

- Service methods that returned `Refusal?` return `OperationResult`; those that returned `Result<T>` return
  `OperationResult<T>`. Methods that cannot fail (`Leave`, `PlayerGone`, `List`, `Describe`) keep their plain return
  types.
- `Match.Submit` and the other domain methods return `OperationError?` (null for yes): the domain speaks in errors,
  the service wraps them. This keeps the per-command path at zero allocations when the command is accepted.
- The hub's `Refusals` helper becomes `OperationResults` with the same three methods (`Check`, `Check(Task)`,
  `Unwrap`), throwing `HubException(error.Code)`.
- Handlers of the dispatcher return `OperationResult` / `OperationResult<T>` too, so later REST or hub callers handle
  every outcome the same way.

## Dispatcher

```csharp
public interface ICommand;                   public interface ICommand<TResult>;
public interface IQuery<TResult>;
public interface ICommandHandler<in TCommand> where TCommand : ICommand
    { Task<OperationResult> Handle(TCommand command, CancellationToken ct); }
public interface ICommandHandler<in TCommand, TResult> where TCommand : ICommand<TResult>
    { Task<OperationResult<TResult>> Handle(TCommand command, CancellationToken ct); }
public interface IQueryHandler<in TQuery, TResult> where TQuery : IQuery<TResult>
    { Task<OperationResult<TResult>> Handle(TQuery query, CancellationToken ct); }
public interface IDispatcher
{
    Task<OperationResult> Send(ICommand command, CancellationToken ct = default);
    Task<OperationResult<TResult>> Send<TResult>(ICommand<TResult> command, CancellationToken ct = default);
    Task<OperationResult<TResult>> Query<TResult>(IQuery<TResult> query, CancellationToken ct = default);
}
```

- `Dispatcher` resolves the handler from a DI scope it creates per call (handlers are scoped, because later they use a
  scoped DbContext), using the closed generic handler type built from the request's runtime type; the lookup per type
  is cached.
- `AddCqrs(params Assembly[] assemblies)` registers `IDispatcher` as a singleton and every handler class found in the
  given assemblies as scoped. Each module calls it with its own assembly from `AddXxx()`; calling it twice is safe
  (`TryAdd`).
- A request with no handler throws `InvalidOperationException` (a programming error, not an expected "no").
- Commands and queries live in `Application/Commands/` and `Application/Queries/` of their module, one file per
  request and one per handler, as in FootballNeighborhood.

## Migrations tests

Delete `tests/WarriorsAndCavalry.Migrations.Tests`, its entry in `WarriorsAndCavalry.slnx`, and the
`InternalsVisibleTo` in `WarriorsAndCavalry.Migrations.csproj`. The AppHost tests still run the real `migrate`
resource end to end, so a broken script still fails the gate.

## Documentation to update

- `backend-server/AGENTS.md`: the Layout table, a "Modules" section replacing "Features in the Server project" (one
  project per module, layer folders and what may go in each, module boundaries, the live and stored paths, the
  `Channel` rule for persisting live state), `OperationResult` and the dispatcher, the test project list.
- Root `AGENTS.md`: nothing (it points at `backend-server/AGENTS.md`).
- `docs/multiplayer-protocol.md`: nothing; it says "refusal codes", which still holds.

## Order of work

Each step builds and passes the gate before its commit.

1. `server:` delete `Migrations.Tests`.
2. `server:` add `Shared` with `OperationResult`, the codes, `Player`/`PlayerId`; switch the server to them; remove
   `Result`, `Refusal`, `Refusals`. Add `Shared.Tests`.
3. `server:` move Matches into its module project and its unit tests into `Matches.Tests`.
4. `server:` move Lobby likewise.
5. `server:` add the dispatcher and its tests.
6. `docs:` update `backend-server/AGENTS.md`.

## Calls made by the author (owner may overrule)

- `Domain` methods return `OperationError?` and services return `OperationResult`, to keep the hot path allocation-free.
- `Shared` holds `Player`/`PlayerId` because both modules and the host use them.
- `GameDb` stays in the host until a module needs its own context.
- `Server.Tests` may see the modules' internals (for the turn clock and options), as it sees the host's today.
- Each module test project keeps its own small helpers (`TestClock`, `TestPlayer`) instead of a shared test library.
- The dispatcher ships now with tests but no production handlers.
