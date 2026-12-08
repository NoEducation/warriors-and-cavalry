# Multiplayer protocol

The wire protocol between the game (`game-engine/`) and the game server (`backend-server/`). **This document is the
source of truth for both sides**: the server's records in `WarriorsAndCavalry.Contracts` and the game's schemas in
`game-engine/src/multiplayer/protocol.ts` implement it, and a change starts here. The design behind it is
`docs/superpowers/specs/2026-12-05-online-multiplayer-design.md`.

- Transport: one SignalR hub, `GameHub`, at the **relative** path `/hubs/game` on the page's own origin; SignalR's
  JSON hub protocol; property names in camelCase.
- `protocolVersion` is **3** (every hub method answers a `HubResult`, see *Refusals*; 2 was Phase 4: the lobby and `buildId`). Any incompatible change bumps it; the server refuses a client with another version.
- Status column: **3** = built in Phase 3, **4** = Phase 4 (lobby), and so on; **6** = hub results (protocol 3); **P6** = Phase 6, internet play.

## Lockstep numbers

| Name | Value | Meaning |
| --- | --- | --- |
| `tickMilliseconds` | 100 | One simulation tick; must equal the game's `1000 / TICKS_PER_SECOND` (a server test reads both) |
| `ticksPerTurn` (T) | 1 | Simulation ticks per turn: a turn is 100 ms |
| `inputDelayTurns` (D) | 2 | Turns between a turn closing and its commands taking effect |
| `checksumEveryTurns` | 20 | Clients report a checksum every 20 turns (2 s) |

The server sends T, D and `checksumEveryTurns` in `MatchStarting`; they are server settings (`Matches` section of
`appsettings.json`). Short turns keep input lag low: a command waits at most one turn for its turn to close, and a
client runs close to the gate rather than up to `(D + 1) × T` behind it, so `D` only sets the buffer it starts with
(`docs/superpowers/specs/2026-12-06-input-lag-design.md`).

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
- A checksum tick still missing a player's report when another player reports a tick `ChecksumWindowTurns × T` ticks
  later (600 turns: 60 s of game time) ends the match: `MatchAborted { reason: "ChecksumStalled" }` to every player. A
  client cannot avoid desync detection by not reporting. (Phase 5)

## Client → server (hub methods)

The server never trusts a slot or player id from a client: it takes them from the connection. Every method but
`Ping` and `Hello` is refused with `HelloFirst` before `Hello`. Every reply below arrives inside a `HubResult` (see
*Refusals*): "→ `X`" is its `value`, "→ nothing" means it has none.

| Method | Request → reply | When | Status |
| --- | --- | --- | --- |
| `Ping` | `PingRequest { echo }` → `PongResponse { echo, serverTimeUtc }` | Connection check, ping | 1 |
| `Hello` | `ClientHello { protocolVersion, buildId, displayName }` → `HelloResult { playerId }` | First call after connecting. A later `Hello` renames the player (same `playerId`); `buildId` is the client's build (see *Builds*) | 3, `buildId` 4 |
| `ListLobbies` | → `LobbySummary[]` | The open lobbies (not started), oldest first; also puts the connection in the lobby browser group, which hears `LobbiesChanged` | 4 |
| `CreateLobby` | `CreateLobbyRequest { name, seed }` → `LobbyView` | Opens a lobby; the caller is its host, slot 0. A blank `name` becomes "<host>'s game"; at most 40 characters are kept. `seed` is an unsigned 32-bit number. Leaves the browser group | 4 |
| `JoinLobby` | `JoinLobbyRequest { lobbyId }` → `LobbyView` | Joins; the caller takes the lowest free slot. Leaves the browser group | 4 |
| `LeaveLobby` | → nothing | Leaves the caller's lobby; the host leaving closes it. Nothing when not in one | 4 |
| `StartMatch` | → nothing | Host only, with the lobby full: the lobby closes and `MatchStarting` goes to every member | 4 |
| `MatchReady` | `MatchReadyRequest { matchId }` | The world is made; ready for turn 0 | 3 |
| `SubmitCommand` | `SubmitCommandRequest { matchId, command }` | A home-player command; `command` is opaque JSON, at most 4096 bytes, at most 50 per player per turn | 3 |
| `ReportChecksum` | `ChecksumReport { matchId, tick, checksum }` | After each checksum tick; `checksum` is an unsigned 32-bit number | 3 |
| `LeaveMatch` | `LeaveMatchRequest { matchId }` | The player quits | 3 |

## Server → client

| Method | Payload | When | Status |
| --- | --- | --- | --- |
| `MatchStarting` | `MatchStart { matchId, seed, players: { slot, displayName }[], yourSlot, ticksPerTurn, inputDelayTurns, checksumEveryTurns }` | A match was made; each player gets their own `yourSlot`. `seed` is an unsigned 32-bit number | 3 |
| `TurnClosed` | `Turn { matchId, number, commands: { slot, command }[] }` | Every turn, to every player of the match | 3 |
| `Desynced` | `DesyncNotice { matchId, tick, checksums: { slot, checksum }[] }` | Two players reported different checksums for one tick; the match is over | 3 |
| `PlayerLeft` | `PlayerLeftNotice { matchId, slot, reason: "left" \| "disconnected" }` | A player left or lost their connection; the match is over | 3 |
| `MatchAborted` | `MatchAbortedNotice { matchId, reason }` | The match is over without a winner: `ReadyTimeout` (a player never became ready, 60 s; Phase 3), `ChecksumStalled` (a player stopped reporting checksums; Phase 5); a client shows any other reason as a server error | 3, `ChecksumStalled` 5 |
| `LobbiesChanged` | `LobbySummary[]` | To the lobby browser group whenever a lobby opens, fills, empties, starts or closes | 4 |
| `LobbyUpdated` | `LobbyView` | To every member of a lobby when someone joins or leaves | 4 |
| `LobbyClosed` | `LobbyClosedNotice { lobbyId, reason: "hostLeft" }` | To the other members when the host left | 4 |

Every message is decoded with its schema before the game sees it; one that does not decode is a protocol error that
ends the match for that client. A turn's commands are the exception (Phase 5): the server relays them as opaque JSON,
so each is checked on its own, and **a malformed command inside a turn is skipped by every client**, which keeps the
clients in step and stops one bad command from ending the match.

## Lobby records

- `LobbySummary { lobbyId, name, hostName, hostBuildId, players, capacity }`: one line of the lobby list.
- `LobbyView { lobbyId, name, seed, hostPlayerId, hostBuildId, capacity, members: { playerId, displayName, slot }[] }`:
  one lobby as its members see it, members by slot.
- A lobby holds `capacity` players (2). Starting turns its members into the match's players, slot for slot, on the
  lobby's seed.

## Builds

`buildId` names the client's build: the game's git commit when it was built or its dev server started (with
`-dirty` when the work tree had changes), or `dev` without git. The server keeps the host's build id with the lobby,
and refuses a join from another build with `BuildMismatch`, since two builds may simulate differently. The lobby list
shows each lobby's `hostBuildId`, so a client can mark lobbies it cannot join.

## Refusals

Every hub method answers a `HubResult`:

| Shape | Meaning |
| --- | --- |
| `{ "ok": true, "value": … }` | Done; `value` is the method's reply |
| `{ "ok": true }` | Done, for a method with no reply (`"value": null` means the same) |
| `{ "ok": false, "error": "LobbyFull" }` | Refused; `error` is one code from the table below |

Two exceptions:

- `ProtocolMismatch` is not a `HubResult`, since a client on another version may not read one: the call is rejected
  (a `HubException`) whose message carries the server's version, `ProtocolMismatch:3`. The connection stays open.
- `ServerError` means the server failed while handling the call (a bug, the database down). It carries no detail, and
  the server closes the connection straight after sending it; the client treats it as a lost connection.

| Code | Meaning | Status |
| --- | --- | --- |
| `HelloFirst` | A call before `Hello` | 3 |
| `ProtocolMismatch` | `Hello` with another protocol version | 3 |
| `NotInMatch` | No such match, or the caller is not in it | 3 |
| `MatchNotRunning` | A command or checksum outside the running phase | 3 |
| `CommandTooLarge` | A command over 4096 bytes | 3 |
| `TooManyCommands` | More than 50 commands from one player in one turn | 3 |
| `BadChecksumTick` | A checksum for a tick that is not a checksum tick | 3 |
| `AlreadyInMatch` | Creating or joining a lobby while playing a match | 3 |
| `AlreadyInLobby` | Creating or joining a lobby while in one | 4 |
| `LobbyFull` | Joining a lobby whose every slot is taken | 4 |
| `LobbyGone` | Joining a lobby that closed or started, or starting without a lobby | 4 |
| `NotHost` | `StartMatch` by a member who is not the host | 4 |
| `NotEnoughPlayers` | `StartMatch` before the lobby is full | 4 |
| `BuildMismatch` | Joining a lobby whose host runs another build | 4 |
| `ServerError` | The server failed handling the call; it then closes the connection | 6 |
| `ServerDraining` | `CreateLobby`, `JoinLobby` or `StartMatch` while the server drains before an update | P6 |
| `ServerFull` | `Hello` past the server's total connections, or `CreateLobby` past its open lobbies | P6 |
| `TooManyConnections` | `Hello` from an address that already has the most connections allowed | P6 |

The three P6 codes need no protocol version bump: an older client shows its generic sentence for a code it does not
know.

## Fixtures

`docs/multiplayer-protocol/fixtures/` holds one JSON file per server → client message, and three `hub-result-*.json`
replies (with a value, empty, refused), written by the server's records. `WarriorsAndCavalry.Contracts.Tests` checks that its sample records serialise to exactly those bytes
(run it with `UPDATE_FIXTURES=1` to rewrite them after a deliberate change), and the game's `tests/protocol.test.ts`
decodes the same files, so both sides are tested against the same bytes.
