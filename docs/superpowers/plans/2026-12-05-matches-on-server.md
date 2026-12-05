# Matches on the Server (Multiplayer Phase 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Two browser tabs play one online match through the game server. Each tab chooses **Online** in the start
menu, the server pairs the first two waiting players (a temporary **Quick match**, replaced by the lobby in Phase 4),
sends both the seed and their slot, and closes a turn every 200 ms carrying every command it received. Both tabs run
the full simulation in lockstep (Phase 2) and report checksums, which the server compares.

**Architecture:** Server: `Players/` (who is playing), `Shared/` (`Refusal`, `Result<T>`), `Matches/` (`Match` state
machine behind its own lock, `MatchRegistry`, `MatchService`, `ChecksumJudge`, `TurnClock`), `QuickMatch/` (the
temporary pairing queue, calling `IMatchService.Create` as the lobby will), and `Realtime/` (`ConnectionRegistry`,
`HubMatchNotifier`, `Refusals`, the hub methods). Game: `HubSession` gains `send` and `on` (subscriptions released with
the scope) and `closed`; `protocol.ts` gets every message's schema; `MatchLink` (Effect, `src/multiplayer/`) speaks the
match messages; `OnlineMatch` (`src/game/`) runs the flow from "Waiting for an opponent…" to the end of the match.

**Tech Stack:** .NET 10, ASP.NET Core SignalR, xunit v3; TypeScript, Effect, Vitest. No new dependency: the test clock
is a hand-written `TimeProvider` (`FakeTimeProvider` would be a new package).

**Spec:** `docs/superpowers/specs/2026-12-05-online-multiplayer-design.md`: *The protocol*, *Game-engine design*,
*Server design*, *Roadmap → Phase 3*. Protocol source of truth from now on: `docs/multiplayer-protocol.md`.

## Global Constraints

- Server: `backend-server/AGENTS.md` (one public type per file, XML docs on public members, features through public
  interfaces, options in `appsettings.json`). Game: `game-engine/AGENTS.md` (kebab-case, one class per file, Effect
  at the edges only, no promises, `Effect.run*` only in `src/main.ts` and `src/game/`).
- `Matches/` and `QuickMatch/` never reference SignalR or connection ids: they speak `PlayerId`.
- `Match` returns what has to be sent; `MatchService` sends after the lock is released.
- Raiders and Computer work exactly as before, with or without a server.

## Decisions left to the builder (made here)

| Topic | Decision |
| --- | --- |
| Test clock | A hand-written `TestClock : TimeProvider` in the test project (no new package) |
| Turn clock in hub tests | `ServerFactory` swaps `TimeProvider` for the `TestClock` and removes the `TurnClock` hosted service; tests call `IMatchService.CloseDueTurns()` |
| Fixtures | `docs/multiplayer-protocol/fixtures/<message>.json`, one per server → client message. `Contracts.Tests` asserts each sample record serialises to its file (`UPDATE_FIXTURES=1` rewrites them); the game's `protocol.test.ts` decodes the same files |
| Seed type | `uint` on the wire (the game's seeds are unsigned 32-bit) |
| `PlayerLeftReason` | Enum written as `"left"` / `"disconnected"` (`JsonStringEnumMemberName`) |
| Commands in a turn | Decoded by the game with `PlayerCommandSchema`; a malformed one is a protocol error that ends the match (the same for both players) |
| `buildId` | Not in Phase 3 (Phase 4 adds it to `ClientHello`) |
| "Waiting for server…" | Shown when the gate has held the simulation for more than 500 ms |
| End of a match | `Desynced`, `PlayerLeft`, `MatchAborted`, a lost connection or a malformed message stop the simulation and show a panel with the reason and "Back to menu" (a page reload into the menu); the full set of end panels is Phase 5 |
| Online choice | Disabled until the server check answers online |

## Task 1: Protocol document and contracts

- [x] `docs/multiplayer-protocol.md`: numbers, turns and ticks, every message (Phase 3 subset marked), refusal codes,
  fixture rule. Mark the spec's protocol section as moved there.
- [x] Contracts: `Realtime/ClientHello`, `HelloResult`, `ProtocolVersion`; `Matches/MatchStart`, `MatchPlayer`,
  `MatchReadyRequest`, `SubmitCommandRequest`, `Turn`, `TurnCommand`, `ChecksumReport`, `DesyncNotice`,
  `SlotChecksum`, `PlayerLeftNotice`, `PlayerLeftReason`, `MatchAbortedNotice`, `LeaveMatchRequest`.
- [x] `Contracts.Tests`: round trips and the fixture files. Commit `server: contracts of the match protocol`.

## Task 2: Matches feature (plain classes, test-first)

- [x] `Players/PlayerId`, `Players/Player`, `Shared/Refusal`, `Shared/Result<T>`, `Shared/RefusalCodes`.
- [x] `Matches/MatchOptions` (validated, `ValidateOnStart`), `MatchPhase`, `ChecksumJudge`, `Match`.
- [x] `MatchTests` with `TestClock`: ready → running with turn 0 at once; numbering; a late beat closes two turns, the
  commands in the first; size and count limits; not running refused; checksum equal / different / off-period; leave
  ends it; ready timeout. Commit `server: a match closes turns by elapsed time and judges checksums`.

## Task 3: Service, clock, registry, realtime edge, quick match

- [x] `MatchRegistry`, `IMatchService`/`MatchService`, `IMatchNotifier`, `TurnClock`, `MatchesFeature` (with
  `GET /dev/matches` in Development).
- [x] `QuickMatch/` (`IQuickMatchService`, `QuickMatchQueue`, `QuickMatchFeature`): pairs the first two waiting
  players with a random seed; a disconnect leaves the queue.
- [x] `Realtime/ConnectionRegistry`, `HubMatchNotifier`, `Refusals`, `GameHub` methods (`Hello`, `JoinQuickMatch`,
  `MatchReady`, `SubmitCommand`, `ReportChecksum`, `LeaveMatch`, `OnDisconnectedAsync`), `IGameClient`;
  `appsettings.json` `Matches` section; `Program.cs`.
- [x] Commit `server: matches, the turn clock and a temporary quick match over the game hub`.

## Task 4: Server hub tests

- [x] `TestPlayer` (a real `HubConnection` with channels of what it received), `ServerFactory` with the test clock.
- [x] `MatchHubTests`: identical turns at both players, a command stamped with its sender's slot in the same turn at
  both, empty turns keep coming, desync to both, disconnect → `PlayerLeft`, ready timeout → `MatchAborted`.
- [x] `ProtocolTests`: calls before `Hello` refused with `HelloFirst`, a version mismatch refused, refusal codes reach
  the client. `TickMilliseconds` equals the game's `1000 / TICKS_PER_SECOND` (read from `game-time.ts`).
- [x] `dotnet build`, `dotnet test`. Commit `server: hub tests for matches`.

## Task 5: Game: the session, schemas and the match link

- [x] `HubSession.send` (fire and forget, `HubCallFailed`), `HubSession.on(method, schema, onMessage, onMalformed)`
  (released with the scope), `HubSession.closed` (waits for the connection to close). `FakeHub` grows `send`, `on`,
  `off`, `onclose` and `emit`.
- [x] `protocol.ts`: `HelloResult`, `MatchStart`, `TurnClosed`, `DesyncNotice`, `PlayerLeftNotice`,
  `MatchAbortedNotice` schemas and request types; `protocol.test.ts` decodes the fixture files.
- [x] `hub-errors.ts`: `MatchEnded` reasons. `match-link.ts`: `MatchLink` service (`hello`, `joinQuickMatch`,
  `waitForStart`, `ready`, `submit`, `reportChecksum`, `leave`, `follow(matchId, handlers)`).
- [x] Tests with the fake hub. Commit `multiplayer: the match link speaks the match messages`.

## Task 6: Game: Online in the menu, the match flow and its HUD

- [x] `game-type.ts`: `online` (players `[0, 1]`, no raids). `StartMenu.setChoiceEnabled`; Online disabled until the
  server is online, "Server not running" in its line otherwise.
- [x] `LockstepMatch.stop()`; `Game` gets an online context (`OnlineHud`: slot, ping, "Waiting for server…"; the clock
  line's hover text says pause and speed are fixed) and `window.__debug.match`.
- [x] `src/game/online-match.ts`: connect, `Hello`, `JoinQuickMatch`, overlay "Waiting for an opponent…" with
  Cancel, on `MatchStarting` load the world for `yourSlot`, start the game, `MatchReady`; turns into the match; pings
  every 2 s; an end stops the match and shows `MatchEndPanel`.
- [x] `game-engine/AGENTS.md` updated. Commit `game: Online plays a quick match through the server`.

## Task 7: Verify

- [x] Both gates on the committed HEAD: `dotnet build` + `dotnet test` in `backend-server/`, `npm test` +
  `npm run build` in `game-engine/`.
- [x] Rung 1 by hand under the AppHost: two windows, Online in both, buildings appear in the other within half a
  second, checksums agree (server log), closing one tab shows "Opponent left" in the other.
- [x] Spec: Phase 3 marked built with what was built. Commit `docs: phase 3 of online multiplayer as built`.

**Done when:** the two-tab test works, the server tests for turns and checksums pass, and both gates are green.
