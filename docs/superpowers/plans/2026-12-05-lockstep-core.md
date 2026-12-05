# Lockstep Core (Multiplayer Phase 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The game can run a match in deterministic lockstep: commands of every slot are applied only from numbered
turns, at an agreed tick, and the simulation never runs past what the received turns allow. Two worlds made for the
same seed, one played from slot 0 and one from slot 1, fed the same turns, stay identical: proven by a headless test.
No server and no UI to start an online match yet (Phase 3); Raiders and Computer play exactly as before.

**Architecture:** Everything new lives in `src/multiplayer/` (plain TypeScript, it runs every tick) and depends only on
`src/sim/`. `TurnBuffer` holds received turns and computes the gate. `CommandInbox` becomes an interface with
`LocalInbox` (today's behaviour) and `LockstepInbox` (home-slot commands go to an outbox and answer `pending`; every
command is applied from turns by `applyDue`). `LockstepMatch` ties a buffer and a lockstep inbox together and runs
ticks for the frame loop: `applyDue`, `tick`, checksum report, never past the gate, with catch-up. `Game` takes an
optional `LockstepMatch`; without one it runs exactly as today.

**Tech Stack:** TypeScript (strict), Vitest. No Effect in the per-tick code (`game-engine/AGENTS.md`, *Effect → Where
not*). No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-05-online-multiplayer-design.md`: *Roadmap → Phase 2*, *The protocol →
Lockstep numbers, Turns and ticks*, *Game-engine design → The inbox, The frame loop under a gate, Starting a match*.

## Global Constraints

- Paths relative to `game-engine/`; follow `game-engine/AGENTS.md` (kebab-case, one class per file, explicit
  modifiers and return types, doc comment on every public member, files under ~150 lines).
- `src/multiplayer/` imports only `src/sim/` (layer test). Nothing new in `src/sim/`.
- The turn rules, exactly as the spec: turn `k`'s commands are applied, in list order, when
  `world.tickCount === (k + D) × T`, just before that tick runs; with turns `0..K` received, ticks may run while
  `world.tickCount < (K + D + 1) × T` (before any turn: `< D × T`). Turns must arrive as `0, 1, 2, …`; anything else is
  refused.
- A checksum is reported after every tick that leaves `world.tickCount` a multiple of `checksumEveryTurns × T`.
- Defaults T = 2, D = 2, `checksumEveryTurns` = 10 live in `LOCKSTEP_DEFAULTS` (`src/multiplayer/lockstep-settings.ts`);
  Phase 3 takes them from `MatchStarting`.
- Catch-up (left to this plan by the spec): normally a client sits up to `(D + 1) × T` ticks behind the gate. When it is
  more than `GAME_CONFIG.lockstepSlackTurns` (2) turns further behind than that, it runs up to
  `GAME_CONFIG.lockstepCatchUpTicks` (20) extra ticks per frame until it is back.
- In a lockstep match: pause and speed are fixed (1×, not paused, keys do nothing), `IdleRival` does not run, "New
  map" does nothing.

## Review Focus

1. **Desync by construction:** a command applied at a different tick, or in a different order, on two clients.
   Pinned by `tests/lockstep-two-worlds.test.ts` (both slots' commands, several thousand ticks, checksums equal at
   every report) and `tests/turn-buffer.test.ts` (due tick, list order).
2. **Running past the gate** (a tick whose commands are not known yet): pinned by `lockstep-match.test.ts`
   (`never runs past the gate`, `waits before turn 0 at D × T`).
3. **Home-slot command applied twice** (once at submit, once from its turn): pinned by `lockstep-inbox.test.ts`
   (`does not apply home commands at submit`).
4. **Worlds for slot 0 and slot 1 differ at tick 0** (starting resources, homeSlot-dependent state): pinned by the
   world-assembler test `worlds for home slots 0 and 1 of one seed are equal`.
5. **Offline play changed:** all existing tests stay green; `LocalInbox` keeps today's tests; `Game` without a
   `LockstepMatch` runs the same loop as before.

---

### Task 1: Turn buffer

- [ ] Write `tests/turn-buffer.test.ts`: gate before any turn is `D × T`; after turns 0..K it is `(K + D + 1) × T`;
      turn 0 is due at tick `D × T`, in list order; ticks that are not due give nothing; a repeated, skipped or
      negative turn number is refused and changes nothing; `take` forgets what it returned; `clear` starts over.
- [ ] Create `src/multiplayer/lockstep-settings.ts` (`LockstepSettings`, `LOCKSTEP_DEFAULTS`) and
      `src/multiplayer/turn-buffer.ts` (`Turn`, `TurnReceipt`, class `TurnBuffer`: `receive`, `gateTick`,
      `lastTurn`, `take(tick)`, `clear`).
- [ ] Run `npx vitest run tests/turn-buffer.test.ts`; commit `multiplayer: turn buffer for lockstep turns`.

### Task 2: The inbox interface, local and lockstep

- [ ] Rename today's class to `LocalInbox` (`src/multiplayer/local-inbox.ts`); `command-inbox.ts` keeps
      `LoggedCommand` and the `CommandInbox` interface (`submit`, `applyDue`, `log`, `clear`) and the
      `PendingResult` (`{ ok: 'pending' }`) and `SubmitResult` types. Move `tests/command-inbox.test.ts` to
      `tests/local-inbox.test.ts` (same cases, plus `applyDue does nothing`).
- [ ] Write `tests/lockstep-inbox.test.ts`: a home-slot submit is not applied, answers pending and reaches the outbox;
      a submit for another slot throws; `applyDue` applies due turn commands as their slots and logs them; a failing
      home-slot command reaches the failure listener with its result, another slot's failure does not.
- [ ] Create `src/multiplayer/lockstep-inbox.ts`.
- [ ] `CommandSender` and the controllers take `SubmitResult`: pending counts as sent (no message). `IdleRival` and
      `Game` use `LocalInbox`.
- [ ] Run the touched tests; commit `multiplayer: command inbox as an interface, local and lockstep`.

### Task 3: Lockstep match: ticks under the gate

- [ ] Write `tests/lockstep-pace.test.ts` for the pure `lockstepTicks` (capped at the gate, no catch-up inside the
      normal buffer, catch-up limited per frame and never past the normal buffer).
- [ ] Write `tests/lockstep-match.test.ts`: waits before turn 0 at `D × T`; never runs past the gate; applies a turn's
      commands just before their tick; reports checksums every `checksumEveryTurns × T` ticks with `worldChecksum`;
      refuses a turn gap; catches up when far behind.
- [ ] Create `src/multiplayer/lockstep-pace.ts` and `src/multiplayer/lockstep-match.ts`; add `lockstepSlackTurns`
      and `lockstepCatchUpTicks` to `GAME_CONFIG`.
- [ ] Commit `multiplayer: lockstep match runs ticks only as far as received turns allow`.

### Task 4: One world for every home slot

- [ ] Test in `tests/world-assembler.test.ts`: `assemble` takes the home slot; worlds for home slots 0 and 1 of one
      seed (computer game type: players [0, 1], no raids) have equal `worldChecksum`, equal economies per slot, and
      stay equal for 300 ticks.
- [ ] `WorldAssembler.assemble(result, openingTicks, type, homeSlot = 0)`; `WorldLoader.load` passes it through.
- [ ] Commit `game: worlds are assembled for any home slot`.

### Task 5: The two-world lockstep test

- [ ] `tests/lockstep-two-worlds.test.ts`: two flat war worlds (home slots 0 and 1), each with its own
      `LockstepMatch`; a scripted list of commands per slot (opening buildings, woodcutters, barracks, training,
      orders across the map) is submitted through each side's inbox at set ticks; a test "server" gathers both
      outboxes into turns in arrival order and delivers every turn to both sides; both run 3000 ticks in uneven
      frame sizes. Equal checksums at every report, at least one report per 20 ticks, buildings of both slots stand,
      soldiers of both slots exist.
- [ ] A second case on an assembled (generated) world for home slots 0 and 1 with both openings placed through turns.
- [ ] Commit `multiplayer: two worlds stay identical under lockstep turns`.

### Task 6: The frame loop

- [ ] `SimulationRunner.lockToRealTime()`: speed 1×, not paused, pause and speed keys do nothing (tested).
- [ ] `Game` takes an optional `LockstepMatch`: its inbox replaces the local one, `advance` runs
      `lockstep.run(world, wanted, …)`, `IdleRival` and "New map" are off, the runner is locked, home-slot failures
      show in the HUD message line through `commandFailureText` (`src/game/failure-text.ts`, tested).
- [ ] Commit `game: the frame loop runs a lockstep match under its gate`.

### Task 7: Docs and gate

- [ ] `game-engine/AGENTS.md` layer table: `src/multiplayer/` lists the lockstep pieces. Spec: Phase 2 marked built,
      with what was decided here.
- [ ] `npm test` and `npm run build` on the committed HEAD.

**Not in this phase (Phase 3):** the Online game type, `MatchLink`, the connection badge, the HUD hover text for
fixed pause and speed, `window.__debug.match`.
