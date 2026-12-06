# Hub Results Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every hub call answers `{ ok, value?, error? }`. One global hub filter builds that answer from the hub
methods' `OperationResult`s and turns any unexpected exception into `ServerError`, then closes the connection.

**Architecture:**
- Hub methods return the services' `OperationResult` / `OperationResult<T>` unchanged.
- `HubResultFilter`, the outermost `IHubFilter`, maps every return value to the `HubResult` contract record.
- The filter catches non-`HubException` exceptions: it logs them, answers `ServerError` and aborts the connection.
- The game client's single `invoke` decodes the envelope and turns `ok: false` into `HubCallFailed { message: code }`.

**Tech Stack:** .NET 10, ASP.NET Core SignalR, xUnit v3 (Microsoft.Testing.Platform); TypeScript, Effect, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-hub-results-design.md`

## Global Constraints

- No `try`/`catch` in services, handlers or hub methods to make results; only `HubResultFilter` catches.
- The client never receives exception text, type or stack: only the code `ServerError`.
- `ProtocolMismatch` stays a `HubException` with message `ProtocolMismatch:N`. The filter rethrows any `HubException`
  unchanged and does not close the connection for it.
- `ProtocolVersion.Current` becomes `3`.
- Existing error codes never change; `ServerError` is new and is added to `docs/multiplayer-protocol.md`.
- No per-call reflection in the filter (the `SubmitCommand` path runs many times a second).
- No new NuGet or npm packages. Commits carry an area prefix (`server:`, `multiplayer:`, `docs:`) and no AI attribution
  trailer.
- Gates:
  - `backend-server/`: `dotnet build` and `dotnet test`, with Docker running.
  - `game-engine/`: `npm test` and `npm run build`.

## Review Focus

1. **An exception in a `void`/`Task` hub method** (`SubmitCommand`, `LeaveLobby`) must still produce `ServerError` and
   close the connection, not slip past as a null result. Task 3, test `ThrowingService_InVoidMethod_AnswersServerErrorAndCloses`.
2. **Filter order with simulated latency on.** An exception must not escape around `LatencyHubFilter` and reach the
   client as SignalR's generic error. Task 3 runs the `ServerError` test with latency on as well.
3. **A refusal must not close the connection.** After `LobbyFull` the same connection keeps working. Task 3, test
   `Refusal_LeavesTheConnectionOpen`.
4. **`value` left out vs `null`.** A no-value success (`{ "ok": true }`, `value` omitted) must decode on the client the
   same as `value: null`. Task 4 covers it, with the `hub-result-empty.json` fixture from Task 2.
5. **The `ServerError` reply must arrive before the close.** The client must see `ServerError`, not just a lost
   connection. Task 3's `ServerError` test asserts both, in that order.

---

### Task 1: `ServerError` code and an untyped value on `OperationResult`

**Files:**
- Modify: `backend-server/src/WarriorsAndCavalry.Shared/Results/OperationErrors.cs`
- Modify: `backend-server/src/WarriorsAndCavalry.Shared/Results/OperationResult.cs`
- Modify: `backend-server/src/WarriorsAndCavalry.Shared/Results/OperationResultOfT.cs`
- Modify: `backend-server/src/WarriorsAndCavalry.Shared/Results/OperationError.cs` (summary only)
- Test: `backend-server/tests/WarriorsAndCavalry.Shared.Tests/Results/OperationErrorsTests.cs`
- Test: `backend-server/tests/WarriorsAndCavalry.Shared.Tests/Results/OperationResultTests.cs`

**Interfaces:**
- Produces:
  - `OperationErrors.ServerError` (code `"ServerError"`).
  - `public virtual object? BoxedValue` on `OperationResult`: `null` on the base class, and the `Value` on
    `OperationResult<T>`.

- [ ] **Step 1: Write the failing tests**
  - In `OperationErrorsTests`, add `"ServerError"` to the expected code list and `OperationErrors.ServerError` to the
    list of errors.
  - In `OperationResultTests`, add:

```csharp
[Fact]
public void BoxedValue_IsTheValue_OrNull()
{
    OperationResult<string> ok = "view";
    OperationResult<string> failed = OperationErrors.LobbyFull;
    Assert.Equal("view", ((OperationResult)ok).BoxedValue);
    Assert.Null(((OperationResult)failed).BoxedValue);
    Assert.Null(OperationResult.Ok().BoxedValue);
}
```

- [ ] **Step 2: Run them to see them fail.** From `backend-server/`, run
  `dotnet test --project tests/WarriorsAndCavalry.Shared.Tests`. Expected: a build error, since `ServerError` and
  `BoxedValue` do not exist yet.
- [ ] **Step 3: Implement.**
  - Add `ServerError` with the doc comment "The server failed while handling the call; the connection is then closed."
  - Add `BoxedValue` (virtual on the base, `override => Value` on `OperationResult<T>`), with XML docs saying it is
    for code that does not know `T`, such as the hub filter.
  - Rewrite `OperationError`'s summary: the hub returns the result, and `HubResultFilter` puts the code on the wire as
    `{ ok: false, error }`.
- [ ] **Step 4: Run the same command.** Expected: all tests pass.
- [ ] **Step 5: Commit.** `server: ServerError code and OperationResult.BoxedValue`

### Task 2: The `HubResult` contract, its fixtures, protocol 3 and the protocol doc

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.Contracts/Realtime/HubResult.cs`
- Modify: `backend-server/src/WarriorsAndCavalry.Contracts/Realtime/ProtocolVersion.cs` (`Current = 3`)
- Modify: `backend-server/tests/WarriorsAndCavalry.Contracts.Tests/Matches/ProtocolFixtures.cs` (three samples)
- Create, generated: `docs/multiplayer-protocol/fixtures/hub-result-value.json`, `hub-result-empty.json`,
  `hub-result-refused.json`
- Modify: `docs/multiplayer-protocol.md`

**Interfaces:**
- Produces:
  - `public sealed record HubResult(bool Ok, [property: JsonIgnore(Condition = WhenWritingNull)] object? Value, [property: JsonIgnore(Condition = WhenWritingNull)] string? Error)`
    in namespace `WarriorsAndCavalry.Contracts.Realtime`.
  - The factory methods `HubResult.Success(object? value)` and `HubResult.Refused(string code)`.
- Wire shapes, checked by the fixtures:
  - `hub-result-value.json`: `{"ok":true,"value":<the PongResponse sample>}`
  - `hub-result-empty.json`: `{"ok":true}`
  - `hub-result-refused.json`: `{"ok":false,"error":"LobbyFull"}`

- [ ] **Step 1: Add the three samples to `ProtocolFixtures.Samples`.**
  - Value: `HubResult.Success(new PongResponse("ping", <a fixed DateTimeOffset>))`
  - Empty: `HubResult.Success(null)`
  - Refused: `HubResult.Refused("LobbyFull")`
- [ ] **Step 2: Run** `dotnet test --project tests/WarriorsAndCavalry.Contracts.Tests`. Expected: a build error, since
  `HubResult` does not exist yet.
- [ ] **Step 3: Implement `HubResult` and bump `ProtocolVersion.Current` to 3.** Run again with `UPDATE_FIXTURES=1` to
  write the three files, then without it. Expected: all tests pass, and the files hold exactly the shapes above.
- [ ] **Step 4: Update `docs/multiplayer-protocol.md`.**
  - Set the version to 3.
  - Rewrite *Refusals*: every call answers `HubResult`. `value` is left out when the method has none, and null is
    also accepted. A refusal is `ok: false` with `error` set to its code. `ProtocolMismatch` alone still arrives as a
    rejected call whose message is `ProtocolMismatch:N`.
  - Add the row ``| `ServerError` | The server failed handling the call; the server then closes the connection | (this phase) |``,
    using the next status number the doc uses.
  - Mention the three new fixtures under *Fixtures*.
- [ ] **Step 5: Commit.** `server: HubResult contract and protocol 3` (code and fixtures), then
  `docs: hub results in the protocol`.

### Task 3: `HubResultFilter` and hub methods that return results

**Files:**
- Create: `backend-server/src/WarriorsAndCavalry.Server/Realtime/HubResultFilter.cs`
- Modify: `backend-server/src/WarriorsAndCavalry.Server/Realtime/RealtimeFeature.cs` (register the filter before
  `LatencyHubFilter`)
- Modify: `backend-server/src/WarriorsAndCavalry.Server/Realtime/GameHub.cs`
- Delete: `backend-server/src/WarriorsAndCavalry.Server/Realtime/OperationResults.cs`
- Modify: `backend-server/AGENTS.md` (*Saying no*, last bullet)
- Modify: `backend-server/tests/WarriorsAndCavalry.Server.Tests/ServerFactory.cs` (optional
  `Action<IServiceCollection>? services` constructor parameter, applied in `ConfigureTestServices`)
- Create: `backend-server/tests/WarriorsAndCavalry.Server.Tests/HubCalls.cs`
- Modify: `backend-server/tests/WarriorsAndCavalry.Server.Tests/TestPlayer.cs`, `Realtime/ProtocolTests.cs`,
  `Lobby/LobbyHubTests.cs`, `Matches/MatchHubTests.cs`, `Realtime/GameHubTests.cs`, `Realtime/LatencyTests.cs`
- Create: `backend-server/tests/WarriorsAndCavalry.Server.Tests/Realtime/HubResultFilterTests.cs`

**Interfaces:**
- Consumes: `OperationResult.BoxedValue` and `OperationErrors.ServerError` (Task 1); `HubResult.Success` and
  `HubResult.Refused` (Task 2).
- Produces:
  - `internal sealed class HubResultFilter(ILogger<HubResultFilter> log) : IHubFilter`, which maps return values as
    follows:
    - `OperationResult` that succeeded → `HubResult.Success(r.BoxedValue)`
    - `OperationResult` that failed → `HubResult.Refused(r.Error.Code)`
    - any other value, or `null` → `HubResult.Success(value)`
    - `HubException` → rethrown unchanged
    - any other exception → logged at Error level with the method name and connection id, the connection aborted, and
      `HubResult.Refused("ServerError")` returned
  - Test helpers in `HubCalls.cs`:
    - `Task<T> Call<T>(this HubConnection c, string method, params object[] args)`: reads `HubResult` and deserialises
      `Value` (a `JsonElement`) with `ContractJson.Options`. It throws `Refused(code)` when `ok` is false.
    - `Task Call(this HubConnection c, string method, params object[] args)`
    - `public sealed class Refused(string code) : Exception(code) { public string Code => code; }`
- New `GameHub` signatures:

| Method | Returns |
| --- | --- |
| `ListLobbies` | `Task<OperationResult<IReadOnlyList<LobbySummary>>>` |
| `CreateLobby`, `JoinLobby` | `Task<OperationResult<LobbyView>>` |
| `LeaveLobby`, `StartMatch`, `MatchReady`, `ReportChecksum`, `LeaveMatch` | `Task<OperationResult>` |
| `SubmitCommand` | `OperationResult` |
| `Ping`, `Hello` | unchanged |

  `Caller()` becomes `OperationResult<Player> Caller()`, returning `HelloFirst` as a value.

- [ ] **Step 1: Move the test helpers to `Call`.**
  - Write `HubCalls.cs`.
  - Switch `TestPlayer` (`ListLobbies`, `CreateLobby`, `JoinLobby`, `Invoke`, and `Hello` in `Connect`) and the
    direct `InvokeAsync` calls in the test files to `Call`.
  - Replace `Assert.ThrowsAsync<HubException>` with `Assert.ThrowsAsync<Refused>` and compare
    `Assert.Equal("LobbyFull", e.Code)` instead of `Contains`.
  - Keep `Hello_WithAnotherProtocolVersion_IsRefused` on a raw `InvokeAsync` expecting `HubException` with
    `ProtocolMismatch:3`.
- [ ] **Step 2: Write `HubResultFilterTests`.**
  - `Refusal_LeavesTheConnectionOpen`: a full lobby's `JoinLobby` throws `Refused("LobbyFull")`; then `ListLobbies`
    on the same connection succeeds.
  - `ThrowingService_AnswersServerErrorAndCloses`:
    - Build `ServerFactory` with `services`, replacing `ILobbyService` with a stand-in whose `List()` throws
      `InvalidOperationException("secret detail")`.
    - `Call("ListLobbies")` throws `Refused` with `Code == "ServerError"` and no `"secret detail"` in `Message`.
    - Then the connection's `Closed` event fires within 10 s, and `connection.State` is `Disconnected`.
  - `ThrowingService_InVoidMethod_AnswersServerErrorAndCloses`: the same, with the stand-in's `Leave` throwing,
    called through `LeaveLobby`.
  - `ThrowingService_WithLatency_AnswersServerErrorAndCloses`: the first case, with
    `Realtime:SimulatedLatency:Milliseconds=20`. Copy the exact keys from `LatencyTests`.
  - `ServerError_IsLogged`: capture the logs with a test logger provider added in `services`, and assert one Error
    entry naming `ListLobbies`.
- [ ] **Step 3: Run** `dotnet test --project tests/WarriorsAndCavalry.Server.Tests`. Expected: FAIL, because replies
  are not envelopes yet (`Call` cannot read a `HubResult`).
- [ ] **Step 4: Implement the filter, its registration (first) and the new `GameHub` signatures.**
  - Delete `OperationResults.cs`.
  - First try `invocationContext.Context.Abort()` straight after building the `ServerError` reply. If the test shows
    the reply is lost, close the connection after the reply is flushed: hand the `Abort()` to a continuation that runs
    after the filter returns, for example `_ = Task.Run(async () => { await Task.Yield(); context.Abort(); })`, and
    let the test pick the variant.
  - Update the `GameHub` class summary ("turns a refusal into a HubException" → "returns the result;
    `HubResultFilter` puts it on the wire").
  - Rewrite the last *Saying no* bullet in `backend-server/AGENTS.md`: the hub returns the result; `HubResultFilter`
    sends `{ ok, value?, error? }` and turns any unexpected exception into `ServerError` and a closed connection, so
    nothing else catches exceptions to make results.
- [ ] **Step 5: Run** `dotnet test --project tests/WarriorsAndCavalry.Server.Tests`. Expected: all tests pass.
- [ ] **Step 6: Commit.** `server: HubResultFilter answers every hub call with a result`

### Task 4: The game client reads the envelope

**Files:**
- Modify: `game-engine/src/multiplayer/protocol.ts` (add `HubResultSchema`)
- Modify: `game-engine/src/multiplayer/hub-connection.ts` (`invoke`)
- Modify: the file that defines `PROTOCOL_VERSION` (set it to 3)
- Modify: `game-engine/src/game/lobby-text.ts` (`ServerError` sentence)
- Modify: `game-engine/tests/fake-hub.ts`
- Test: `game-engine/tests/hub-connection.test.ts`, `tests/protocol.test.ts`, `tests/lobby-text.test.ts`

**Interfaces:**
- Consumes: the wire shapes and fixture files from Task 2.
- Produces:
  - `HubResultSchema`: `{ ok: boolean, value?: unknown, error?: string }`.
  - `invoke` keeps its signature and stays `Effect<A, HubCallFailed>`.
  - On `ok: false`, `invoke` fails with `HubCallFailed { method, message: error }`.
- `FakeHub` changes:
  - `invoke` now resolves `{ ok: true, value: <reply> }` for `replies`/`reply`, and `{ ok: false, error: <text> }` for
    `refusals`.
  - A new `rejections: Map<string, string>` rejects with `new Error(text)`, as `ProtocolMismatch` does.
  - Existing tests keep setting plain replies.

- [ ] **Step 1: Write the failing tests.**
  - `protocol.test.ts`: `HubResultSchema` decodes the three `hub-result-*.json` fixtures. The empty one has no
    `value`; the refused one has `error === 'LobbyFull'`.
  - `hub-connection.test.ts`:
    - A reply `{ ok: true, value: <pong> }` decodes to the pong.
    - `{ ok: true }` with `NoReplySchema` succeeds.
    - `{ ok: false, error: 'LobbyFull' }` fails `HubCallFailed` with `message === 'LobbyFull'`.
    - A rejection `ProtocolMismatch:3` fails `HubCallFailed` with that message.
    - A reply that is not an envelope (`42`) fails `HubCallFailed`.
  - `lobby-text.test.ts`: `lobbyRefusalText('ServerError')` is
    `'The server failed; reconnect to keep playing.'`
- [ ] **Step 2: Run** `npm test`. Expected: the new tests fail.
- [ ] **Step 3: Implement `HubResultSchema`, the new `invoke`, the `FakeHub` changes, the protocol version 3 and the
  `ServerError` sentence.**
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: both pass.
- [ ] **Step 5: Commit.** `multiplayer: client reads hub results (protocol 3)`

### Task 5: Gates on the committed HEAD

- [ ] **Step 1:** From `backend-server/`, with Docker running, run `dotnet build` and `dotnet test`. Expected: 0
  warnings and every test project passes.
- [ ] **Step 2:** From `game-engine/`, run `npm test` and `npm run build`. Expected: both pass.
- [ ] **Step 3:** Search for leftovers. `git grep -n "HubException" backend-server/src` must find only the `Hello`
  mismatch and its doc comment; `git grep -n "OperationResults\." backend-server` must find nothing.
