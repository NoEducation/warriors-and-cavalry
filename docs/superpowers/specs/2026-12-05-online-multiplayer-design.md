# Online multiplayer — design and roadmap

Status: design; phases 1 to 5 built. Covers both projects (`game-engine/` and `backend-server/`), as the root `AGENTS.md` asks of
a change that spans both. Each roadmap phase below gets its own plan in `docs/superpowers/plans/` when it is started;
a phase that grows past what is written here gets its own spec first.

## Intent

**The end goal: two players on two different machines, anywhere on the internet, connect to one game server and play
one match against each other.** The way in is a lobby: one player creates it, the other joins it, the creator starts
the match. Later the same machinery carries more players, accounts and match history.

Nothing in the design depends on the players sharing a machine or a network: each player is one browser with one
WebSocket to the server, and the server is the only thing they have in common.

Two tabs on one machine are only **the local way to test it** without a second person or a second computer (each tab
is its own connection, so the server sees two players). The test ladder in *Testing* climbs from there to two machines
on a home network, simulated internet lag, and finally a hosted server.

## Where we start

What the earlier stages already built, and this design builds on:

| Already there | Where | Why it matters |
| --- | --- | --- |
| A deterministic simulation: whole ticks (10/s), seeded randomness, no `Math.random`/`Date` in `src/sim/` (enforced) | `game-engine/src/sim/` | Two clients fed the same commands stay identical, so the server only has to relay commands (lockstep) |
| A world is its seed: `{ seed, width, height }` rebuilds it exactly | `world-loader.ts`, `map-generator.ts` | A match starts by sending a seed, never a map |
| Every command of every player enters through `CommandInbox.submit(world, slot, command)` and is logged | `src/multiplayer/command-inbox.ts` | The one place the network plugs in |
| Commands are plain data described by Effect schemas; `World.apply` rejects a malformed one with `UnknownCommand` | `src/sim/command-schema.ts` | Commands can cross the wire as JSON; a bad one fails the same way on every client |
| Player slots, home areas, `MatchSetup.homeSlot`, one Keep per slot, win/loss | `src/sim/match-setup.ts`, `world.ts` | Each tab plays its own slot of the same world |
| `worldChecksum(world)`: FNV-1a over the whole world state | `src/sim/world-checksum.ts` | Detects when two clients drift apart (a desync) |
| A SignalR hub `GameHub` at `/hubs/game` (only `Ping` today), an empty `IGameClient`, contracts in `WarriorsAndCavalry.Contracts` (camelCase JSON) | `backend-server/src/…/Realtime/` | The transport exists end to end; only the protocol is missing |
| Vite proxies `/hubs` (WebSockets included) to the server when run by the Aspire AppHost; publish mode serves the game and `/hubs` from one origin | `game-engine/vite.config.ts`, `AppHost.cs` | The browser never needs the server's address or CORS |

What does **not** fit networking yet, and this design changes:

1. `CommandInbox.submit` applies a command **immediately**. In lockstep a command must be applied at an agreed future
   tick, on every client.
2. Command results are synchronous: the build and selection controllers read `{ ok, reason }` the moment they send.
3. `WorldAssembler.assemble` fixes `homeSlot: 0`. The second tab must play slot 1 of the same world.
4. Pause and speed (`SimulationRunner`) are per tab. In a shared match they cannot be.
5. `IdleRival` places the other slots' opening buildings locally. In a network match both clients would do it for each
   other: a desync on tick 0.
6. `Game.advance` runs as many ticks as real time asks for. In lockstep it may only run ticks whose commands are known.

## Goals

- A SignalR client in the game, as an Effect service, built on **`@microsoft/signalr`** (approved by the owner on
  2026-12-05).
- Deterministic lockstep: the server orders commands into turns and paces the match; both clients run the full
  simulation and apply the same commands on the same ticks.
- A two-player lobby: create (with a name and the map seed), list, join, leave, start.
- Desync detection with checksums, and a clear message when it happens.
- A clean end when a player leaves or disconnects.
- Play between different machines: on a home network during development, and over the internet against a hosted
  server at the end of the roadmap.
- Both players are known to run the same game build; a mismatch is refused at the lobby, never discovered as a desync.
- The same results on every supported browser and CPU (the simulation is checked across browsers, not assumed).
- Testing with two tabs on one machine, then two machines, then simulated lag; automated tests on both sides; debug
  views of the match state.
- Raiders and Computer games keep working unchanged, with or without a server.

## Non-goals (for this roadmap)

- Accounts, sign-in, authentication. Players are guests identified by their connection.
- More than two players per match (the protocol is written for N, the lobby caps at 2).
- Rejoining a match after a lost connection (planned as a later phase; v1 ends the match).
- Saving matches, lobbies or results in Postgres. The lobby and matches live in server memory.
- Spectators, chat, replays as a feature, ranked play, matchmaking.
- Running the simulation on the server (server-authoritative play), anti-cheat beyond what lockstep gives for free.
- Several server instances (a SignalR backplane). One server holds every lobby and match.
- The details of hosting (provider, domain, TLS certificates, CI deployment): the roadmap's last phase gets its own
  spec for them. This design only keeps every choice compatible with a hosted server (see *Playing across machines*).

## Anti-goals

- **Network code inside the simulation.** `src/sim/` keeps knowing only slots, ticks and commands.
- **The server reimplementing the game rules.** It treats commands as opaque JSON; the clients' schemas check them.
- **A match that silently drifts apart.** A desync must be noticed and shown, never played through.
- **Breaking offline play.** `npm run dev` without the server still plays Raiders and Computer exactly as today.
- **A turn delay you can feel as lag in normal play.** Targets from click to effect: under half a second on a home
  network, under about 0.8 s over the internet to a server in the same region.
- **Anything that only works on localhost** (a hard-coded address, a browser API that needs a secure context while we
  test over plain `http` on a home network, a setting that assumes one machine).

## Approaches considered

### How the lockstep is paced

| | Server-clocked turns (**chosen**) | Peer-acknowledged turns | Server-authoritative simulation |
| --- | --- | --- | --- |
| How | The server closes a turn every 200 ms and broadcasts the commands it got; clients run only ticks whose turns arrived | Every client sends its commands for each turn (even none); a client advances when all players' turn data has arrived; the server only relays | The server runs the simulation and streams state |
| Ordering | The server's arrival order, one list for everyone | Merged by slot on each client | Server |
| Pace | The server's clock; a slow client catches up, the others don't wait for it | The slowest client sets the pace for everyone | Server |
| Hidden tab | Falls behind, then catches up from the turns it already received | Stalls the other player while it is throttled | n/a |
| Cost | A timer per match on the server; one message per turn per client | No server timer; N×N traffic, more client logic | The server needs the simulation in C# (or Node): a second implementation of every rule |

The server-clocked turn fits the project's decision that the server orders commands and does not simulate. It is
simplest to test with two tabs, because one tab being hidden does not stop the other. Server-authoritative play is
ruled out by the backend's `AGENTS.md` and by the cost of a second rules engine.

### The SignalR client

`@microsoft/signalr` (chosen by the owner) rather than a hand-written client over `WebSocket`: it brings the handshake,
keep-alive, transport fallback and automatic reconnect, and is maintained with the server. It is wrapped in one Effect
service so the rest of the game never sees it.

### Hubs

One hub, `GameHub` at `/hubs/game`, for lobby and match (**chosen**), rather than a `LobbyHub` and a `MatchHub`: one
WebSocket per tab, one connection identity, and the move from lobby to match needs no second connection. The hub is
thin: each method calls the `Lobby` or `Matches` feature (see *Server design*).

## The protocol

Written down here for both sides; phase 3 moved it into **`docs/multiplayer-protocol.md`, which both projects now treat
as the source of truth**: where this section and that document differ, the document wins (root `AGENTS.md`: "what they share … is written down in `docs/`"). Every message is a named
record in `WarriorsAndCavalry.Contracts` and a matching TypeScript type (an Effect schema where it enters the game),
serialised with SignalR's JSON protocol (camelCase).

### Lockstep numbers

| Name | Value | Meaning |
| --- | --- | --- |
| `ticksPerTurn` (T) | 2 | Simulation ticks per turn: a turn is 200 ms at 10 ticks/s |
| `inputDelayTurns` (D) | 2 | Turns between a turn closing and its commands taking effect |
| `checksumEveryTurns` | 10 | Clients report a checksum every 10 turns (2 s) |
| `protocolVersion` | 1 | Bumped on any incompatible change; a client with another version is refused |

The server sends T, D and `checksumEveryTurns` in `MatchStarting`, so they can be tuned server-side without a client
change.

### Turns and ticks

- The server starts a match's turn clock when every player has reported ready. Turn `k` closes at
  `start + k × T × 100 ms` (computed from the start, so the timer never drifts) and carries every command the server
  received for the match since turn `k − 1` closed, **in arrival order**, each stamped with the sender's slot.
- Turn `k`'s commands are applied, in list order, **just before tick `(k + D) × T` runs**, i.e. when
  `world.tickCount === (k + D) × T`. Applied through the inbox as today: `world.apply(command, slot)`.
- A client that has received every turn up to `K` may run ticks while `world.tickCount < (K + D + 1) × T` (the
  **gate**). Turns arrive in order (SignalR keeps order on one connection); a gap is a protocol error.
- With D = 2 a client running at real time sits 400–600 ms behind the gate, which absorbs network
  jitter. A click takes effect 400–600 ms later, plus the trip to the server.
- Every turn is sent, even with no commands: an empty turn is what lets the clients advance.

### Messages

Client → server (hub methods; the server never trusts a slot or player id sent by a client, it takes them from the
connection):

| Method | Request → reply | When |
| --- | --- | --- |
| `Ping` | `PingRequest` → `PongResponse` | Exists. Connection check |
| `Hello` | `ClientHello { protocolVersion, buildId, displayName }` → `HelloResult { playerId }` or a `HubException` on a protocol mismatch | First call after connecting |
| `ListLobbies` | → `LobbySummary[]` (`lobbyId, name, hostName, hostBuildId, players, capacity`) | Opening the lobby browser; also joins the browser group for `LobbiesChanged` |
| `CreateLobby` | `CreateLobbyRequest { name, seed }` → `LobbyView` | Create; the creator is the host, slot 0 |
| `JoinLobby` | `JoinLobbyRequest { lobbyId }` → `LobbyView` or `HubException` (full, gone, already started) | Join; the joiner gets the next free slot |
| `LeaveLobby` | → nothing | Leave; a host leaving closes the lobby |
| `StartMatch` | → nothing, or `HubException` (not host, not full) | Host only, with 2 players |
| `MatchReady` | `MatchReadyRequest { matchId }` | The client has made the world from the seed and is ready for turn 0 |
| `SubmitCommand` | `SubmitCommandRequest { matchId, command }` | A player command; `command` is opaque JSON (max 4 KB) |
| `ReportChecksum` | `ChecksumReport { matchId, tick, checksum }` | After every `checksumEveryTurns × T` ticks |
| `LeaveMatch` | `LeaveMatchRequest { matchId }` | The player quits (back to menu) |

Server → client (`IGameClient`):

| Method | Payload | When |
| --- | --- | --- |
| `LobbiesChanged` | `LobbySummary[]` | To the lobby browser group, when a lobby opens, fills, starts or closes |
| `LobbyUpdated` | `LobbyView { lobbyId, name, seed, hostPlayerId, hostBuildId, members: { playerId, displayName, slot }[] }` | To the lobby's members, on any change |
| `LobbyClosed` | `LobbyClosedNotice { lobbyId, reason }` | The host left |
| `MatchStarting` | `MatchStart { matchId, seed, players: { slot, displayName }[], yourSlot, ticksPerTurn, inputDelayTurns, checksumEveryTurns }` | The host started; clients make the world |
| `TurnClosed` | `Turn { matchId, number, commands: { slot, command }[] }` | Every turn, to every player of the match |
| `Desynced` | `DesyncNotice { matchId, tick, checksums: { slot, checksum }[] }` | Two players reported different checksums for one tick; the match is over |
| `PlayerLeft` | `PlayerLeftNotice { matchId, slot, reason: 'left' \| 'disconnected' }` | A player left or lost their connection; v1 ends the match |
| `MatchAborted` | `MatchAbortedNotice { matchId, reason }` | A player never became ready (60 s), or a server error |

### Lifecycle

```mermaid
sequenceDiagram
  participant A as Tab A (host)
  participant S as Server
  participant B as Tab B
  A->>S: Hello, CreateLobby(name, seed)
  B->>S: Hello, ListLobbies, JoinLobby(id)
  S-->>A: LobbyUpdated (2 members)
  A->>S: StartMatch
  S-->>A: MatchStarting(seed, yourSlot 0, T, D)
  S-->>B: MatchStarting(seed, yourSlot 1, T, D)
  Note over A,B: each makes the world from the seed (seconds)
  A->>S: MatchReady
  B->>S: MatchReady
  loop every 200 ms
    S-->>A: TurnClosed(k, commands)
    S-->>B: TurnClosed(k, commands)
  end
  A->>S: SubmitCommand(placeBuilding …)
  Note over S: goes into the next turn to close
  A->>S: ReportChecksum(tick, c)
  B->>S: ReportChecksum(tick, c)
  Note over S: equal: keep going; different: Desynced
```

## Game-engine design

### Layers

The table in `game-engine/AGENTS.md` keeps its shape. `src/multiplayer/` grows from the inbox into the network side:

| File (kebab-case, one class each) | Holds | Effect? |
| --- | --- | --- |
| `hub-connection.ts` | Service `HubConnection`: the one place that imports `@microsoft/signalr`; connect (with `Effect.acquireRelease`, so a scope closes the socket), `invoke` as an `Effect`, `on` as a subscription released with the scope, connection state | Yes |
| `protocol.ts` | Effect schemas of every server → client message and the TypeScript types of the requests; `PROTOCOL_VERSION` | Schemas only |
| `lobby-client.ts` | Service `LobbyClient`: `hello`, `listLobbies`, `createLobby`, `joinLobby`, `leaveLobby`, `startMatch`, lobby updates | Yes |
| `match-link.ts` | Service `MatchLink`: sends `MatchReady`, `SubmitCommand`, `ReportChecksum`, `LeaveMatch`; delivers `TurnClosed`, `Desynced`, `PlayerLeft` into the turn buffer and the game | Yes, at the edge |
| `turn-buffer.ts` | Plain class: received turns by number, the gate tick, the commands due at a tick. Read every tick | **No** (per tick) |
| `command-inbox.ts` | Two modes behind one interface (below) | No |
| `lockstep-errors.ts` | `ServerUnreachable`, `ProtocolMismatch`, `LobbyRefused`, `TurnGap` (`Data.TaggedError`) | — |

New rules, added to `game-engine/AGENTS.md` and enforced by tests where marked:

- Only `src/multiplayer/hub-connection.ts` imports `@microsoft/signalr` (enforced, in `tests/effect-rules.test.ts` or
  a new `tests/multiplayer-rules.test.ts`).
- Its promises are wrapped with `Effect.tryPromise(() => …)`; the existing no-`Promise`/no-`.then` rule stays.
- Every message from the server is decoded with its schema in `protocol.ts` before the game sees it; a message that
  does not decode is a protocol error that ends the match, never a crash.
- Services are provided in `src/main.ts`, as today.

### The inbox: local and lockstep

`CommandInbox` keeps the one entry point. It becomes an interface with two implementations, chosen when a world is
loaded:

- **Local** (Raiders, Computer): today's behaviour. `submit` applies now and returns the real result.
- **Lockstep** (online match): `submit` for the home slot hands the command to `MatchLink` and returns
  `{ ok: 'pending' }`. Commands of every slot, the home slot's included, are applied only from received turns, by
  `applyDue(world)`, which `Game` calls before each tick. The log keeps every applied command with its tick, as today.

The command result type gains the pending case (`CommandResult | PendingResult`). The controllers that read results
(`build-controller.ts`, `building-input.ts`, `selection-controller.ts`) treat pending as "sent". A home-slot command
that fails when its turn is applied is reported through a listener, and the HUD shows its failure text then, as it does
today for an immediate failure. The placement ghost already shows whether a spot is valid before the click, so the most
common feedback stays immediate.

### The frame loop under a gate

`Game.advance` gains one rule in a lockstep match: **never run a tick past the gate.** Per tick: `inbox.applyDue(world)`,
then `world.tick()`, then, every `checksumEveryTurns × T` ticks, report `worldChecksum(world)`.

Pace (exact formula left to the plan):

- Normally the runner turns real time into ticks as today, capped at the gate. With that 400–600 ms buffer the cap is rarely
  hit; when it is, the game waits (a short freeze is better than a desync).
- When the client is more than two turns behind the gate (after a stall, or a tab coming back from hidden), it runs
  extra ticks per frame until it is back, up to a catch-up limit in `GAME_CONFIG`.
- In a hidden tab the background clock keeps calling `advance`, which runs up to the gate.
- **Pause is unavailable and speed is fixed at 1×** in online matches; the keys do nothing and the HUD says so on hover.
  Shared pause is a later feature.

### Starting a match

- `WorldAssembler.assemble` takes the home slot as a parameter (from `MatchStart.yourSlot`) instead of fixing `0`.
  An online match uses players `[0, 1]`, no raids, the default opening.
- **Every slot starts with the same resources.** Today the home slot's `Economy` is passed in and other slots get
  `MatchSetup.startAmounts`; the plan must check both paths give equal amounts, so that slot 0's world and slot 1's
  world are the same world, with a test that two worlds built for the same seed with home slots 0 and 1 have equal
  checksums.
- **`IdleRival` and the computer player do not run** in an online match: every slot's commands come only from turns.
- The game type list gains **Online**. Choosing it opens the lobby screen instead of starting a map. If the server
  cannot be reached, Online is shown disabled with "Server not running", and Raiders and Computer work as before.

### UI

A lobby screen in `src/ui/` (plain HTML like `start-menu.ts`, colours from `colors.css`):

```
┌ Online ─────────────────────────────────────┐
│ Your name  [ Tab A           ]              │
│                                              │
│ Open lobbies                       [Refresh] │
│  Dominik's game    1/2   seed 4711   [Join]  │
│                                              │
│ [Create lobby]  name [ … ]  seed [ 4711 ]    │
│                                   [Back]     │
└──────────────────────────────────────────────┘

┌ Lobby: Dominik's game  (seed 4711) ─────────┐
│  Slot 1  Tab A  (host)                       │
│  Slot 2  Tab B                               │
│                       [Leave]  [Start match] │
└──────────────────────────────────────────────┘
```

- The joiner sees "Waiting for the host to start". Start is enabled for the host only, with two players.
- During the match the HUD shows a small connection badge: the slot, ping, and "Waiting for server…" when the gate
  holds the game for more than half a second.
- `Desynced`, `PlayerLeft` and `MatchAborted` stop the simulation and show a panel with the reason and "Back to menu".
  A win or loss by the game's own rules (Keep destroyed) shows today's Victory/Defeat panel; the client then calls
  `LeaveMatch`.

### Identity

v1 needs no stored identity: **a player is a connection.** The server gives each connection a `playerId` in `Hello`.
So two tabs are two players automatically, and a reload is a new player (which, in v1, also ends a running match for
the other side). The display name is remembered in `localStorage` for convenience only.

(Rejoin, in a later phase, needs an identity that survives a reload: a per-tab token in `sessionStorage`, guarding
against Chrome's "Duplicate tab", which copies `sessionStorage`.)

## Server design

### Features

Following the backend's feature rules (one folder, one `XxxFeature.cs` with `AddXxx`/`MapXxx`, internal types, talking
through small public interfaces):

| Folder | Holds |
| --- | --- |
| `Realtime/` | `GameHub` (thin: checks the caller, calls a feature), `IGameClient`, the connection registry (`connectionId ↔ playerId, displayName`), and the implementations of the features' outgoing interfaces using `IHubContext<GameHub, IGameClient>` |
| `Lobby/` | `ILobbyService` (create, list, join, leave, start), in-memory `LobbyRegistry`, rules (capacity 2, host only starts, a started lobby cannot be joined). Calls `IMatchService.Create` on start |
| `Matches/` | `IMatchService` (create, ready, submit, report checksum, leave, player disconnected), `Match` (state machine: `WaitingForReady → Running → Ended`), `TurnClock` (`BackgroundService` closing turns for every running match), `ChecksumJudge` |
| `Contracts/` project | `Lobby/*`, `Matches/*` records, `ProtocolVersion` |

`Lobby` and `Matches` define the outgoing interfaces they need (`ILobbyNotifier`, `IMatchNotifier`); `Realtime`
implements them. So the game rules of matchmaking never reference SignalR, and their tests need no hub.

### Behaviour

- **Concurrency.** Each match has its own lock (see *A match from the inside*). Commands, readiness, checksums and
  the turn clock touch a match only under it. The lobby registry uses the same pattern.
- **Turn clock.** One `PeriodicTimer` (built on the injected `TimeProvider`, as `GameHub` already uses) at the turn
  length. On each beat, for every running match, it closes every turn that is due by the elapsed time since the match
  started, so a late beat closes two turns rather than drifting.
- **Commands.** Opaque `JsonElement`, at most 4 KB, at most 50 per player per turn (excess refused with a
  `HubException`). Stamped with the slot of the sending connection. Ignored after the match ended.
- **Checksums.** Stored per tick until every player has reported that tick; equal → forgotten; different → `Desynced`
  to all and the match ends. Ticks more than 30 s old without every report are dropped.
- **Disconnect.** `OnDisconnectedAsync` removes the player from their lobby and, in a match, sends `PlayerLeft` and
  ends it. A match whose players are all gone is removed.
- **Ready timeout.** A match not running 60 s after `MatchStarting` is aborted.
- **Turn history.** The match keeps every closed turn in memory (a few KB a minute). Unused in v1; it is what rejoin
  and server-side replays will need.
- **Options.** `MatchOptions` (`TicksPerTurn`, `InputDelayTurns`, `ChecksumEveryTurns`, `TickMilliseconds`, limits)
  and `LobbyOptions` (`Capacity`) in `appsettings.json`, as the backend rules ask.
- **SignalR settings.** Keep-alive and client timeout defaults (15 s / 30 s) to start; revisit after the hidden-tab
  test below.

No database tables in this roadmap. A later phase adds `matches.*` for history.

### The Server project in detail

What `src/WarriorsAndCavalry.Server/` looks like at the end of phase 4. Files marked *(new)*; phase 3 adds `Players/`,
`Matches/` and the `Realtime/` changes, phase 4 adds `Lobby/`.

```
WarriorsAndCavalry.Server/
├── Program.cs                     calls AddXxx / MapXxx only
├── appsettings.json               + "Lobby" and "Matches" sections
├── Persistence/                   unchanged (GameDb, PersistenceFeature)
├── Players/              (new)    who is playing; shared by every feature
│   ├── PlayerId.cs                public readonly record struct over a Guid
│   └── Player.cs                  public record (Id, DisplayName)
├── Realtime/                      the SignalR edge: translates between the wire and the features
│   ├── RealtimeFeature.cs         AddRealtime: SignalR, ConnectionRegistry, the two notifiers; MapRealtime: the hub
│   ├── GameHub.cs                 every client → server method; OnDisconnectedAsync
│   ├── IGameClient.cs             every server → client method
│   ├── ConnectionRegistry.cs (new) connectionId ↔ Player (internal, thread-safe)
│   ├── HubLobbyNotifier.cs  (new)  ILobbyNotifier over IHubContext<GameHub, IGameClient>
│   ├── HubMatchNotifier.cs  (new)  IMatchNotifier over IHubContext<GameHub, IGameClient>
│   ├── HubGroups.cs         (new)  group names ("lobby-browser")
│   └── Refusals.cs          (new)  turns a feature's Refusal into a HubException
├── Lobby/                (new)    rooms before a match
│   ├── LobbyFeature.cs            AddLobby: options, registry, service
│   ├── ILobbyService.cs           public: what the hub calls
│   ├── ILobbyNotifier.cs          public: what the lobby tells players (Realtime implements it)
│   ├── LobbyService.cs            internal: applies a call to the registry, then notifies
│   ├── LobbyRegistry.cs           internal: every open lobby, one lock
│   ├── Lobby.cs                   internal: one lobby's members and its rules
│   └── LobbyOptions.cs            Capacity (2)
├── Matches/              (new)    running matches and the turn clock
│   ├── MatchesFeature.cs          AddMatches: options, registry, service, TurnClock; MapMatches: dev-only endpoint
│   ├── IMatchService.cs           public: what the hub and the lobby call
│   ├── IMatchNotifier.cs          public: what a match tells its players (Realtime implements it)
│   ├── MatchService.cs            internal: finds the match, calls it, sends what it returns
│   ├── MatchRegistry.cs           internal: matchId → Match, playerId → matchId
│   ├── Match.cs                   internal: one match's state machine, behind its own lock
│   ├── MatchPhase.cs              WaitingForReady, Running, Ended
│   ├── ChecksumJudge.cs           internal: compares reports per tick
│   ├── TurnClock.cs               internal BackgroundService: closes due turns of every running match
│   └── MatchOptions.cs            TickMilliseconds, TicksPerTurn, InputDelayTurns, ChecksumEveryTurns, limits
└── Shared/               (new)
    └── Refusal.cs                 public record (Code, Message): an expected "no" from a feature
```

#### Who depends on whom

```mermaid
flowchart LR
  Client[[Browser tab]] -- WebSocket --> Hub[Realtime: GameHub]
  Hub --> Reg[Realtime: ConnectionRegistry]
  Hub --> LS[Lobby: ILobbyService]
  Hub --> MS[Matches: IMatchService]
  LS -- StartMatch --> MS
  LS --> LN[ILobbyNotifier]
  MS --> MN[IMatchNotifier]
  Clock[Matches: TurnClock] --> MS
  LN -. implemented by .-> HLN[Realtime: HubLobbyNotifier]
  MN -. implemented by .-> HMN[Realtime: HubMatchNotifier]
  HLN --> Ctx[IHubContext]
  HMN --> Ctx
  Ctx -- WebSocket --> Client
```

- `Lobby/` and `Matches/` never reference SignalR, `HttpContext` or connection ids: they speak in `PlayerId`s. The
  notifiers in `Realtime/` turn a `PlayerId` into its connection through the registry. That keeps the matchmaking rules
  testable as plain classes, and lets a later transport (or a bot player in a test) use them unchanged.
- `Lobby` → `Matches` is the only feature-to-feature call (`IMatchService.Create` on start), through the public
  interface. `Matches` knows nothing of lobbies.
- Contracts records are used only in `Realtime/` and in the notifier interfaces' parameters; the features' internal
  state uses their own types.

#### Program.cs

```csharp
var builder = WebApplication.CreateBuilder(args);
builder.AddServiceDefaults();
builder.AddPersistence();
builder.Services.AddRealtime();
builder.Services.AddLobby(builder.Configuration);
builder.Services.AddMatches(builder.Configuration);

var app = builder.Build();
app.MapDefaultEndpoints();
app.MapRealtime();
app.MapMatches();   // GET /dev/matches, Development only
app.Run();
```

`Lobby` has no endpoints, so it has no `MapLobby` (the feature rule asks for `MapXxx` only where there is something to
map).

#### The hub: thin, one line of work per method

`GameHub` does three things per call: find the calling player in the registry, call one feature method, and turn a
refusal into a `HubException` (the only exception type whose message SignalR sends to the client; the client shows
the code). It holds no state of its own (a hub instance lives for one call).

```csharp
public sealed class GameHub(
    ConnectionRegistry players, ILobbyService lobby, IMatchService matches, TimeProvider clock) : Hub<IGameClient>
{
    public HelloResult Hello(ClientHello hello)
    {
        if (hello.ProtocolVersion != ProtocolVersion.Current)
            throw new HubException($"ProtocolMismatch:{ProtocolVersion.Current}");
        var player = players.Register(Context.ConnectionId, hello.DisplayName);
        return new HelloResult(player.Id.Value);
    }

    public async Task<LobbyView> JoinLobby(JoinLobbyRequest request) =>
        Refusals.Unwrap(await lobby.Join(Caller(), request.LobbyId));

    public Task SubmitCommand(SubmitCommandRequest request) =>
        Refusals.Check(matches.Submit(Caller(), request.MatchId, request.Command));

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (players.Remove(Context.ConnectionId) is { } player)
        {
            await lobby.PlayerGone(player.Id);
            await matches.PlayerGone(player.Id, PlayerLeftReason.Disconnected);
        }
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>The calling player; a call before Hello is refused.</summary>
    private Player Caller() =>
        players.Find(Context.ConnectionId) ?? throw new HubException("HelloFirst");
    // … ListLobbies (also adds the connection to the "lobby-browser" group), CreateLobby, LeaveLobby,
    //   StartMatch, MatchReady, ReportChecksum, LeaveMatch, Ping (as today)
}
```

Refusal codes are short stable strings (`LobbyFull`, `LobbyGone`, `NotHost`, `NotEnoughPlayers`, `NotInMatch`,
`CommandTooLarge`, `TooManyCommands`, `HelloFirst`, `ProtocolMismatch`, `BuildMismatch`) listed in the protocol document; the game maps
each to a sentence.

#### The feature interfaces

```csharp
public interface ILobbyService
{
    IReadOnlyList<LobbySummary> List();
    Task<Result<LobbyView>> Create(Player host, string name, int seed);
    Task<Result<LobbyView>> Join(Player player, Guid lobbyId);
    Task Leave(PlayerId player);
    Task<Refusal?> Start(PlayerId host);          // creates the match through IMatchService
    Task PlayerGone(PlayerId player);
}

public interface IMatchService
{
    Task<Guid> Create(int seed, IReadOnlyList<Player> playersBySlot);   // sends MatchStarting
    Refusal? Ready(PlayerId player, Guid matchId);
    Refusal? Submit(PlayerId player, Guid matchId, JsonElement command);
    Task<Refusal?> ReportChecksum(PlayerId player, Guid matchId, int tick, uint checksum);
    Task PlayerGone(PlayerId player, PlayerLeftReason reason);
    Task CloseDueTurns();                          // the turn clock's beat
}

public interface IMatchNotifier
{
    Task MatchStarting(PlayerId player, MatchStart start);              // each player gets their own yourSlot
    Task TurnClosed(IReadOnlyList<PlayerId> players, Turn turn);
    Task Desynced(IReadOnlyList<PlayerId> players, DesyncNotice notice);
    Task PlayerLeft(IReadOnlyList<PlayerId> players, PlayerLeftNotice notice);
    Task MatchAborted(IReadOnlyList<PlayerId> players, MatchAbortedNotice notice);
}
```

`Result<T>` is a small record in `Shared/` holding either a value or a `Refusal`. Expected refusals are values, not
exceptions: they are part of normal play (a lobby fills up while you click Join).

#### A match from the inside

`Match` is a plain class, one per running match, all state behind one `System.Threading.Lock`. Every method takes the
lock, changes state, and **returns what has to be sent** instead of sending it; `MatchService` sends after the lock is
released. So no network wait ever happens under a lock, and `Match` is tested without any notifier.

| State | Fields |
| --- | --- |
| Identity | `Id`, `Seed`, `PlayersBySlot` (`PlayerId[]`), `Options` |
| Phase | `MatchPhase` (`WaitingForReady` → `Running` → `Ended`), `CreatedAt`, `StartedAt` (timestamp from `TimeProvider`) |
| Readiness | the set of slots that sent `MatchReady` |
| Turns | `nextTurn` (number of the next turn to close), `pending` (commands since the last close, in arrival order, each `(slot, JsonElement)`), `commandsThisTurn` per slot (for the limit), `history` (every closed `Turn`) |
| Checksums | `ChecksumJudge`: `tick → checksum per slot` |

What each call does:

- `Ready(slot)`: adds the slot. When every slot is in, phase becomes `Running`, `StartedAt = now`, and turn 0 is due
  at once (so the clients get their first turn without waiting 200 ms).
- `Submit(slot, command)`: refused unless `Running`, the command is at most `MaxCommandBytes` (measured on
  `GetRawText()`) and the slot has sent fewer than `MaxCommandsPerTurn` since the last close. Otherwise appended to
  `pending`. The server never looks inside the command.
- `CloseDueTurns(now)`: `due = floor((now − StartedAt) / turnLength) + 1`; while `nextTurn < due`, make
  `Turn(Id, nextTurn, pending)`, add it to `history`, clear `pending`, `nextTurn++`. Returns the closed turns, in order.
  The first turn closed after a late beat carries the commands; any extra one is empty, so no command is applied twice.
- `ReportChecksum(slot, tick, checksum)`: refused if `tick` is not a multiple of `ChecksumEveryTurns × TicksPerTurn`.
  The judge stores it; when every slot reported that tick, equal → forget it; different → phase `Ended`, return a
  `DesyncNotice`.
- `PlayerGone(slot, reason)` / `Leave(slot)`: phase `Ended`, return a `PlayerLeftNotice` for the others.
- `Expired(now)`: true when `WaitingForReady` longer than `ReadyTimeoutSeconds`, or `Ended` (then the registry drops it).

#### The turn clock

```csharp
internal sealed class TurnClock(IMatchService matches, IOptions<MatchOptions> options, TimeProvider clock,
    ILogger<TurnClock> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        using var timer = new PeriodicTimer(options.Value.TurnLength, clock);
        while (await timer.WaitForNextTickAsync(stop))
        {
            try { await matches.CloseDueTurns(); }
            catch (Exception e) { log.LogError(e, "Closing turns failed"); }   // never let the clock die
        }
    }
}
```

One timer for all matches. `MatchService.CloseDueTurns` walks the registry: for each match, closes its due turns
(under its lock), aborts expired ones, then sends the turns. Sends to different matches run concurrently
(`Task.WhenAll`), so one slow connection does not delay other matches' turns. SignalR's per-connection send buffer
absorbs a slow client; a client that stops reading is eventually dropped by SignalR, which ends its match through
`OnDisconnectedAsync`.

The clock compares against elapsed time from `StartedAt`, not the number of beats, so the server's pace stays exact
even if a beat comes late. With a 200 ms turn and a few matches, the work per beat is microseconds.

#### Configuration

```json
{
  "Lobby": { "Capacity": 2 },
  "Matches": {
    "TickMilliseconds": 100,
    "TicksPerTurn": 2,
    "InputDelayTurns": 2,
    "ChecksumEveryTurns": 10,
    "ReadyTimeoutSeconds": 60,
    "MaxCommandBytes": 4096,
    "MaxCommandsPerTurn": 50
  }
}
```

Bound with `services.AddOptions<MatchOptions>().BindConfiguration("Matches").ValidateDataAnnotations().ValidateOnStart()`,
so a bad value stops the server at start rather than mid-match. `TickMilliseconds` must equal the game's
`1000 / TICKS_PER_SECOND`; the protocol document says so, and a test reads both values.

#### The dev endpoint

`GET /dev/matches` (mapped only when `app.Environment.IsDevelopment()`): every lobby and match with its phase, players,
`nextTurn`, pending command count and the last compared checksum tick. Opened from the Aspire dashboard's `server` link,
it is the server-side half of `window.__debug.match` during the two-tab test.

#### Logging and traces

Through the existing `ILogger` and OpenTelemetry defaults, so they show in the Aspire dashboard: Information for
lobby created / joined / closed and match created / running / ended (with the reason); Warning for desyncs (with both
checksums and the tick) and refusals; Debug for each closed turn. Hub calls already get a span each.

#### Contracts project

```
WarriorsAndCavalry.Contracts/
├── ContractJson.cs                 unchanged
├── Realtime/  PingRequest, PongResponse, ClientHello, HelloResult, ProtocolVersion
├── Lobby/     LobbySummary, LobbyView, LobbyMember, CreateLobbyRequest, JoinLobbyRequest, LobbyClosedNotice
└── Matches/   MatchStart, MatchPlayer, MatchReadyRequest, SubmitCommandRequest, Turn, TurnCommand (Slot,
               Command: JsonElement), ChecksumReport, DesyncNotice, SlotChecksum, PlayerLeftNotice,
               PlayerLeftReason, MatchAbortedNotice, LeaveMatchRequest
```

Records only, one per file, with XML doc comments, no ASP.NET dependency (as today). `JsonElement` comes from
`System.Text.Json`, already part of the framework. Checksums travel as `uint` (the game's `worldChecksum` is an
unsigned 32-bit number).

#### Server tests

```
tests/WarriorsAndCavalry.Server.Tests/
├── (existing) AssemblyFixture, ServerFactory, PostgresContainer, HealthTests, Realtime/GameHubTests
├── TestClock.cs                    a TimeProvider the test moves by hand (or FakeTimeProvider, if approved)
├── TestPlayer.cs                   a real HubConnection + Channels of every message it received, with
│                                   NextTurn(), NextLobbyUpdate() … awaiting with a timeout
├── Lobby/
│   ├── LobbyTests.cs               Lobby and LobbyRegistry as plain classes: capacity, host rules, leave/close
│   └── LobbyHubTests.cs            two TestPlayers through the real hub: create, list, join, full, start
├── Matches/
│   ├── MatchTests.cs               Match as a plain class with TestClock: ready → running, turn numbering, late
│   │                               beat closes two turns, limits, checksum equal/different, expiry
│   └── MatchHubTests.cs            two TestPlayers: identical turns at both, slot stamping, desync, disconnect
└── Realtime/
    └── ProtocolTests.cs            Hello first, version mismatch refused, refusal codes reach the client
```

The hub tests replace the server's `TimeProvider` with `TestClock` through `ServerFactory` and stop the hosted
`TurnClock`, calling `IMatchService.CloseDueTurns()` themselves. That makes "advance 200 ms, expect turn 1 at both
players" exact and fast, with no sleeps.

## Playing across machines

The end goal is two machines and one server on the internet. Lockstep suits that well: only commands travel (a few
hundred bytes a second per player), never the world. What has to hold for it, decided now so no phase builds
something that only works on one machine:

### One origin, no addresses

- The game always connects to the **relative** URL `/hubs/game` on the origin it was loaded from. In development that
  origin is Vite (which proxies `/hubs` to the server); in production it is the game's static-site container, which
  already forwards `/hubs` to the server (`AppHost.cs`, publish mode). So the client never holds a server address, and
  the same build works on `localhost`, on a home-network IP and on a domain.
- Served over `https`, the same relative URL becomes `wss://` by itself: TLS needs no client change.
- Nothing in the client may need a secure context (`crypto.randomUUID`, service workers, the clipboard API without a
  fallback): home-network testing runs over plain `http` on an IP address, where those are missing.

### Same build on both machines

Two machines can run different versions of the game; lockstep between them would desync on the first rule that
differs. So:

- The game carries a **build id**: the git commit it was built from (with `-dirty` when the working tree had changes),
  injected by Vite's `define` at build and dev-server start.
- `ClientHello` gains `buildId`. The server records it per player. `LobbySummary` and `LobbyView` carry the host's
  build id; joining a lobby with a different build is refused with `BuildMismatch`, and the lobby list marks such
  lobbies "different version". (`protocolVersion` still guards the wire format itself, between client and server.)

### Same results on every machine

The simulation's determinism is enforced inside one JavaScript engine (seeded randomness, integer ticks, the allowed
`Math` members only). Across machines it also needs the same arithmetic in every browser. IEEE 754 doubles with `+ − × ÷`
and `Math.sqrt` are exactly specified and give the same bits in every engine and on every CPU, and those are all
`src/sim/` may use, so this should hold. It is **checked, not assumed**: phase 5 adds a dev-only self-test (a scripted
match from a fixed seed and command list, run for a few minutes of game time, printing its checksum) that is run in
Chrome, Edge and Firefox and on the second machine, and must print the same number the Node test prints.

### Latency

| Path | One way | Click → effect (T = 2, D = 2) |
| --- | --- | --- |
| Same machine | ~0 ms | 400–600 ms |
| Home network | 1–5 ms | 400–600 ms |
| Internet, same region | 15–50 ms | 450–650 ms |
| Internet, across Europe or to the US | 50–120 ms | 500–750 ms |

A command reaches the server after one trip, waits for the next turn to close (0–200 ms), then takes effect D turns
later. The turn reaches the other player after one trip, well inside the D-turn buffer, so **the other player never
waits** unless one way is longer than about 400 ms. Both T and D are server settings sent in `MatchStarting`, so they
can be tuned after measuring real matches without a client release. Adapting D per match to the measured ping is a
later refinement.

### What changes when it is hosted (the hosting phase)

The design already runs as published containers (`aspire publish` → Docker Compose: game static site + `/hubs` proxy,
server, migrations, Postgres), with the game the only public endpoint. The hosting phase adds, in its own spec:

- A host (a small VM or container platform), a domain and TLS at the edge.
- Abuse limits that a public server needs and localhost does not: connections per IP, lobbies per player, lobby and
  display-name lengths, the existing command limits.
- Deployment without surprise: lobbies and matches are in memory, so a restart ends running matches; deploy when none
  are running, or drain (refuse new lobbies, wait) first.
- Server region chosen for where the players are (latency table above).

## Testing

Testing climbs a ladder, each rung closer to two players on two machines over the internet:

| Rung | Setup | What it proves | From phase |
| --- | --- | --- | --- |
| 1 | Two tabs or windows on one machine | Protocol, lobby, lockstep, desync handling | 3 |
| 2 | Two machines on one home network | Real separate browsers (and possibly different browsers/OS), no shared state, LAN latency | 4 |
| 3 | One or two machines with simulated lag | Behaviour at internet latency and jitter, before there is a hosted server | 5 |
| 4 | Two machines on different networks, hosted server | The end goal | 6 |

### Rung 1: two tabs on one machine

1. Start Docker Desktop, then the whole system: `dotnet run --project src/WarriorsAndCavalry.AppHost` from
   `backend-server/`. The Aspire dashboard shows `server` and `game` running.
2. Open http://localhost:5180 in a tab, choose **Online**, enter a name, **Create lobby**.
3. Open http://localhost:5180 in a **second tab or, better, a second window side by side** (so both stay visible and
   neither is throttled), choose **Online**, **Join** the lobby.
4. Start the match in the first tab. Both make the same map; tab A plays the first castle (slot 0), tab B the second (slot 1).
5. Place buildings in each tab and watch them appear in the other within half a second; send soldiers at the other
   castle.

Things to check deliberately, written into each phase's plan:

- **Hidden tab.** Put tab B in the background for a minute, then bring it back: it catches up and the checksums
  still agree. Then for more than five minutes (Chrome's heavier throttling of hidden pages): does the connection
  survive? If not, tune keep-alive or document the limit.
- **Close a tab mid-match:** the other shows "Opponent left".
- **Server stopped mid-match** (stop `server` in the dashboard): both show "Connection lost".
- **Forced desync** (a dev-only `window.__debug.desync()` that changes one resource in one tab): both show "Out of
  sync" within two seconds.
- **No server:** `npm run dev` alone: Online is disabled, Raiders and Computer work.

### Rung 2: two machines on a home network

The development machine runs everything; the second machine (a laptop, any OS, any of the supported browsers) only
opens a page.

1. On the development machine, start the AppHost in **LAN mode**: `dotnet run --project src/WarriorsAndCavalry.AppHost
   -- --AppHost:Lan=true`. In LAN mode the AppHost runs the game's dev server with `--host`, so Vite listens on every
   network interface instead of `localhost` only. The game server itself stays private: the second machine reaches it
   through Vite's `/hubs` proxy, so **only port 5180 is opened**.
2. Allow inbound TCP 5180 on the development machine for private networks (Windows: a Defender Firewall inbound rule,
   once).
3. Find the development machine's address (`ipconfig`, e.g. `192.168.1.20`).
4. Machine 1 opens http://localhost:5180 and creates a lobby; machine 2 opens http://192.168.1.20:5180 and joins.
   Then steps 4–5 of rung 1.
5. Also try machine 2 on a different browser, and both machines on the same tab of the lobby list while a third tab
   creates and closes lobbies.

(The address must be an IP: Vite refuses unknown host names unless they are listed in `server.allowedHosts`. A
published Docker Compose run on the development machine is an alternative to LAN mode and is closer to production.)

### Rung 3: simulated lag

Browser network throttling does not reliably delay WebSocket messages, so the server simulates it, in Development
only: `Realtime:SimulatedLatency` (`{ "Milliseconds": 80, "JitterMilliseconds": 30 }`) delays every message to and
from a client by that much, **per connection and in order** (a queue per connection, since SignalR already handles
one call per connection at a time). With 80 ms each way, two tabs on one machine behave like two players across
Europe. Checks: the other player never visibly waits, click-to-effect stays under the targets above, checksums agree,
the connection badge shows the ping.

### Rung 4: the hosted server

Defined in the hosting phase's spec: the same rung-1 checks between two machines on different networks (one on a phone
hotspot is enough), plus a match played to the end and a deliberate network drop.

### Debug aids

- `window.__debug.match` (dev builds): slot, current turn, gate tick, `world.tickCount`, ticks behind, last checksum,
  ping.
- The HUD connection badge (above).
- Server logs and traces in the Aspire dashboard: one log line per lobby and match event, a span per hub call (from
  the existing OpenTelemetry defaults). Turn closing is logged at Debug level only.
- A dev-only "Download match log" (seed, slot, every turn received) to reproduce a desync offline; a Node test can
  replay it into two `World`s.

### Automated tests

Game engine (`npm test`):

- `turn-buffer`: the gate formula; out-of-order or missing turns are refused; commands due at a tick in list order.
- **Lockstep without a network:** two `World`s from the same seed, home slots 0 and 1, fed the same turn list with
  commands from both slots, run for a few thousand ticks, have equal `worldChecksum` at every report tick. This is the
  core guarantee and needs no server.
- Lockstep inbox: home-slot commands are not applied at submit; failures of the home slot reach the listener.
- `protocol`: each server message decodes from the JSON the C# contracts produce (a fixture file per message,
  generated by a `Contracts.Tests` test and checked in, so both sides are tested against the same bytes).
- `hub-connection`: against a small fake implementing the same service shape (Node has no SignalR server), per the
  Effect test rules.
- Rules: only `hub-connection.ts` imports `@microsoft/signalr`.

Backend (`dotnet test`, Docker running):

- `Contracts.Tests`: every new record round-trips; writes the JSON fixtures the game tests read.
- `Server.Tests`, with two real `HubConnection`s (the `Microsoft.AspNetCore.SignalR.Client` test package is already
  approved) against `WebApplicationFactory`:
  - Lobby: create, list, join, full lobby refused, host leaving closes it, only the host starts.
  - Match: both ready → turns arrive in order at both clients with identical contents; a command from A appears in
    the same turn for A and B, stamped with A's slot; empty turns keep coming.
  - Checksums: equal reports keep the match running; different reports send `Desynced` to both.
  - Disconnect mid-match sends `PlayerLeft` to the other; ready timeout aborts.
- Turn clock tests use a controllable `TimeProvider`. `Microsoft.Extensions.TimeProvider.Testing` (`FakeTimeProvider`)
  would be a **new NuGet package: ask the owner first**; otherwise a small hand-written `TimeProvider` subclass in
  the test project.

## Roadmap

Each phase is one pull request, ends green on every gate it touches, and leaves the game playable. Phases 1–2 are
game-engine only, as requested; the server work starts in phase 3.

| # | Phase | Project | Result you can see |
| --- | --- | --- | --- |
| 1 | SignalR client | engine | The game connects to the hub and pings it |
| 2 | Lockstep core | engine | Two worlds stay identical under turns, proven by tests |
| 3 | Matches on the server | server + engine | Two tabs play one match ("Quick match") |
| 4 | Lobby | server + engine | Create, list, join, start from the menu |
| 5 | Robustness | both | Desyncs, leaving, disconnects and errors handled; lag simulated; same checksum in every browser |
| 6 | Internet play | both + hosting | **The end goal:** two machines on different networks play through a hosted server |
| 7+ | Later | both | Rejoin, shared pause, accounts, history, more players |

### Phase 1 — SignalR client in the game (built)

- `@microsoft/signalr` added to `game-engine/package.json` (approved).
- `src/multiplayer/hub-connection.ts`: the `HubConnection` service (scoped `connect`, `invoke` that decodes the reply
  with a schema); `protocol.ts` with `HUB_PATH`, `PROTOCOL_VERSION` and the `Pong` schema; `hub-errors.ts`
  (`ServerUnreachable`, `HubCallFailed`; later phases add their errors there instead of a `lockstep-errors.ts`).
- `server-probe.ts`: connect, `Ping`, measure, disconnect, offline after 3 s. Closing a connection never waits for
  SignalR's `stop`, which waits for a start still in progress and hangs when a proxy's server is down.
- The start menu shows a **status line** ("Server connected · N ms" / "Server not running: online play unavailable")
  instead of an Online game type: Online arrives in Phase 3, when it can start something.
- Rule test: only `hub-connection.ts` imports the package; `game-engine/AGENTS.md` updated.
- **Done when:** under the AppHost the menu shows the server connected with its ping; without the server it shows
  "Server not running" and nothing else changes.

### Phase 2 — Lockstep core in the game (built)

Plan: `docs/superpowers/plans/2026-12-05-lockstep-core.md`.

- `src/multiplayer/turn-buffer.ts` (`TurnBuffer`: turns in order `0, 1, 2, …`, anything else refused with the expected
  number; the gate; the commands due at a tick), `lockstep-settings.ts` (`LOCKSTEP_DEFAULTS`: T = 2, D = 2, checksum
  every 10 turns, until `MatchStarting` sends them).
- `CommandInbox` is an interface: `LocalInbox` (today's behaviour) and `LockstepInbox` (a home-slot command is sent on
  and answers `{ ok: 'pending' }`; another slot's submit throws; `applyDue` applies due commands as their slots; a
  failed home-slot command reaches `onHomeFailure`). The controllers treat pending as sent; `Game` shows a late
  failure in the HUD message line with `commandFailureText` (the same wording as an immediate failure).
- `LockstepMatch` (`lockstep-match.ts`): the buffer and inbox together; `run(world, wanted, limits)` runs
  `applyDue`, `tick`, and a checksum report after every tick that ends a period, never past the gate. Catch-up
  (`lockstep-pace.ts`): a client normally sits up to `(D + 1) × T` ticks behind the gate; more than
  `GAME_CONFIG.lockstepSlackTurns` (2) turns further behind, it runs up to `GAME_CONFIG.lockstepCatchUpTicks` (20)
  extra ticks per frame until it is back.
- `Game` takes an optional `LockstepMatch`: its inbox, its `run` in `advance`, `SimulationRunner.lockToRealTime()`
  (1×, time keys ignored), no `IdleRival`, no "New map". Nothing creates one yet: the Online choice comes in Phase 3.
- `WorldAssembler.assemble` and `WorldLoader.load` take the home slot; every slot already started with the same
  resources (`ECONOMY_CONFIG.startAmounts`), now pinned by a test that worlds for slots 0 and 1 of one seed have equal
  checksums.
- `tests/lockstep-two-worlds.test.ts` with `tests/lockstep-harness.ts` (a stand-in server closing turns in arrival
  order): a 3000-tick war on a flat map with both slots building, training and attacking, and 1000 ticks on a
  generated 512 map with both openings, frames of uneven size so one side lags and catches up; equal checksums at
  every report. Checked to fail when one side applies commands a turn late.
- Left for Phase 3: the HUD hover text for fixed pause and speed, `window.__debug.match`.

### Phase 3 — Matches on the server, first two-tab game (built)

Plan: `docs/superpowers/plans/2026-12-05-matches-on-server.md`.

- `docs/multiplayer-protocol.md` (the protocol's source of truth from now on) and
  `docs/multiplayer-protocol/fixtures/*.json`: one file per server → client message, checked by `Contracts.Tests`
  (`UPDATE_FIXTURES=1` rewrites them) and decoded by the game's `protocol.test.ts`.
- Server: `Players/` (`PlayerId`, `Player`), `Shared/Refusal`, `Matches/` (`Match` behind its own lock, returning what
  to send; `ChecksumJudge`; `MatchRegistry`; `MatchService`, sending each match's turns one sender at a time so they
  stay in order; `TurnClock`; `MatchOptions` validated at start; `GET /dev/matches` in Development), `QuickMatch/`
  (temporary: pairs the first two waiting players on a random `uint` seed), `Realtime/` (`ConnectionRegistry`,
  `HubMatchNotifier`, `Refusals`, the hub methods). Seeds and checksums are `uint` on the wire; `PlayerLeftReason` is
  `"left"`/`"disconnected"`. `buildId` waits for Phase 4.
- Server tests: `Match` as a plain class on a hand-written `TestClock` (no new package); two real hub connections
  (`TestPlayer`) against a server whose turn clock the test drives; protocol refusals; the tick length read from the
  game's `game-time.ts`.
- Game: `HubSession.on` (decoded, released with the scope) and `closed`; `MatchLink` (Hello, quick match, the match
  calls) and `matchEvents` (turns and every kind of end); `OnlineMatch` in `src/game/` runs the flow; Online in the
  start menu, disabled until the server answers; the badge (player, ping, "Waiting for server…" after 500 ms at the
  gate); the clock's hover text; `window.__debug.match`. Every end so far (desync, opponent left or disconnected,
  ready timeout, connection lost, malformed message, turn gap) stops the match and shows "Match over" with
  "Back to menu" (a page reload into the menu).
- Found by the two-tab test: a hidden tab never paints, so the world loader's wait for a paint now gives up after
  100 ms; otherwise a player who switched tabs stalled the match until the ready timeout.
- Rung 1 checked by hand: two tabs paired, a Keep placed in one appeared in the other, checksums compared equal on the
  server through tick 240, closing one tab showed "Your opponent lost their connection" in the other.
- Left for later phases: a name to play under (always "Player" until the lobby), `LeaveMatch` after a win or loss by
  the rules, and the remaining rung 1 checks (hidden tab for minutes, server stopped mid-match, forced desync).

The phase as first planned:

- Contracts for `Hello`, `MatchStarting`, `MatchReady`, `SubmitCommand`, `TurnClosed`, `ReportChecksum`, `Desynced`,
  `PlayerLeft`; `docs/multiplayer-protocol.md` written from this spec.
- `Matches/` feature with `TurnClock`; `Realtime/` connection registry and notifier; `GameHub` methods.
- **A temporary "Quick match"** in place of the lobby: `JoinQuickMatch` pairs the first two waiting connections and
  starts a match with a random seed. It exists only until phase 4, and lets this phase be tested with two tabs.
- Game: `MatchLink`, the Online choice runs Quick match, "Waiting for an opponent…", the world made with
  `yourSlot`, turns fed into the buffer, the connection badge, `window.__debug.match`.
- **Done when:** the two-tab test (steps 1–5, with Quick match instead of a lobby) works, the server tests for turns
  and checksums pass, and both gates are green.

### Phase 4 — Lobby (built)

Plan: `docs/superpowers/plans/2026-12-05-lobby.md`.

- Protocol version 2: `Hello` carries `buildId` (and a later `Hello` renames the player); `ListLobbies`,
  `CreateLobby`, `JoinLobby`, `LeaveLobby`, `StartMatch`; `LobbiesChanged`, `LobbyUpdated`, `LobbyClosed`; refusals
  `AlreadyInLobby`, `LobbyFull`, `LobbyGone`, `NotHost`, `NotEnoughPlayers`, `BuildMismatch`. `LobbyView` also carries
  `capacity`. Fixtures for the three lobby messages.
- Server: `Lobby/` (`LobbyRoom`, so the class is not named like its namespace; `LobbyRegistry` behind one lock;
  `LobbyService`, sending the lobby list one at a time so browsers never end on an old one; `LobbyOptions`;
  `GET /dev/lobbies` in Development), `Shared/Result<T>`, `Realtime/HubLobbyNotifier` and `HubGroups`; `Player` has
  the build id; `QuickMatch/` removed. A join from another build is refused before a full lobby is.
- Game: `build-id.ts` (`git rev-parse --short HEAD`, `-dirty` for changes in `game-engine/`, via Vite `define`),
  `lobby-protocol.ts`, `LobbyCalls`, `MatchLink` with `rename` and `lobby`; `LobbyBrowser` and `LobbyRoom` in
  `src/ui/`; `OnlineLobby` in `src/game/` running them until `MatchStarting`; the name in `localStorage`.
- LAN mode: `--AppHost:Lan=true` runs `npm run dev -- --host` (npm needs the `--` to pass `--host` on to Vite).
- Rung 1 checked by hand under the AppHost in LAN mode: tab A at `localhost:5180` created a lobby on seed 4711, tab B
  at the machine's LAN address (`192.168.1.16:5180`, the path a second machine takes) saw it, joined, and the host
  started; both made map 4711 in slots 0 and 1, ran past tick 260 with checksum reports and no desync. Vite listened
  on `0.0.0.0:5180` in LAN mode.
- **Rung 2 with a real second machine is left to the owner**: open inbound TCP 5180 for private networks, run the
  AppHost with `--AppHost:Lan=true`, open `http://<LAN address>:5180` on the other machine.
- Found: a background tab of the desktop app's browser pane gets no frames while `document.hidden` stays false, so
  the hidden-tab clock never starts there; the tab caught up at once when brought forward. Real browsers report the
  tab hidden; the hidden-tab checks are Phase 5's.

The phase as first planned:

- `Lobby/` feature and its contracts; `JoinQuickMatch` removed.
- The lobby browser and lobby screens; name remembered in `localStorage`; the seed field reused from the start menu.
- The build id (Vite `define`, `ClientHello.buildId`, `BuildMismatch` on join, "different version" in the list).
- LAN mode in the AppHost (`AppHost:Lan=true` runs the game's dev server with `--host`).
- **Done when:** rungs 1 and 2 of the test ladder pass (two tabs, then two machines on a home network), plus the
  lobby server tests.

### Phase 5 — Robustness (built)

Spec: `docs/superpowers/specs/2026-12-05-multiplayer-robustness-design.md`; plan:
`docs/superpowers/plans/2026-12-05-multiplayer-robustness.md`.

- Every end has a panel with a title (`matchEndText` → `{ title, detail }`): Victory, Defeat, Draw, Out of sync,
  Opponent left, Connection lost, Match cancelled, Match stopped, Version problem. A win or loss by the rules is seen
  in `world.outcome`; the client then sends `LeaveMatch`. On `PlayerLeft` the client first plays the turns it already
  has (`LockstepMatch.finish`), so the loser of a decided match sees Defeat, not "Opponent left".
- Cheat hardening: a malformed command inside a turn is skipped by every client (`wellFormedTurn`); a player who stops
  reporting checksums ends the match (`ChecksumStalled`, window 300 turns). Known limits: full map knowledge (no fog
  of war yet), leaving or forcing a desync to dodge a loss (nothing is recorded yet), bots sending legal commands.
- Dev aids: `window.__debug.match.desync()`, `matchLog()`, `downloadMatchLog()` and the end panel's "Download match
  log"; `replayMatchLog` and `MATCH_LOG=<file> npx vitest run tests/match-replay.test.ts --silent=false`.
- Simulated latency: `Realtime:SimulatedLatency` (Development only), `--AppHost:Latency=80 --AppHost:Jitter=30`;
  `window.__debug.match.heldTicks` and `maxBehind` measure the gate.
- Determinism self-test: seed 4711, 3000 ticks, `SELF_TEST_EXPECTED`; `?selftest` in dev builds and
  `window.__debug.selfTest()`.

The phase as first planned:

- Every end of a match handled with a panel: desync, opponent left, connection lost, protocol mismatch, ready
  timeout, and a win or loss by the rules followed by `LeaveMatch`.
- `window.__debug.desync()` and "Download match log", and a replay test that reads such a log.
- The hidden-tab checks above; tune keep-alive and catch-up.
- Simulated lag on the server (`Realtime:SimulatedLatency`, Development only), and tuning of T and D from what it
  shows.
- The determinism self-test, run in Chrome, Edge and Firefox and on the second machine.
- **Done when:** every check of rungs 1–3 passes and is noted in the PR, and the self-test prints the same checksum
  everywhere.

### Phase 6 — Internet play (own spec)

- Hosting from the existing `aspire publish` output: a host, a domain, TLS at the edge (the client then uses `wss://`
  with no change), the game the only public endpoint.
- Abuse limits for a public server, and a deployment routine that does not cut running matches.
- **Done when:** rung 4 passes: two players on different networks play a whole match through the hosted server.

### Phase 7+ — Later (each its own spec)

- **Rejoin** after a lost connection, first among these: on the internet, a dropped Wi-Fi connection is common and v1
  ends the match. A reconnect token, the server replaying missed turns from its history, the client fast-forwarding.
- **Shared pause** (either player, with a limit) and perhaps an agreed speed.
- **Accounts** and authentication, then **match history** in Postgres (`matches.*`).
- **More players** (3–4: the slots and home areas already exist), teams.
- **Scaling past one server:** a SignalR backplane, or routing each match to one instance.

## Decisions

| Topic | Decision | By |
| --- | --- | --- |
| Transport | SignalR over WebSocket, the existing `GameHub` | Owner (architecture) |
| Client library | `@microsoft/signalr`, wrapped in an Effect service | Owner, 2026-12-05 |
| End goal | Two players on different machines, over the internet, through one server; a two-player lobby | Owner, 2026-12-05 |
| Order | Game-engine connection first, then the backend | Owner |
| Local testing | Two tabs on one machine must work as two players | Owner |
| Test ladder | Two tabs → two machines on a home network (LAN mode) → simulated lag → hosted server | My call |
| Same build | Build id in `Hello`; a mismatched join refused | My call |
| Sync model | Deterministic lockstep, server does not simulate | Existing `backend-server/AGENTS.md` |
| Pacing | Server-clocked turns, T = 2 ticks, D = 2 turns | My call |
| Hubs | One `GameHub` for lobby and match | My call |
| Identity | A player is a connection (v1) | My call |
| Storage | In memory; no tables in this roadmap | My call |
| Pause and speed | Off and 1× in online matches | My call |
| Command results | Pending at submit; failures reported when applied | My call |
| Disconnect | Ends the match (v1); rejoin later | My call |
| First playable | Phase 3 with a temporary Quick match before the lobby | My call |

## Left to the builder (per phase plan)

- The exact catch-up formula and limit, and the wait threshold before "Waiting for server…" shows.
- Where the pending-result failure text is shown, within the HUD's existing message line.
- The fixture-file mechanism shared between `Contracts.Tests` and the game tests (path and format).
- Whether `FakeTimeProvider` is requested from the owner or a hand-written test clock is used.
