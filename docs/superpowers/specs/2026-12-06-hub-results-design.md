# Hub results: every call answers with a result

Status: draft, awaiting the owner's approval.
Touches: `backend-server/` (Contracts, Shared, Server) and `game-engine/` (`src/multiplayer/`), and the wire protocol
(`docs/multiplayer-protocol.md`).

## Intent

Every hub call should answer the client with a result, success with a value or failure with an error code, instead of
throwing. Today:

- An expected "no" (`LobbyFull`, `NotHost` …) reaches the client as a `HubException` whose message is the code
  (`Realtime/OperationResults.cs` throws it; `Caller()` throws `HelloFirst`).
- An unexpected exception (a bug, the database down) reaches the client as SignalR's generic "An unexpected error
  occurred invoking …", and the connection stays open as if nothing happened.

After this change, the services, commands and queries keep returning `OperationResult`. The hub methods return those
results unchanged, and **one global hub filter** turns every reply into a result envelope on the wire. The same filter
catches any unexpected exception, logs it, answers `ServerError`, and **closes the caller's connection**. Services get
no `try`/`catch` of their own.

## Goals

- Every hub method's reply on the wire is a `HubResult` envelope: `{ ok: true, value? }` or `{ ok: false, error }`.
- Hub methods return `OperationResult` / `OperationResult<T>` straight from the services; no `Unwrap`/`Check`.
- An unexpected exception in any hub call is caught in one place (an `IHubFilter`): logged with the method and
  connection, answered as `{ ok: false, error: "ServerError" }`, and then that connection is closed.
- The client decodes the envelope in its one `invoke` function; a failure stays `HubCallFailed`, with the code as its
  message, so the existing code-to-sentence mapping (`lobby-text.ts`) keeps working.

## Non-goals

- One error per result, as now; no list of errors.
- Server → client messages (`TurnClosed`, `LobbyUpdated` …) do not change.
- Exceptions outside hub calls (the turn clock, the latency outbox, `OnDisconnectedAsync`) are handled as today.
- No reconnect logic on the client: a closed connection goes down the existing "connection lost" path.

## Anti-goals

- No exception text, type or stack trace in what the client receives: only the code `ServerError`.
- No `try`/`catch` added to services, handlers or hub methods to produce results.
- The live path (`SubmitCommand`, many times a second) gets no extra allocation beyond the reply envelope, and no
  reflection per call.

## Approaches

| | How | Trade-off |
| --- | --- | --- |
| **A (picked)** | Hub methods return `OperationResult`; a global filter turns every reply into `HubResult` and every unexpected exception into a `ServerError` result plus a closed connection | One place does it all; the methods' declared types are not what the wire carries, so the protocol doc and fixtures define the wire |
| B | Each hub method converts its own result (`.ToHub()`) to `HubResult<T>`; the filter handles only exceptions | Signatures show the wire shape, but the conversion is repeated in every method |

The owner picked **A**: one global filter, no per-method or per-service handling.

## Design

### Wire

Every hub method answers a `HubResult` (camelCase, like every contract):

```json
{ "ok": true, "value": { "lobbyId": "…", "…": "…" } }
{ "ok": true }
{ "ok": false, "error": "LobbyFull" }
{ "ok": false, "error": "ServerError" }
```

- `value` is the method's value on success and is left out for methods with no value (null is also accepted).
- `error` is one code from the *Refusals* table and is present only when `ok` is false.
- **The one exception is `ProtocolMismatch`.** A client on another protocol version cannot be expected to read the
  envelope, so `Hello` with the wrong version still fails as a `HubException` with message `ProtocolMismatch:N`,
  exactly as in protocol 2. The filter lets a `HubException` through unchanged and does not close the connection.
- `ProtocolVersion.Current` goes from 2 to 3.

### Server

- **Contracts:** a `HubResult` record (`Ok`, `Value`, `Error`). `Value` is typed `object?`, so System.Text.Json
  serialises it by its runtime type. No ASP.NET dependency.
- **Shared:** a new code `OperationErrors.ServerError` ("The server failed while handling the call; the connection is
  closed"). The filter needs the value of an `OperationResult<T>` without knowing `T`. Expose it without reflection per
  call, for example a virtual `object? BoxedValue` on `OperationResult` overridden by `OperationResult<T>` (the
  builder's call on the exact member).
- **`HubResultFilter : IHubFilter`** in `Server/Realtime/`, registered **first** so it is the outermost filter and also
  wraps `LatencyHubFilter`:
  - `next` returns an `OperationResult` → `HubResult` with its error code, or with its value.
  - `next` returns anything else (Ping's `PongResponse`, `Hello`'s `HelloResult`, `null` for a `Task`/`void` method)
    → `{ ok: true, value }`.
  - `next` throws `HubException` → rethrown unchanged (only `ProtocolMismatch`).
  - `next` throws anything else → logged as an error with the hub method name and connection id; the reply is
    `{ ok: false, error: "ServerError" }`; the connection is closed (`Context.Abort()`).
- **Closing after the reply.** SignalR may drop the reply if the connection is aborted before the completion message is
  written. A test against the real host must show the client receives `ServerError` **and** then sees the connection
  close. If an immediate `Abort()` loses the reply, the builder closes the connection just after the reply is flushed
  (for example by deferring `Abort()` past the return). The builder picks the mechanism; the test is the requirement.
- **`GameHub`:**
  - `CreateLobby`, `JoinLobby` → `Task<OperationResult<LobbyView>>`.
  - `StartMatch`, `MatchReady`, `ReportChecksum` → `Task<OperationResult>`.
  - `SubmitCommand` → `OperationResult`.
  - `ListLobbies`, `LeaveLobby`, `LeaveMatch` → `OperationResult` / `OperationResult<T>`, so they too can say `HelloFirst`.
  - `Ping`, `Hello` keep their types: the filter wraps them.
  - `Caller()` gives back the player or `HelloFirst` as a value, so no hub method throws for a refusal.
  - `Realtime/OperationResults.cs` is deleted.
- **Docs in the code:** the `OperationError` summary and the "Saying no" section of `backend-server/AGENTS.md` change
  from "the hub turns it into a `HubException`" to "the hub returns it; `HubResultFilter` puts it on the wire, and turns
  an unexpected exception into `ServerError` and a closed connection". Services still never catch exceptions to make
  results.

### Client (`game-engine/src/multiplayer/`)

- `protocol.ts`: a `HubResultSchema` for the envelope.
- `hub-connection.ts` `invoke`: decode the reply as `HubResultSchema`.
  - `ok: true` → decode `value` with the caller's `reply` schema, as today.
  - `ok: false` → fail with `HubCallFailed { method, message: error }`.
  - A rejected invoke (`ProtocolMismatch`, a lost connection) → `HubCallFailed` as today.
- `NoReplySchema` stays `Schema.Unknown`, so a missing `value` decodes.
- `ServerError` gets a sentence where refusals are shown (`lobby-text.ts` already falls back to "The server could not
  do that just now."). The closed connection then reaches the player through the existing connection-lost handling.

### Protocol doc and fixtures

- `docs/multiplayer-protocol.md`:
  - The *Refusals* section describes the envelope, the `ProtocolMismatch` exception and `ServerError` (the connection
    then closes).
  - `ServerError` is added to the table.
  - The version becomes 3.
- New fixtures in `docs/multiplayer-protocol/fixtures/`: `hub-result-value.json`, `hub-result-empty.json`,
  `hub-result-refused.json`. `WarriorsAndCavalry.Contracts.Tests` writes and checks them; the game's
  `tests/protocol.test.ts` decodes them.

## Tests

- **Server.Tests** (real host):
  - A refusal (`JoinLobby` of a full lobby) comes back as `{ ok: false, error: "LobbyFull" }` and the connection stays
    open.
  - A call before `Hello` → `HelloFirst` result.
  - `Hello` with a wrong version → `HubException` `ProtocolMismatch:3`; the connection stays open.
  - A service that throws (a throwing `ILobbyService` swapped in with `ConfigureTestServices`) → the client receives
    `ServerError`, the connection then closes, the error is logged, and the reply carries no exception text.
  - All of the above also with simulated latency on, since the filter order matters.
- **Shared.Tests:** the boxed value of `OperationResult<T>`.
- **Contracts.Tests:** the new fixtures.
- **game-engine:**
  - `invoke` with a stand-in `RawHub`: ok with value, ok without value, refused, and a rejected promise.
  - The fixture decoding in `protocol.test.ts`.

## Left to the builder

- The exact member that exposes an `OperationResult<T>`'s value untyped.
- How the connection is closed after the reply is flushed, if an immediate `Abort()` loses it.
- The log message's wording and level (an error).
- Commit split along the repo's prefixes (`server:`, `net:`/`multiplayer:` for the client, `docs:`); each project's gate
  green before the PR.
