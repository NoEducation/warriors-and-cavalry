# Online multiplayer, Phase 5: robustness — design

Status: design, approved approach (owner, 2026-12-05). Phase 5 of
`docs/superpowers/specs/2026-12-05-online-multiplayer-design.md` (the roadmap spec); this document details it and adds
two cheat-hardening rules the owner asked for. Covers both projects. The protocol document
`docs/multiplayer-protocol.md` stays the source of truth for the wire and is updated with this phase.

## Intent

Phases 3 and 4 made online play work when everything goes right. Phase 5 makes it **fail well and stay honest**: every
way a match can end is shown plainly, a desync can be reproduced offline, the match holds up under internet-like lag
and a hidden tab, and every browser is shown to compute the same game. The owner also asked how cheat-resilient the
game is; the two cheap gaps found are closed here, the rest are written down as known limits.

## Goals

- Every end of a match has a panel naming what happened, with "Back to menu": desync, opponent left, opponent lost
  their connection, our connection lost, protocol mismatch or a malformed message, ready timeout, stalled checksums
  (new), and a win or loss by the game's rules, after which the client sends `LeaveMatch`.
- Debug aids: `window.__debug.desync()`, a "Download match log" button (dev builds), and a replay that reads such a log.
- Measurements under simulated lag (`Realtime:SimulatedLatency`, Development only) and with a hidden tab; T, D,
  keep-alive and catch-up tuned only if the measurements ask for it.
- A determinism self-test: one scripted match, the same checksum in Node, Chrome, Edge, Firefox and on a second machine.
- Cheat hardening: a malformed command no longer ends the match; a player who stops reporting checksums does.

## Non-goals

- Rejoin, shared pause, accounts, match history (later phases).
- Anti-cheat beyond the two rules below: no server-side simulation, no hidden information, no bot detection.
- A protocol version bump: nothing here changes the wire format (see *Protocol changes*).

## Anti-goals

- Ending a match that is healthy: a slow or briefly hidden client must not trip the stalled-checksum rule.
- A winner's opponent being told "your opponent left" when in fact they lost.
- Debug aids that ship to players: `desync()`, the match log button and the self-test page exist only in dev builds.
- Simulated latency that can be switched on outside Development.

## Cheat resilience: where it stands

Lockstep gives a lot for free: the server stamps each command with the sender's slot (a client cannot command another
player), every client checks every command with the same rules (ownership, cost, placement), the server's clock sets
the pace (no speed hack), and a client that edits its own state only changes its own copy, which the checksums catch.

| Gap | Phase 5 | Why |
| --- | --- | --- |
| One malformed command in a turn fails the whole `TurnClosed` decode on both clients, ending the match as a protocol error | **Fixed**: each command is decoded on its own; a malformed one is skipped by every client | A modified client could end any match at will; the fix is small and deterministic |
| A client that never reports checksums is never found out: the server drops ticks after the window | **Fixed**: a checksum tick still missing a report when the window passes ends the match (`ChecksumStalled`) | Desync detection must not depend on the cheater's cooperation |
| Full map knowledge (every client holds the whole world) | Known limit | Inherent to lockstep; the game has no fog of war, so nothing is hidden yet |
| Leaving or forcing a desync to dodge a loss | Known limit | Nothing is recorded yet; when match history comes, the result needs both clients' agreement |
| Bots sending legal commands | Known limit | Undetectable in lockstep; acceptable |

## Approaches considered

| Question | Chosen | Rejected, and why |
| --- | --- | --- |
| Simulating lag | **On the server**, Development only: inbound calls delayed in a hub filter, outbound messages through a per-connection ordered delay queue | In the client's `HubConnection`: also works, but the roadmap spec chose the server, and one server setting slows every tab at once. OS tools (clumsy, `tc`): Windows has none built in |
| The winner leaves before the loser's simulation reached the end | **The loser runs to its gate on `PlayerLeft`** and shows the rules' result when it is reached; only otherwise "your opponent left" | A `finished` leave reason (no protocol change wanted, and it would trust the leaver's claim). A server-side outcome report (needs agreement rules: belongs with match history) |
| Detecting stalled checksum reports | **By ticks**: when another player has reported a tick `window` ticks later, an incomplete older tick ends the match | A wall-clock timer per player: needs a timer per match and is harder to test; the tick rule needs neither |
| Where the self-test runs in the browser | **A dev-only page `?selftest`** that shows the checksum on screen (plus `window.__debug.selfTest()`) | Console only: awkward on a second machine or a browser without a console open |

## Design

### Ends of a match (game)

`OnlineMatch` already turns every `MatchEnd` into "Match over" with a sentence. Phase 5 makes it one **end panel**:

- A title and a sentence per end, from a pure `matchEndText` (now returning `{ title, detail }`):

  | End | Title | Detail (examples) |
  | --- | --- | --- |
  | `victory` / `defeat` / `draw` (new, by the rules) | Victory / Defeat / Draw | today's outcome banners |
  | `desynced` | Out of sync | The two games went out of sync at tick N … |
  | `opponentLeft` | Opponent left | … left the match / lost their connection |
  | `connectionLost` | Connection lost | The connection to the game server was lost |
  | `aborted` `ReadyTimeout` | Match cancelled | Your opponent never got ready |
  | `aborted` `ChecksumStalled` (new) | Match stopped | One of the games stopped checking in … |
  | `protocolError` | Version problem | The server sent something this game does not understand |

  Failures before the match (`ServerUnreachable`, `ProtocolMismatch` …) keep `onlineFailureText`.
- The panel shows over the frozen world (the overlay as today), with "Back to menu"; dev builds add "Download match log".
- **Win or loss by the rules.** `OnlineMatch` watches `world.outcome` (in the badge loop, every 250 ms). When the home
  slot has won, lost, or the match is a draw, it stops the lockstep match, sends `LeaveMatch`, and shows the panel.
- **The race.** The winner usually reaches the end first and leaves; the loser then gets `PlayerLeft(left)`. Every turn
  the winner had was sent to the loser before that notice (one connection, in order), so on `opponentLeft` the client
  first runs its world **to the gate** (`LockstepMatch.finish(world)`: every tick whose turns are in, no pacing), then
  checks `world.outcome`: decided → the rules' panel; not → "Opponent left".
- Only the first end counts (as today); every later notice is ignored.

### Cheat hardening

**Malformed commands (game).** `TurnClosedSchema` decodes `commands` as `{ slot, command: unknown }[]`; each entry is
then checked with `isPlayerCommand`. Malformed entries are dropped (counted in `window.__debug.match.droppedCommands`,
one `console.warn`). Every client decodes the same bytes with the same schema, so every client drops the same entries:
determinism holds. The protocol document changes "a turn's command included" to "a malformed command inside a turn is
skipped by every client".

**Stalled checksums (server).** `ChecksumJudge.Report` today drops ticks older than `newest − window` silently. Now an
incomplete tick that falls out of the window is a stall: `Report` returns it, `Match.ReportChecksum` ends the match, and
`MatchService` sends `MatchAborted { reason: "ChecksumStalled" }` to every player (log Warning with the missing slots).
`ChecksumWindowTurns` goes from 150 (30 s) to **300 (60 s of game time)**, so a client must fall a full minute of game
behind the other before it trips; a hidden tab keeps simulating on the background clock and catches up within seconds,
far inside that. A match where nobody reports never trips it, which is fine: then nobody can be cheated.

### Debug aids (game, dev builds only)

- **`window.__debug.desync()`** adds 1 wood to the home slot's economy directly (a deliberate break of "one way to
  change the world", confined to one dev-only function in `src/game/`). Both players see "Out of sync" within one
  checksum period (2 s).
- **Match log.** `MatchRecorder` (`src/multiplayer/match-recorder.ts`) keeps, for the match being played: build id,
  seed, map size, home slot, lockstep settings, player names, the number of turns received, **only the non-empty
  turns** (an hour of play is a few hundred KB at most), the checksum reports, and the end. `LockstepMatch` feeds it
  turns and reports. `toJson()` gives a versioned JSON document (`matchLogVersion: 1`), decoded by `MatchLogSchema`.
  "Download match log" saves it as `match-<seed>-slot<slot>.json` through a Blob link (no secure context needed).
- **Replay.** `replayMatchLog(log, slot)` (`src/game/match-replay.ts`, plain TypeScript): makes the world for `slot` from
  the log's seed and size as an online match, feeds every turn (empty ones filled in) to a `LockstepMatch`, runs it to
  the last turn's gate, and returns the checksum reports. `tests/match-replay.test.ts` records a log from a two-sided
  harness match, round-trips it through JSON, and checks the replay for both slots gives the recorded checksums.
  Replaying a downloaded file: `MATCH_LOG=<path> npx vitest run tests/match-replay.test.ts --silent=false` replays it as both slots and
  prints the first tick where a replay differs from the recorded reports (or "replays identically").

### Simulated latency (server, Development only)

- `Realtime:SimulatedLatency { Milliseconds, JitterMilliseconds }` (`SimulatedLatencyOptions`, default 0/0 = off). Read
  only when `IHostEnvironment.IsDevelopment()`; set outside Development, the server logs a warning and ignores it.
- **Inbound:** `LatencyHubFilter` (`IHubFilter`) waits the delay before each hub method runs and again before its reply
  returns, so a `Ping` round trip shows twice the one-way delay. SignalR runs one invocation per connection at a time,
  so order is kept.
- **Outbound:** the notifiers send through a `ClientOutbox` (Realtime): sends each message to one connection. The plain
  outbox sends at once; the latency outbox gives each message a due time `max(now + delay ± jitter, previous due time
  of that connection)` and a per-connection loop sends it then, so messages stay in order. Both use the injected
  `TimeProvider`.
- AppHost: `--AppHost:Latency=80` (optional `--AppHost:Jitter=30`) sets the server's environment variables, so
  `dotnet run … -- --AppHost:Latency=80` is the whole recipe.
- **Measuring:** `window.__debug.match` gains `heldTicks` (ticks the gate held back in total) and `maxBehind`. With
  80 ± 30 ms both ways, the expectation from the roadmap's latency table is no visible wait with T = 2, D = 2; T and D
  change only if the measurement shows the gate holding in normal play. Results go into the PR.

### Hidden tab

The background clock keeps a hidden tab simulating and reporting checksums every 2 s of game time; every report is a
message the server hears, which keeps the server's client timeout (30 s) satisfied regardless of the browser throttling
the SignalR keep-alive timer. So the defaults should hold. Checked by hand in a real browser (the desktop app's pane
never reports a tab hidden): one minute hidden (catches up, checksums agree) and more than five minutes hidden
(connection survives). Keep-alive or timeouts change only if that check fails; the result goes into the PR.

### Determinism self-test (game)

- `src/game/determinism-self-test.ts`: `runSelfTest()` makes the 512 map of seed 4711 (`WorldGenJob`, synchronously)
  as an online match seen from slot 0, and plays a fixed script for **3000 ticks (5 minutes of game time)** by
  applying both slots' commands at fixed ticks: each slot's opening near its home area, then a Barracks, Hovels and a
  Woodcutter's Hut on the nearest free tiles, a Spearman every 100 ticks, an attack on the other Keep from tick 1500.
  Returns the checksum every 300 ticks and the final one.
- `SELF_TEST_EXPECTED` (in the same file) holds the final checksum; `tests/determinism-self-test.test.ts` checks Node
  computes it (and is how the number is first found and later updated deliberately).
- In the browser: dev builds open `?selftest` as a page that runs it behind the loading overlay and shows
  "Checksum N — matches Node" or "differs from Node (expected M)", with the time it took; also
  `window.__debug.selfTest()`.
- Run in Chrome (the desktop app's browser pane), and by the owner in Edge, Firefox and on the second machine.

## Protocol changes

No version bump: the server's messages keep their shape.

- `TurnClosed`: a malformed command inside a turn is skipped by every client (was: ends the match).
- `MatchAborted.reason` gains `ChecksumStalled`.
- `ChecksumWindowTurns` 300; the protocol document says a checksum tick missing a report 300 turns after a later
  report ends the match.

## Testing

- Game (`npm test`): `matchEndText` for every end; the per-command decode (a turn with one malformed command keeps
  the others); `LockstepMatch.finish`; `MatchRecorder` and `MatchLogSchema` round trip; the replay test; the
  self-test's pinned checksum.
- Server (`dotnet test`): `ChecksumJudge` stall; `Match` ends with `ChecksumStalled`; a hub test where one player stops
  reporting and both get `MatchAborted`; the latency outbox keeps order and delays by the setting (on `TestClock`); the
  options are ignored outside Development.
- By hand, rungs 1–3, results in the PR: two tabs (desync via `desync()`, close a tab, stop the server, win a match to
  the end), simulated lag, hidden tab, the self-test in each browser. Steps needing a real hidden tab, Edge, Firefox or
  a second machine are the owner's; the PR lists them as open until done.

## Left to the builder

File splits inside the 150-line rule, exact wording of panel sentences, the script's building positions, and how the
end panel reuses the loading overlay or gets its own widget.
