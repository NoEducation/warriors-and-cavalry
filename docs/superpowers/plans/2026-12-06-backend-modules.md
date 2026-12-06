# Backend Modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split `backend-server` into a modular monolith (`Shared`, `Matches`, `Lobby`, the `Server` host), replace `Result`/`Refusal` with `OperationResult`, add a hand-written command/query dispatcher, and delete `Migrations.Tests`, without changing anything the game client sees.

**Architecture:** One project per module with `Domain/`, `Application/`, `Infrastructure/` folders; `Lobby → Matches → Shared`; the host wires them and owns SignalR. Live match state stays as direct service calls on in-memory objects; the dispatcher is for stored data, which comes in later specs.

**Tech Stack:** .NET 10, ASP.NET Core, SignalR, EF Core (Npgsql via Aspire), xunit.v3 on Microsoft.Testing.Platform, Testcontainers.

**Spec:** `docs/superpowers/specs/2026-12-06-backend-modules-design.md`

## Global Constraints

- No new NuGet packages. `<FrameworkReference Include="Microsoft.AspNetCore.App" />` is allowed (part of the SDK).
- No change to any hub method, message, record in `Contracts`, or refusal code string. `docs/multiplayer-protocol.md` is untouched.
- No dispatcher, handler lookup or database call on `SubmitCommand`, `ReportChecksum`, `MatchReady` or the turn clock.
- `Matches` never references `Lobby`. `Lobby` uses `Matches` only through `IMatchService`.
- Module types are `internal`, except `XxxModule`, the service and notifier interfaces, the options classes, and the records those use. `InternalsVisibleTo` the module's test project and `WarriorsAndCavalry.Server.Tests`.
- `Domain/` uses plain C#, `Contracts` and `Shared` only: no ASP.NET, EF Core, SignalR, `ILogger` or `IOptions`.
- Nullable on, warnings as errors, one public type per file named after it, file-scoped namespaces matching the folder, XML doc comment on every public member (test projects exempt). These come from `Directory.Build.props`.
- Commit messages are prefixed `server:` or `docs:`. No `Co-Authored-By` trailer and no tool attribution, per the root `AGENTS.md`.
- Gate: `dotnet build` and `dotnet test` from `backend-server/`, with Docker running.

## Review Focus

1. **A refusal code string drifts while it is renamed** (`Refusal.X` → `OperationErrors.X`): the client would show a generic error. Pinned by `OperationErrorsTests.Codes_MatchTheProtocol` (Task 2) and the existing `ProtocolTests.RefusalCodes_ReachTheClient`.
2. **`ServerFactory` no longer finds `TurnClock`** after it moves assembly: every hub test with a `TestClock` would throw in `Single`. The existing hub tests cover it; Task 3 Step 6 runs them.
3. **The development endpoints `/dev/lobbies` and `/dev/matches` silently disappear** when `MapLobby`/`MapMatches` move. Nothing tests them today. Pinned by `DevEndpointTests` (Task 4).
4. **Two concurrent dispatches share one scoped handler** (a later scoped DbContext would be used from two threads). Pinned by `DispatcherTests.EachCall_GetsItsOwnScope` (Task 5).
5. **`AddCqrs` called by two modules registers a handler twice**, so resolving the handler picks one arbitrarily or a later `IEnumerable` sees duplicates. Pinned by `DispatcherTests.AddCqrsTwice_RegistersEachHandlerOnce` (Task 5).

---

### Task 1: Delete the migrations tests

**Files:**
- Delete: `backend-server/tests/WarriorsAndCavalry.Migrations.Tests/` (whole folder)
- Modify: `backend-server/WarriorsAndCavalry.slnx` (remove its `<Project>` line)
- Modify: `backend-server/src/WarriorsAndCavalry.Migrations/WarriorsAndCavalry.Migrations.csproj` (remove `<InternalsVisibleTo Include="WarriorsAndCavalry.Migrations.Tests" />`)

**Interfaces:** none.

- [ ] **Step 1: Delete the folder and both references**
- [ ] **Step 2: Build**

Run: `dotnet build` (from `backend-server/`)
Expected: `Build succeeded`, 0 warnings.

- [ ] **Step 3: Commit**

```bash
git add -A backend-server
git commit -m "server: drop the migrations test project"
```

---

### Task 2: Shared project with OperationResult and players

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.Shared/WarriorsAndCavalry.Shared.csproj` (SDK `Microsoft.NET.Sdk`, `<FrameworkReference Include="Microsoft.AspNetCore.App" />`, `InternalsVisibleTo` `WarriorsAndCavalry.Shared.Tests`)
- Create: `src/WarriorsAndCavalry.Shared/Results/OperationError.cs`, `OperationErrors.cs`, `OperationResult.cs`, `OperationResultOfT.cs` (type `OperationResult<T>`)
- Move: `src/WarriorsAndCavalry.Server/Players/Player.cs`, `PlayerId.cs` → `src/WarriorsAndCavalry.Shared/Players/` (namespace `WarriorsAndCavalry.Shared.Players`)
- Delete: `src/WarriorsAndCavalry.Server/Shared/Result.cs`, `Shared/Refusal.cs`
- Rename: `src/WarriorsAndCavalry.Server/Realtime/Refusals.cs` → `Realtime/OperationResults.cs`
- Modify: every Server file that uses `Refusal`, `Result<T>`, `Players` (`LobbyRegistry`, `LobbyService`, `ILobbyService`, `Match`, `MatchService`, `IMatchService`, `GameHub`, `ConnectionRegistry`, notifiers)
- Modify: `WarriorsAndCavalry.Server.csproj` (reference `Shared`), `WarriorsAndCavalry.slnx`
- Create: `backend-server/tests/WarriorsAndCavalry.Shared.Tests/WarriorsAndCavalry.Shared.Tests.csproj` (reference `Shared`; `<FrameworkReference Include="Microsoft.AspNetCore.App" />`)
- Test: `tests/WarriorsAndCavalry.Shared.Tests/Results/OperationResultTests.cs`, `Results/OperationErrorsTests.cs`
- Modify: the Server.Tests files that use `Refusal.X` (`LobbyTests`, `MatchTests`) and `WarriorsAndCavalry.Server.Players`

**Interfaces:**
- Produces (namespace `WarriorsAndCavalry.Shared.Results`):
  - `public sealed record OperationError(string Code)`
  - `public static class OperationErrors` with one `public static OperationError X { get; }` per code: `HelloFirst`, `NotInMatch`, `MatchNotRunning`, `CommandTooLarge`, `TooManyCommands`, `BadChecksumTick`, `AlreadyInMatch`, `AlreadyInLobby`, `LobbyFull`, `LobbyGone`, `NotHost`, `NotEnoughPlayers`, `BuildMismatch`. Each `Code` equals the property name; the XML docs move over from `Refusal`.
  - `public class OperationResult { OperationError? Error; bool Success; static OperationResult Ok(); static OperationResult Fail(OperationError); implicit operator OperationResult(OperationError) }`. `Ok()` returns one cached instance; the constructor is `protected`.
  - `public sealed class OperationResult<T> : OperationResult where T : notnull { T? Value; static OperationResult<T> Ok(T value); static new OperationResult<T> Fail(OperationError); implicit from T; implicit from OperationError }`. `Ok(null!)` throws `ArgumentNullException`.
- Produces (namespace `WarriorsAndCavalry.Shared.Players`): `Player`, `PlayerId`, unchanged.
- Produces (Server, `internal static class OperationResults` in `Realtime/`): `void Check(OperationResult)`, `void Check(OperationError?)`, `Task Check(Task<OperationResult>)`, `Task<T> Unwrap<T>(Task<OperationResult<T>>)`. Each throws `HubException(error.Code)` on failure.
- Signature changes: `Match.Submit` → `OperationError?`; `Match.ReportChecksum` → `(OperationError? Error, DesyncNotice? Desync, MatchAbortedNotice? Stalled)`; `LobbyRegistry.Create/Join` → `OperationResult<LobbyView>`; `LobbyRegistry.Start` → `OperationResult<LobbyRoom>`; `ILobbyService.Create/Join` → `Task<OperationResult<LobbyView>>`; `ILobbyService.Start` → `Task<OperationResult>`; `IMatchService.Ready/ReportChecksum` → `Task<OperationResult>`; `IMatchService.Submit` → `OperationResult`.

- [ ] **Step 1: Write the failing tests**

```csharp
// OperationErrorsTests.cs
[Fact]
public void Codes_MatchTheProtocol() =>
    Assert.Equal(
        ["HelloFirst", "NotInMatch", "MatchNotRunning", "CommandTooLarge", "TooManyCommands", "BadChecksumTick",
         "AlreadyInMatch", "AlreadyInLobby", "LobbyFull", "LobbyGone", "NotHost", "NotEnoughPlayers", "BuildMismatch"],
        new[] { OperationErrors.HelloFirst, OperationErrors.NotInMatch, OperationErrors.MatchNotRunning,
                OperationErrors.CommandTooLarge, OperationErrors.TooManyCommands, OperationErrors.BadChecksumTick,
                OperationErrors.AlreadyInMatch, OperationErrors.AlreadyInLobby, OperationErrors.LobbyFull,
                OperationErrors.LobbyGone, OperationErrors.NotHost, OperationErrors.NotEnoughPlayers,
                OperationErrors.BuildMismatch }.Select(error => error.Code));

// OperationResultTests.cs
[Fact] public void Ok_Succeeds_WithNoError() { var r = OperationResult.Ok(); Assert.True(r.Success); Assert.Null(r.Error); }
[Fact] public void Fail_CarriesTheError() { OperationResult r = OperationErrors.LobbyFull; Assert.False(r.Success); Assert.Equal("LobbyFull", r.Error!.Code); }
[Fact] public void OkOfT_CarriesTheValue() { OperationResult<string> r = "view"; Assert.True(r.Success); Assert.Equal("view", r.Value); }
[Fact] public void FailOfT_HasNoValue() { OperationResult<string> r = OperationErrors.NotHost; Assert.False(r.Success); Assert.Null(r.Value); Assert.Equal(OperationErrors.NotHost, r.Error); }
[Fact] public void OkOfT_RefusesNull() => Assert.Throws<ArgumentNullException>(() => OperationResult<string>.Ok(null!));
```

- [ ] **Step 2: Run them to see them fail**

Run: `dotnet test --project tests/WarriorsAndCavalry.Shared.Tests`
Expected: the build fails because `OperationErrors` and `OperationResult` don't exist.

- [ ] **Step 3: Implement the Results types and move `Player`/`PlayerId`** as listed under Interfaces.
- [ ] **Step 4: Switch the server and its tests** to the new types and signatures; replace `Refusals.*` with `OperationResults.*` in `GameHub`. In `LobbyTests`/`MatchTests`, `Refusal.X` becomes `OperationErrors.X` and `.Refusal` becomes `.Error`.
- [ ] **Step 5: Run the gate**

Run: `dotnet build` then `dotnet test`
Expected: both green. `Codes_MatchTheProtocol` and `RefusalCodes_ReachTheClient` pass.

- [ ] **Step 6: Commit**

```bash
git add -A backend-server
git commit -m "server: OperationResult and the Shared project replace Result and Refusal"
```

---

### Task 3: Matches module

**Files:**
- Create: `src/WarriorsAndCavalry.Matches/WarriorsAndCavalry.Matches.csproj` (`Microsoft.NET.Sdk`, `<FrameworkReference Include="Microsoft.AspNetCore.App" />`, references `Shared` and `Contracts`, `InternalsVisibleTo` `WarriorsAndCavalry.Matches.Tests` and `WarriorsAndCavalry.Server.Tests`)
- Move to `src/WarriorsAndCavalry.Matches/Domain/`: `Match.cs`, `MatchPhase.cs`, `ChecksumJudge.cs`, `ChecksumVerdict.cs`, `MatchSnapshot.cs`, `MatchOptions.cs`
- Move to `src/WarriorsAndCavalry.Matches/Application/`: `IMatchService.cs`, `MatchService.cs`, `MatchRegistry.cs`, `IMatchNotifier.cs`, `TurnClock.cs`
- Create: `src/WarriorsAndCavalry.Matches/Infrastructure/.gitkeep`
- Move and rename: `Server/Matches/MatchesFeature.cs` → `Matches/MatchesModule.cs` (class `MatchesModule`, namespace `WarriorsAndCavalry.Matches`)
- Modify: `Server.csproj` (reference `Matches`), `Program.cs`, `Realtime/*` usings, `Server.Tests` usings (`ServerFactory`, `ProtocolTests`, hub tests), `WarriorsAndCavalry.slnx`
- Create: `tests/WarriorsAndCavalry.Matches.Tests/WarriorsAndCavalry.Matches.Tests.csproj` (references `Matches`)
- Move: `Server.Tests/Matches/MatchTests.cs`, `ChecksumJudgeTests.cs` → `Matches.Tests/Domain/` (namespace `WarriorsAndCavalry.Matches.Tests.Domain`)
- Copy: `Server.Tests/TestClock.cs` → `Matches.Tests/TestClock.cs` (namespace `WarriorsAndCavalry.Matches.Tests`); Server.Tests keeps its own copy

**Interfaces:**
- Consumes: Task 2's `OperationResult`, `OperationError`, `OperationErrors`, `Player`, `PlayerId`.
- Produces: namespaces `WarriorsAndCavalry.Matches` (`MatchesModule.AddMatches(IServiceCollection)`, `MatchesModule.MapMatches(WebApplication)`), `WarriorsAndCavalry.Matches.Application` (`IMatchService`, `IMatchNotifier`), `WarriorsAndCavalry.Matches.Domain` (`MatchOptions`, `MatchSnapshot`, `MatchPhase`). Their members are unchanged from Task 2.

`MatchOptions` goes in `Domain/`, not `Application/` as the spec lists it, because `Match` takes it and `Domain/` must not depend on `Application/`. It is plain C# with data annotations.

- [ ] **Step 1: Create the project and test project and move the files.** Fix namespaces to match the folders. `Match` becomes `internal` in `Domain` and keeps its constructor.
- [ ] **Step 2: Build**

Run: `dotnet build`
Expected: `Build succeeded`, 0 warnings. A `Domain/` file with a `using Microsoft.*` fails this review, not the build: check with `git grep -n "using Microsoft" -- backend-server/src/WarriorsAndCavalry.Matches/Domain` (expected: no output).

- [ ] **Step 3: Run the moved unit tests**

Run: `dotnet test --project tests/WarriorsAndCavalry.Matches.Tests`
Expected: every `MatchTests` and `ChecksumJudgeTests` test passes, with the same count as before the move.

- [ ] **Step 4: Run the server tests**

Run: `dotnet test --project tests/WarriorsAndCavalry.Server.Tests`
Expected: green. `ServerFactory` still finds and removes `TurnClock`.

- [ ] **Step 5: Run the full gate**

Run: `dotnet test`
Expected: green.

- [ ] **Step 6: Commit**

```bash
git add -A backend-server
git commit -m "server: Matches becomes its own module project"
```

---

### Task 4: Lobby module and the development endpoint test

**Files:**
- Create: `src/WarriorsAndCavalry.Lobby/WarriorsAndCavalry.Lobby.csproj` (same shape as Matches; also references `Matches`; `InternalsVisibleTo` `WarriorsAndCavalry.Lobby.Tests` and `WarriorsAndCavalry.Server.Tests`)
- Move to `Lobby/Domain/`: `LobbyRoom.cs`
- Move to `Lobby/Application/`: `ILobbyService.cs`, `LobbyService.cs`, `LobbyRegistry.cs` (with `LeaveOutcome`, split into its own file `LeaveOutcome.cs`), `ILobbyNotifier.cs`, `LobbyOptions.cs`
- Create: `src/WarriorsAndCavalry.Lobby/Infrastructure/.gitkeep`
- Move and rename: `Server/Lobby/LobbyFeature.cs` → `Lobby/LobbyModule.cs` (class `LobbyModule`, namespace `WarriorsAndCavalry.Lobby`)
- Modify: `Server.csproj`, `Program.cs`, `Realtime/*`, `Server.Tests` usings, `WarriorsAndCavalry.slnx`
- Create: `tests/WarriorsAndCavalry.Lobby.Tests/WarriorsAndCavalry.Lobby.Tests.csproj`
- Move: `Server.Tests/Lobby/LobbyTests.cs` → `Lobby.Tests/Application/LobbyTests.cs` (namespace `WarriorsAndCavalry.Lobby.Tests.Application`)
- Create: `tests/WarriorsAndCavalry.Server.Tests/DevEndpointTests.cs`

**Interfaces:**
- Consumes: `IMatchService` (Task 3), Task 2's types.
- Produces: `WarriorsAndCavalry.Lobby.LobbyModule.AddLobby(IServiceCollection)`, `.MapLobby(WebApplication)`; `WarriorsAndCavalry.Lobby.Application.ILobbyService`, `ILobbyNotifier`, `LobbyOptions`.

- [ ] **Step 1: Write the failing endpoint test** (before the move, so it is seen to pass on the old code too)

```csharp
public sealed class DevEndpointTests(PostgresContainer postgres)
{
    [Fact]
    public async Task DevEndpoints_ListLobbiesAndMatches()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var ann = await TestPlayer.Connect(factory, "Ann");
        await ann.CreateLobby("Evening");
        using var http = factory.CreateClient();

        var lobbies = await http.GetFromJsonAsync<List<LobbyView>>("/dev/lobbies", ContractJson.Options, TestContext.Current.CancellationToken);
        var matches = await http.GetAsync("/dev/matches", TestContext.Current.CancellationToken);

        Assert.Equal("Evening", Assert.Single(lobbies!).Name);
        Assert.Equal(HttpStatusCode.OK, matches.StatusCode);
    }
}
```

Use whatever JSON options the hub uses (`ContractJson` in Contracts). If the endpoint serialises with the default web options instead, use `JsonSerializerOptions.Web`.

- [ ] **Step 2: Run it on the current code**

Run: `dotnet test --project tests/WarriorsAndCavalry.Server.Tests --filter-method "*DevEndpoints*"`
Expected: PASS. This pins today's behaviour before the move.

- [ ] **Step 3: Create the projects and move the files**, fixing namespaces. `Program.cs` now calls `AddLobby`/`AddMatches` and `MapLobby`/`MapMatches` from the module namespaces.
- [ ] **Step 4: Build and check the boundaries**

Run: `dotnet build`, then `git grep -n "WarriorsAndCavalry.Lobby" -- backend-server/src/WarriorsAndCavalry.Matches`
Expected: build succeeds; grep prints nothing.

- [ ] **Step 5: Run the gate**

Run: `dotnet test`
Expected: green, including `LobbyTests` (same count as before), `DevEndpoints_ListLobbiesAndMatches` and every hub test. `src/WarriorsAndCavalry.Server/` now has no `Lobby/`, `Matches/`, `Players/` or `Shared/` folder.

- [ ] **Step 6: Commit**

```bash
git add -A backend-server
git commit -m "server: Lobby becomes its own module project"
```

---

### Task 5: Command/query dispatcher

**Files:**
- Create in `src/WarriorsAndCavalry.Shared/Cqrs/`: `ICommand.cs` (both `ICommand` and `ICommand<TResult>`, a documented exception to one type per file, since the generic is the same concept), `IQuery.cs`, `ICommandHandler.cs` (both arities), `IQueryHandler.cs`, `IDispatcher.cs`, `Dispatcher.cs` (internal), `CqrsRegistration.cs`
- Test: `tests/WarriorsAndCavalry.Shared.Tests/Cqrs/DispatcherTests.cs`

If the analyzers object to two types in one file, split them (`ICommandOfT.cs`, `ICommandHandlerOfT.cs`), following `OperationResultOfT.cs`.

**Interfaces:**
- Produces (namespace `WarriorsAndCavalry.Shared.Cqrs`):
  - `public interface ICommand;` `public interface ICommand<TResult> where TResult : notnull;` `public interface IQuery<TResult> where TResult : notnull;`
  - `public interface ICommandHandler<in TCommand> where TCommand : ICommand { Task<OperationResult> Handle(TCommand command, CancellationToken ct); }`
  - `public interface ICommandHandler<in TCommand, TResult> where TCommand : ICommand<TResult> where TResult : notnull { Task<OperationResult<TResult>> Handle(TCommand command, CancellationToken ct); }`
  - `public interface IQueryHandler<in TQuery, TResult> where TQuery : IQuery<TResult> where TResult : notnull { Task<OperationResult<TResult>> Handle(TQuery query, CancellationToken ct); }`
  - `public interface IDispatcher { Task<OperationResult> Send(ICommand command, CancellationToken ct = default); Task<OperationResult<TResult>> Send<TResult>(ICommand<TResult> command, CancellationToken ct = default) where TResult : notnull; Task<OperationResult<TResult>> Query<TResult>(IQuery<TResult> query, CancellationToken ct = default) where TResult : notnull; }`
  - `public static class CqrsRegistration { public static IServiceCollection AddCqrs(this IServiceCollection services, params Assembly[] assemblies); }`

The `Dispatcher` is registered as a singleton (`TryAddSingleton<IDispatcher, Dispatcher>`) and takes `IServiceScopeFactory`. For each call it creates an async scope, resolves the closed handler type built from the request's runtime type, awaits it and disposes the scope. A `ConcurrentDictionary<Type, …>` caches one compiled call per request type, built through a private generic helper method, so a call needs no reflection `Invoke`. `AddCqrs` scans for non-abstract classes that implement a closed form of one of the three handler interfaces and registers each pair with `TryAdd(ServiceDescriptor.Scoped(interface, class))`. A missing handler throws `InvalidOperationException` naming the request type.

- [ ] **Step 1: Write the failing tests** (the test requests and handlers are nested private types in the test class, and the tests call `AddCqrs(typeof(DispatcherTests).Assembly)`)

```csharp
[Fact] public async Task Send_RunsTheCommandHandler()            // Ping : ICommand → handler records it ran; result.Success
[Fact] public async Task Send_ReturnsTheHandlersValue()          // Make : ICommand<int> → handler returns 42; Assert.Equal(42, result.Value)
[Fact] public async Task Query_ReturnsTheHandlersFailure()       // Find : IQuery<string> → handler returns OperationErrors.LobbyGone; Assert.Equal(OperationErrors.LobbyGone, result.Error)
[Fact] public async Task MissingHandler_Throws()                 // Orphan : ICommand with no handler → Assert.ThrowsAsync<InvalidOperationException>
[Fact] public async Task EachCall_GetsItsOwnScope()              // a handler holding a scoped ScopeMarker (Guid) returns its id; two concurrent Query calls → Assert.NotEqual(first.Value, second.Value)
[Fact] public void AddCqrsTwice_RegistersEachHandlerOnce()       // services.AddCqrs(asm).AddCqrs(asm) → Assert.Single(services, d => d.ServiceType == typeof(ICommandHandler<Ping>)); Assert.Single(services, d => d.ServiceType == typeof(IDispatcher))
```

- [ ] **Step 2: Run them to see them fail**

Run: `dotnet test --project tests/WarriorsAndCavalry.Shared.Tests`
Expected: the build fails because the Cqrs types don't exist.

- [ ] **Step 3: Implement the Cqrs types** as listed under Interfaces.
- [ ] **Step 4: Run the tests**

Run: `dotnet test --project tests/WarriorsAndCavalry.Shared.Tests`
Expected: all pass.

- [ ] **Step 5: Wire it in.** `MatchesModule.AddMatches` and `LobbyModule.AddLobby` each call `services.AddCqrs(typeof(XxxModule).Assembly)`. They register no handlers yet, but the convention is in place.
- [ ] **Step 6: Run the gate**

Run: `dotnet build` then `dotnet test`
Expected: green.

- [ ] **Step 7: Commit**

```bash
git add -A backend-server
git commit -m "server: command and query dispatcher in Shared"
```

---

### Task 6: Update backend-server/AGENTS.md

**Files:**
- Modify: `backend-server/AGENTS.md`

- [ ] **Step 1: Rewrite the Layout table** with `Shared`, `Matches`, `Lobby`, `Server` (the host: Realtime, Persistence, Program) and the test projects (`Shared.Tests`, `Matches.Tests`, `Lobby.Tests`, `Server.Tests`, `Contracts.Tests`, `AppHost.Tests`). Drop `Migrations.Tests`, and drop the line "One test project per project above".
- [ ] **Step 2: Replace "Features in the Server project" with "Modules"**, covering:
  - one project per module, with the `Domain/`, `Application/` and `Infrastructure/` folders and what may go in each (the Domain rule from Global Constraints)
  - the entry point `XxxModule` with `AddXxx`/`MapXxx`
  - the visibility rules, and that modules talk only through public interfaces
  - the module's own DbContext and schema when it gets tables (`GameDb` in the host until then)
  - the two paths: live state through direct service calls, stored data through `IDispatcher` with one handler per command or query in `Application/Commands|Queries/`, plain services for work that neither stores nor queries
  - the rule that live state is persisted through a `Channel<T>` and a `BackgroundService`, never awaited from the live path
  - `OperationResult` and `OperationErrors` as the way to say no, with codes listed in `docs/multiplayer-protocol.md`
- [ ] **Step 3: Check that nothing else still points at old paths**

Run: `git grep -n "Server/Lobby\|Server/Matches\|Refusal\b\|Migrations.Tests" -- backend-server ':!**/bin/**' ':!**/obj/**'`
Expected: no hits outside the dated scaffold spec and plan, which stay as history.

- [ ] **Step 4: Commit**

```bash
git add backend-server/AGENTS.md
git commit -m "docs: backend-server rules for modules, OperationResult and the dispatcher"
```

---

### Task 7: Final gate on HEAD

- [ ] **Step 1:** With Docker running, from `backend-server/` run `dotnet build` then `dotnet test`. Expected: both green on the committed HEAD. Report the test counts per project.
