# Multiplayer protocol

The wire protocol between the game (`game-engine/`) and the game server (`backend-server/`). **This document is the
source of truth for both sides**: the server's records in `WarriorsAndCavalry.Contracts` and the game's schemas in
`game-engine/src/multiplayer/protocol.ts` implement it, and a change starts here. The design behind it is
`docs/superpowers/specs/2026-12-05-online-multiplayer-design.md`.

- Transport: one SignalR hub, `GameHub`, at the **relative** path `/hubs/game` on the page's own origin; SignalR's
  JSON hub protocol; property names in camelCase.
- `protocolVersion` is **1**. Any incompatible change bumps it; the server refuses a client with another version.
- Status column: **3** = built in Phase 3, **4** = Phase 4 (lobby), and so on.

## Lockstep numbers

| Name | Value | Meaning |
| --- | --- | --- |
| `tickMilliseconds` | 100 | One simulation tick; must equal the game's `1000 / TICKS_PER_SECOND` (a server test reads both) |
| `ticksPerTurn` (T) | 2 | Simulation ticks per turn: a turn is 200 ms |
| `inputDelayTurns` (D) | 2 | Turns between a turn closing and its commands taking effect |
| `checksumEveryTurns` | 10 | Clients report a checksum every 10 turns (2 s) |

The server sends T, D and `checksumEveryTurns` in `MatchStarting`; they are server settings (`Matches` section of
`appsettings.json`).

## Turns and ticks

- The turn clock starts when every player of a match has sent `MatchReady`. Turn `k` closes at
  `start + k × T × tickMilliseconds` (turn 0 at once) and carries every command the server received for the match
  since turn `k − 1` closed, **in arrival order**, each stamped with the sender's slot. Every turn is sent, even an
  empty one.
- Turn `k`'s commands are applied, in list order, just before tick `(k + D) × T` runs (when
  `world.tickCount === (k + D) × T`), each as its slot: `world.apply(command, slot)`.
- A client that has received every turn up to `K` may run ticks while `world.tickCount < (K + D + 1) × T` (the gate).
  Turns arrive in order on one connection; a gap is a protocol error.
- After every tick that leaves `world.tickCount` a multiple of `checksumEveryTurns × T`, a client reports
  `worldChecksum(world)` for that tick.

## Client → server (hub methods)

The server never trusts a slot or player id from a client: it takes them from the connection. Every method but
`Ping` and `Hello` is refused with `HelloFirst` before `Hello`.

| Method | Request → reply | When | Status |
| --- | --- | --- | --- |
| `Ping` | `PingRequest { echo }` → `PongResponse { echo, serverTimeUtc }` | Connection check, ping | 1 |
| `Hello` | `ClientHello { protocolVersion, displayName }` → `HelloResult { playerId }` | First call after connecting | 3 |
| `JoinQuickMatch` | → nothing | Wait for an opponent; the first two waiting players are paired. **Temporary**: removed with the lobby | 3 |
| `LeaveQuickMatch` | → nothing | Stop waiting | 3 |
| `MatchReady` | `MatchReadyRequest { matchId }` | The world is made; ready for turn 0 | 3 |
| `SubmitCommand` | `SubmitCommandRequest { matchId, command }` | A home-player command; `command` is opaque JSON, at most 4096 bytes, at most 50 per player per turn | 3 |
| `ReportChecksum` | `ChecksumReport { matchId, tick, checksum }` | After each checksum tick; `checksum` is an unsigned 32-bit number | 3 |
| `LeaveMatch` | `LeaveMatchRequest { matchId }` | The player quits | 3 |
| `ListLobbies`, `CreateLobby`, `JoinLobby`, `LeaveLobby`, `StartMatch` | see the design spec | The lobby | 4 |

## Server → client

| Method | Payload | When | Status |
| --- | --- | --- | --- |
| `MatchStarting` | `MatchStart { matchId, seed, players: { slot, displayName }[], yourSlot, ticksPerTurn, inputDelayTurns, checksumEveryTurns }` | A match was made; each player gets their own `yourSlot`. `seed` is an unsigned 32-bit number | 3 |
| `TurnClosed` | `Turn { matchId, number, commands: { slot, command }[] }` | Every turn, to every player of the match | 3 |
| `Desynced` | `DesyncNotice { matchId, tick, checksums: { slot, checksum }[] }` | Two players reported different checksums for one tick; the match is over | 3 |
| `PlayerLeft` | `PlayerLeftNotice { matchId, slot, reason: "left" \| "disconnected" }` | A player left or lost their connection; the match is over | 3 |
| `MatchAborted` | `MatchAbortedNotice { matchId, reason }` | A player never became ready (60 s), or a server error | 3 |
| `LobbiesChanged`, `LobbyUpdated`, `LobbyClosed` | see the design spec | The lobby | 4 |

Every message is decoded with its schema before the game sees it; one that does not decode (a turn's command
included) is a protocol error that ends the match for that client.

## Refusals

An expected "no" reaches the client as a `HubException` whose message is the code (a `ProtocolMismatch` also carries
the server's version: `ProtocolMismatch:1`).

| Code | Meaning | Status |
| --- | --- | --- |
| `HelloFirst` | A call before `Hello` | 3 |
| `ProtocolMismatch` | `Hello` with another protocol version | 3 |
| `NotInMatch` | No such match, or the caller is not in it | 3 |
| `MatchNotRunning` | A command or checksum outside the running phase | 3 |
| `CommandTooLarge` | A command over 4096 bytes | 3 |
| `TooManyCommands` | More than 50 commands from one player in one turn | 3 |
| `BadChecksumTick` | A checksum for a tick that is not a checksum tick | 3 |
| `AlreadyInMatch` | `JoinQuickMatch` while waiting or playing | 3 |
| `LobbyFull`, `LobbyGone`, `NotHost`, `NotEnoughPlayers`, `BuildMismatch` | The lobby | 4 |

## Fixtures

`docs/multiplayer-protocol/fixtures/` holds one JSON file per server → client message, written by the server's
records. `WarriorsAndCavalry.Contracts.Tests` checks that its sample records serialise to exactly those bytes
(run it with `UPDATE_FIXTURES=1` to rewrite them after a deliberate change), and the game's `tests/protocol.test.ts`
decodes the same files, so both sides are tested against the same bytes.
