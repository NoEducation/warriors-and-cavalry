# Online multiplayer Phase 5 (robustness) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every end of an online match is shown plainly, a malformed command or a silent client can no longer break a match, desyncs can be reproduced offline, lag can be simulated, and one self-test proves every browser computes the same game.

**Architecture:** Game side: per-command turn decoding, `LockstepMatch.finish`, an end panel driven by `MatchEnd` (now including the rules' outcome), a `MatchRecorder` whose JSON log a Node replay reads, and a dev-only self-test page. Server side: `ChecksumJudge` reports a stall, the match ends with `MatchAborted("ChecksumStalled")`, and a Development-only latency filter and outbox delay every message per connection, in order.

**Tech Stack:** TypeScript, Vite, Effect 4, Vitest (game); .NET, ASP.NET Core SignalR, xUnit, Aspire (server).

**Spec:** `docs/superpowers/specs/2026-12-05-multiplayer-robustness-design.md` (and the roadmap spec `docs/superpowers/specs/2026-12-05-online-multiplayer-design.md`).

## Global Constraints

- No new npm or NuGet packages.
- Commits prefixed by area (`sim:`, `game:`, `server:`, `docs:` …), **no** `Co-Authored-By` trailer and no tool attribution (root `AGENTS.md`).
- Game rules from `game-engine/AGENTS.md`: kebab-case files, one class per file, explicit member modifiers and return types, doc comment on every public method, files under ~150 lines, no `async`/`Promise`/`.then` in `src/`, `Effect.run*` only in `src/main.ts` and `src/game/`, Effect imports by path, tunables in `GAME_CONFIG`, colours only via `src/ui/colors.css`.
- `src/sim/` stays untouched by debug code; the only direct world mutation is `desync()` in one dev-only `src/game/` function.
- Dev-only aids (`desync()`, "Download match log", `?selftest`, `selfTest()`) are behind `import.meta.env.DEV`.
- Server feature rules from `backend-server/AGENTS.md`; options validated at start; simulated latency honoured only when `IHostEnvironment.IsDevelopment()`.
- No protocol version bump (stays 2).
- Values: `ChecksumWindowTurns` = 300; abort reason `"ChecksumStalled"`; self-test seed 4711, map 512, 3000 ticks, checksum every 300 ticks; match log `matchLogVersion: 1`; log file name `match-<seed>-slot<slot>.json`.
- Gates: `npm test` and `npm run build` in `game-engine/`; `dotnet build` and `dotnet test` in `backend-server/` (Docker running).

## Review Focus

- A turn whose command is malformed **and** one well-formed command: the well-formed one must still apply on both clients (Task 1 test).
- A client merely behind (not silent) must not trip the stall: a report for an old tick arriving before the window passes completes it (Task 2 test `LateReportInsideWindowIsNoStall`).
- `PlayerLeft` arriving when the home world is still short of the decisive tick: `finish` must reach it and the panel show Defeat, not "Opponent left" (Task 3 test + Task 5 manual check).
- `finish` must not report checksums to the server (the match is over there) (Task 3 test).
- Simulated latency with jitter must never reorder two messages to one connection (Task 9 test `JitterNeverReorders`).

---

### Task 1: Decode each turn command on its own

**Files:**
- Modify: `game-engine/src/multiplayer/protocol.ts` (`TurnClosedSchema`)
- Create: `game-engine/src/multiplayer/turn-commands.ts`
- Modify: `game-engine/src/game/online-match.ts` (`receive`)
- Test: `game-engine/tests/protocol.test.ts`, `game-engine/tests/turn-commands.test.ts`

**Interfaces:**
- Produces: `TurnClosedSchema` commands as `Schema.Array(Schema.Struct({ slot: Count, command: Schema.Unknown }))`; `type TurnClosed` follows. `wellFormedTurn(turn: TurnClosed): { readonly turn: Turn; readonly dropped: number }` (Turn from `turn-buffer.ts`), keeping entries that pass `isPlayerCommand`, in order.

- [ ] **Step 1:** In `protocol.test.ts` replace `refuses a turn carrying a command the game does not know` with `decodes a turn carrying a command the game does not know` (decode succeeds). In `turn-commands.test.ts`: `keeps well-formed commands in order and drops the rest` — input commands `[{slot:0, command:{type:'placeBuilding',kind:<Hovel>,tx:1,ty:2}}, {slot:1, command:{type:'nuke'}}, {slot:1, command:{type:'demolish',objectId:7}}]` → `turn.commands` has the two well-formed ones in order, `dropped === 1`, `turn.number` kept.
- [ ] **Step 2:** `npx vitest run tests/protocol.test.ts tests/turn-commands.test.ts` → FAIL.
- [ ] **Step 3:** Implement. `OnlineMatch.receive` passes `wellFormedTurn(turn).turn` to `match.receive`, counts `dropped` into a `droppedCommands` field, and `console.warn`s once per turn with drops.
- [ ] **Step 4:** Same command → PASS; `npx vitest run tests/lockstep-*.test.ts tests/match-link.test.ts` → PASS.
- [ ] **Step 5:** Commit `game: a malformed command inside a turn is skipped, not the whole turn`.

### Task 2: Stalled checksum reports end the match (server)

**Files:**
- Modify: `backend-server/src/WarriorsAndCavalry.Server/Matches/ChecksumJudge.cs`, `Match.cs`, `MatchService.cs`, `MatchOptions.cs` (default 300), `appsettings.json` (300)
- Test: `backend-server/tests/WarriorsAndCavalry.Server.Tests/Matches/MatchTests.cs`, `MatchHubTests.cs`, a new `ChecksumJudgeTests.cs`

**Interfaces:**
- Produces: `ChecksumJudge.Report` returns `ChecksumVerdict` (internal record): `Agreed` (null-like none), `Desync(IReadOnlyList<SlotChecksum>)` or `Stalled(int Tick, IReadOnlyList<int> MissingSlots)`. `Match.ReportChecksum` returns `(Refusal? Refusal, DesyncNotice? Desync, MatchAbortedNotice? Stalled)`; on a stall phase becomes `Ended` and the notice is `new MatchAbortedNotice(Id, "ChecksumStalled")`. `MatchService.ReportChecksum` removes the match, logs Warning `"Match {MatchId} stalled at tick {Tick}: no report from slots {Slots}"`, sends `MatchAborted` to every player.

- [ ] **Step 1:** Tests (window 300 turns × T 2 = 600 ticks, checksum every 20 ticks):
  - `ChecksumJudgeTests.ReportOutsideWindowStallsIncompleteTick`: slot 0 reports 20, then 640 → `Stalled(20, [1])`.
  - `ChecksumJudgeTests.LateReportInsideWindowIsNoStall`: slot 0 reports 20 and 600, slot 1 reports 20 → no stall, agreed.
  - `ChecksumJudgeTests.DifferentChecksumsStillDesync` (existing behaviour kept).
  - `MatchTests.SilentPlayerEndsMatchWithChecksumStalled`: running match, slot 0 reports every 20 ticks up to 640 with slot 1 silent → the call for 640 returns a stalled notice with reason `ChecksumStalled`, phase `Ended`.
  - `MatchHubTests.SilentPlayerIsAbortedForBoth`: two `TestPlayer`s, A reports 20…640, B nothing → both `NextAbort()` with reason `ChecksumStalled`.
- [ ] **Step 2:** `dotnet test --project tests/WarriorsAndCavalry.Server.Tests --filter-method "*Stall*"` → FAIL.
- [ ] **Step 3:** Implement: `DropBefore` returns the incomplete ticks it drops; the earliest one becomes the stall.
- [ ] **Step 4:** Whole Server.Tests project → PASS.
- [ ] **Step 5:** Commit `server: a player who stops reporting checksums ends the match (ChecksumStalled)`.

### Task 3: `LockstepMatch.finish` and gate measurements

**Files:**
- Modify: `game-engine/src/multiplayer/lockstep-match.ts`
- Modify: `game-engine/src/game/debug-handles.ts` (`MatchDebug` gains `heldTicks`, `maxBehind`, `droppedCommands`)
- Test: `game-engine/tests/lockstep-match.test.ts`

**Interfaces:**
- Produces: `LockstepMatch.finish(world: World): number` — runs every tick below the gate (applying due commands), reports **no** checksums, then stops the match; returns ticks run; 0 when already stopped. Getters `heldTicks: number` (sum over `run` calls of `wanted − ticks run` when positive) and `maxBehind: number` (largest `gateTick − tickCount` seen at the start of a `run`).

- [ ] **Step 1:** Tests: `finish runs to the gate without reporting and stops` (receive turns 0..9, run 0 ticks, `finish` → `world.tickCount === match.gateTick`, no new report in the outbox, `stopped`, a following `run` returns 0); `finish applies commands due on the way` (a home command in turn 3 is applied at tick (3+D)×T); `heldTicks counts ticks the gate held back`.
- [ ] **Step 2:** `npx vitest run tests/lockstep-match.test.ts` → FAIL.
- [ ] **Step 3:** Implement; expose the new getters in `OnlineMatch.exposeDebug`.
- [ ] **Step 4:** Test → PASS.
- [ ] **Step 5:** Commit `game: LockstepMatch.finish runs to the gate; held-tick measurements`.

### Task 4: End texts with a title, including the rules' outcome

**Files:**
- Modify: `game-engine/src/game/match-end-text.ts`, `game-engine/src/multiplayer/match-events.ts` (`MatchEnd`)
- Test: `game-engine/tests/match-end-text.test.ts`

**Interfaces:**
- Produces: `MatchEnd` gains `{ kind: 'decided'; outcome: 'victory' | 'defeat' | 'draw' }`. `matchEndText(end: MatchEnd): EndText` with `interface EndText { readonly title: string; readonly detail: string }`. `decidedEnd(outcome: OutcomeView, homeSlot: number): MatchEnd | null` (in `match-end-text.ts`): victory when `winner === homeSlot`; draw when ended with `winner === null`; defeat when the home slot is out or ended otherwise; null while playing.
- Titles (exact): `Victory`, `Defeat`, `Draw`, `Out of sync`, `Opponent left`, `Connection lost`, `Match cancelled` (ReadyTimeout), `Match stopped` (ChecksumStalled), `Match ended` (other aborts), `Version problem` (protocolError). Details: keep today's sentences; victory/defeat/draw reuse the `outcomeBanner` texts; ChecksumStalled: `One of the games stopped checking in with the server, so the match was stopped.`

- [ ] **Step 1:** Tests: one `it` per kind asserting the title; `decidedEnd` for playing (null), home won, home out while the other plays (defeat), draw.
- [ ] **Step 2:** `npx vitest run tests/match-end-text.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `game: match end texts with titles, and the rules' outcome as an end`.

### Task 5: End panel and the outcome flow in `OnlineMatch`

**Files:**
- Modify: `game-engine/src/game/online-match.ts` (split out `src/game/match-end-flow.ts` if it passes ~150 lines)
- Modify: `game-engine/src/ui/loading-overlay.ts` only if a second action button is needed (`setSecondaryAction(label: string | null, onClick?: () => void): void`)

**Interfaces:**
- Consumes: Task 3 `finish`, Task 4 `decidedEnd`, `matchEndText`, `OnlineSession.leave`.
- Produces: `OnlineMatch.end(match, end)` shows `overlay.show(title)`, `overlay.showError(detail)`, `Back to menu`, and in dev `Download match log` (wired in Task 6).

- [ ] **Step 1:** Badge loop also checks `decidedEnd(game.world.outcome, slot)`; when non-null: end with it and fire `online.leave(matchId)` (errors ignored).
- [ ] **Step 2:** On `opponentLeft`: `match.finish(world)` first, then `decidedEnd`; decided → that end, else `opponentLeft`. `Game` exposes `outcome: OutcomeView` and `finishLockstep(): void` (calls `lockstep.finish(this.world)`), keeping `Game` the world's only owner.
- [ ] **Step 3:** `npm run build` → PASS (type-check); `npx vitest run tests/match-end-text.test.ts tests/online-badge.test.ts` → PASS.
- [ ] **Step 4:** Commit `game: end panel with a title for every end; win or loss leaves the match`.

### Task 6: Match recorder, log download and `desync()`

**Files:**
- Create: `game-engine/src/multiplayer/match-recorder.ts`, `game-engine/src/multiplayer/match-log.ts` (schema + types)
- Create: `game-engine/src/game/match-debug-tools.ts` (dev: `downloadMatchLog`, `desync`)
- Modify: `lockstep-match.ts` (optional recorder: `new LockstepMatch(settings, outbox, recorder?)`), `online-match.ts`, `debug-handles.ts`
- Test: `game-engine/tests/match-recorder.test.ts`

**Interfaces:**
- Produces: `MatchLogSchema` / `type MatchLog = { matchLogVersion: 1; buildId: string; seed: number; mapSize: number; slot: number; settings: LockstepSettings; players: { slot: number; displayName: string }[]; turnCount: number; turns: { number: number; commands: PlayerCommand[] }[]; checksums: ChecksumReport[]; end: string | null }` (non-empty turns only). `MatchRecorder` constructor `(header: Omit<MatchLog, 'turnCount' | 'turns' | 'checksums' | 'end' | 'matchLogVersion'>)`, methods `turn(turn: Turn): void`, `checksum(report: ChecksumReport): void`, `ended(why: string): void`, `toLog(): MatchLog`. `LockstepMatch` calls `turn` on each accepted turn and `checksum` on each report. `downloadMatchLog(log: MatchLog): void` (Blob + `<a download>`; name `match-<seed>-slot<slot>.json`). `desync(world: World): void` adds 1 wood to `world.economyOf(world.homeSlot)` (cast to `Economy`). `window.__debug.match` gains `desync(): void` and `matchLog(): MatchLog`.

- [ ] **Step 1:** Tests: `records only non-empty turns and counts all`; `round-trips through JSON and MatchLogSchema`; `LockstepMatch feeds its recorder turns and checksums`.
- [ ] **Step 2:** `npx vitest run tests/match-recorder.test.ts` → FAIL.
- [ ] **Step 3:** Implement; dev end panel gets "Download match log".
- [ ] **Step 4:** PASS; `npm run build` PASS.
- [ ] **Step 5:** Commit `game: match log recorder, download and desync() in dev builds`.

### Task 7: Replaying a match log

**Files:**
- Create: `game-engine/src/game/match-replay.ts`
- Test: `game-engine/tests/match-replay.test.ts`

**Interfaces:**
- Consumes: `MatchLog`, `WorldGenJob.run`, `WorldAssembler.assemble(result, GAME_CONFIG.openingTicks, 'online', slot)`, `LockstepMatch`.
- Produces: `replayMatchLog(log: MatchLog, slot: number): ReadonlyMap<number, number>` (tick → checksum), and `firstDifference(recorded: readonly ChecksumReport[], replayed: ReadonlyMap<number, number>): number | null`.

- [ ] **Step 1:** Tests: `replays a recorded two-player log to the recorded checksums from both slots` — build two worlds (seed 7, size 512, slots 0/1) via the generator as the replay does, play 600 ticks with the harness (`tests/lockstep-harness.ts`) and both openings as `lockstep-two-worlds.test.ts` does, recording side A; JSON round-trip; `replayMatchLog(log, 0)` and `(log, 1)` both give `firstDifference === null`. `reports the first differing tick` with one recorded checksum altered. `replays MATCH_LOG when given` — `it.skipIf(!process.env.MATCH_LOG)`: reads the file, decodes with `MatchLogSchema`, prints per slot `replays identically` or `first difference at tick N`.
- [ ] **Step 2:** `npx vitest run tests/match-replay.test.ts` → FAIL.
- [ ] **Step 3:** Implement (fill empty turns from 0 to `turnCount − 1`; `finish` to the last gate).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `game: replay a match log in Node`.

### Task 8: Determinism self-test

**Files:**
- Create: `game-engine/src/game/determinism-self-test.ts` (split the script into `self-test-script.ts` if needed)
- Modify: `game-engine/src/game/game-launcher.ts` (dev: `?selftest` runs it behind the overlay), `debug-handles.ts` (`selfTest(): SelfTestResult`)
- Test: `game-engine/tests/determinism-self-test.test.ts`

**Interfaces:**
- Produces: `interface SelfTestResult { readonly checksums: readonly ChecksumReport[]; readonly final: number; readonly millis: number }`; `runSelfTest(now: () => number): SelfTestResult`; `SELF_TEST_EXPECTED: number`. Seed 4711, size 512, `'online'` world from slot 0, both slots' commands applied with `world.apply(command, slot)` at fixed ticks (openings at tick 0 nearest free tile to each home centre; Barracks, two Hovels, Woodcutter's Hut at tick 60 nearest free tiles to each Keep; Spearman every 100 ticks; attack the other Keep every 150 ticks from 1500), 3000 ticks, report every 300.
- Page text: `Self-test: checksum <N> — matches Node` or `— differs from Node (expected <M>)`, plus `<ms> ms`.

- [ ] **Step 1:** Test `computes the pinned checksum` (`runSelfTest(() => 0).final === SELF_TEST_EXPECTED`) and `the script really plays` (some Barracks and Spearmen of both slots exist at the end — expose a `world` from an internal `playSelfTest()` for this).
- [ ] **Step 2:** Run → FAIL; run once, read the computed final checksum, pin it in `SELF_TEST_EXPECTED`.
- [ ] **Step 3:** Implement the page.
- [ ] **Step 4:** PASS; `npm run build` PASS.
- [ ] **Step 5:** Commit `game: determinism self-test, in Node and at ?selftest`.

### Task 9: Simulated latency (server, Development only)

**Files:**
- Create: `Realtime/SimulatedLatencyOptions.cs` (`Milliseconds`, `JitterMilliseconds`, `[Range(0, 5000)]`, section `Realtime:SimulatedLatency`), `Realtime/ClientOutbox.cs` (`IClientOutbox.Send(string connectionId, Func<IGameClient, Task> send): Task`; `ImmediateOutbox`), `Realtime/LatencyOutbox.cs`, `Realtime/LatencyHubFilter.cs`, `Realtime/LatencyDelay.cs` (next delay with jitter from `Random.Shared`, injectable `Func<int,int>` for tests)
- Modify: `RealtimeFeature.cs` (`AddRealtime(this IServiceCollection, IConfiguration, IHostEnvironment)`; Program.cs passes them), `HubMatchNotifier.cs`, `HubLobbyNotifier.cs` (send per connection through the outbox; the lobby browser group stays a direct group send when latency is off, and goes per connection from `ConnectionRegistry` when on — add `ConnectionRegistry.All()` if needed), `AppHost.cs` (`AppHost:Latency`, `AppHost:Jitter` → `Realtime__SimulatedLatency__Milliseconds` / `__JitterMilliseconds`)
- Test: `tests/WarriorsAndCavalry.Server.Tests/Realtime/LatencyTests.cs`

**Interfaces:**
- `LatencyOutbox` due time = `max(now + delay, last due of that connection)`, waited with `Task.Delay(…, TimeProvider)`; one in-order queue per connection.

- [ ] **Step 1:** Tests: `DelaysEachMessageBySetting` (outbox on a test clock: nothing sent before 80 ms, sent after); `JitterNeverReorders` (jitter function returning 50 then 0: second message still after first); `IgnoredOutsideDevelopment` (factory in Production with the setting → `ImmediateOutbox` registered); `PingRoundTripIncludesBothDelays` (hub with 40 ms real delay, `Ping` takes ≥ 80 ms).
- [ ] **Step 2:** `dotnet test --project tests/WarriorsAndCavalry.Server.Tests --filter-class "*LatencyTests*"` → FAIL.
- [ ] **Step 3:** Implement; warning log when set outside Development.
- [ ] **Step 4:** Whole `dotnet test` → PASS.
- [ ] **Step 5:** Commit `server: simulated latency in Development, per connection and in order`.

### Task 10: Documents

**Files:** `docs/multiplayer-protocol.md`, `docs/superpowers/specs/2026-12-05-online-multiplayer-design.md` (Phase 5 "built" section, as Phases 3–4), `game-engine/AGENTS.md` (debug aids line in the layer table if needed), `backend-server/AGENTS.md` (simulated latency recipe).

- [ ] **Step 1:** Protocol: `TurnClosed` skip rule, `MatchAborted.reason` values `ReadyTimeout`, `ChecksumStalled`; stall rule with 300 turns.
- [ ] **Step 2:** Commit `docs: Phase 5 protocol rules and roadmap status`.

### Task 11: Verification (rungs 1–3)

- [ ] Gates on the final HEAD: `npm test`, `npm run build` (game-engine); `dotnet build`, `dotnet test` (backend-server). All green.
- [ ] Under the AppHost, two tabs in the app's browser pane: `__debug.match.desync()` → both "Out of sync" within 2 s; close one tab → other "Opponent left"; stop the server → "Connection lost"; play to a destroyed Keep (or a debug shortcut via `desync`-style helper in the console is **not** allowed: use real commands) → "Victory"/"Defeat".
- [ ] AppHost with `--AppHost:Latency=80 --AppHost:Jitter=30`: ping ≈ 160+ ms on the badge, `heldTicks` after 2 minutes of play recorded, checksums agree.
- [ ] `?selftest` in the pane: matches Node.
- [ ] Owner's checks listed open in the PR: real hidden tab 1 min and > 5 min, Edge, Firefox, second machine.
