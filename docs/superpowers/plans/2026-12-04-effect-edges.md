# Plan: Effect at the command boundary and the async edge

Spec: `docs/superpowers/specs/2026-12-04-effect-adoption-design.md`. Branch `claude/effect-edges`.

1. **repo:** add `effect` 4.2.0 and `@effect/vitest` 4.2.0 to `game-engine`; `npm test` and `npm run build` still pass.
2. **Rules:** `AGENTS.md` (game-engine) gets an "Effect" section; `tests/simPurity.test.ts` allows only `Schema` from
   `effect` in `src/sim/`; new `tests/effectRules.test.ts` (no Promise/async in `src/`, `run*` only at the edge).
   The no-Promise rule fails until step 4 is done, so it lands with step 4.
3. **sim: commands through Schema** (test-first)
   - `src/sim/commandSchema.ts`: schemas for every `WorldCommand` variant and `PlayerCommand`; safe-integer
     coordinates and ids, `Facing` and kind literals, an attack naming exactly one target.
   - `WorldCommand.ts` derives `WorldCommand` and `PlayerCommand` from the schemas; drops `hasWholeTileCoordinates`
     and `UnknownUnitKind`.
   - `World.apply` checks `Schema.is(WorldCommandSchema)` first; `WallBuilder`, `ArmyOrders`, `Army.train` drop
     their shape checks.
   - Tests: a `commandSchema.test.ts`; update `World.test.ts` and `Training.test.ts` for the behaviour change.
4. **game: the async edge**
   - `WorldGenWorker` service (scoped worker, interruption removes the waiting load, a crash fails every waiting
     load with `WorldGenWorkerUnavailable`), `WorldLoader` service (falls back to the main thread), `nextPaint`.
   - `WorldSource` returns `Effect<void>`; `GameLauncher` and `Game.loadMap` are Effects, run with `runFork` from
     the click handlers; `main.ts` provides `WorldLoader.layer`.
   - `BackgroundClock` as a scoped Effect (visibility listener, clock worker and fallback timer released on close).
   - Tests: `WorldLoader.test.ts` with `@effect/vitest`, including a worker that crashes and one that answers.
5. **Gate:** `npm test`, `npm run build`; check the game in the preview (menu → map → New map).
