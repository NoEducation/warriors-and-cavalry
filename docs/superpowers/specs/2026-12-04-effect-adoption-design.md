# Effect in the game engine — feasibility deep dive

Status: **decided** — phases 1 and 2 are being built in one change (the trial branch is skipped); networking
(phase 3) gets its own spec afterwards. See "Owner decisions" at the end.

Effect: https://effect.website/ — npm `effect`. On 2026-12-04 the `latest` tag is **4.2.0** (published 2026-12-02);
the 3.x line continues as `prev` (3.22.6). The package has no runtime dependencies.

## Short answer

**Yes, it is possible — but not as a rewrite of everything.** The game engine splits cleanly into parts where Effect
pays off (everything asynchronous, everything that crosses a trust boundary, everything with a lifetime) and parts
where it would cost speed and break the determinism rules for little gain (the per-tick simulation, pathfinding,
three.js drawing). The recommendation is to adopt Effect **at the edges and at the command boundary**, enforce it
there with tests and `AGENTS.md` rules, and keep the tick loop in plain, already-disciplined TypeScript.

## What the code looks like today (measured)

| Folder | Files | Lines | Character |
| --- | ---: | ---: | --- |
| `src/sim/` | 98 | 7 419 | Synchronous, mutable, deterministic; hot per-tick loops (107 `for`/`forEach` loops) |
| `src/render/` | 75 | 5 616 | three.js geometry and per-frame drawing |
| `src/game/` | 34 | 2 194 | Frame loop, wiring, **all the async code** (world loading, two workers, launcher) |
| `src/ui/` | 29 | 1 704 | HTML widgets |
| `src/input/` | 7 | 369 | Pointer/keyboard state |
| `src/multiplayer/` | 1 | 30 | `CommandInbox`; networking (SignalR, lockstep) is planned |
| `src/ai/` | — | — | Planned (computer player) |
| `tests/` | 145 | 12 359 | Real `World`s, no mocks |

Observations that matter for Effect:

- **Errors are already "Effect-shaped".** Commands return tagged unions — `CommandResult` is
  `{ ok: true, … } | { ok: false, reason: 'NotEnoughResources' | … }`. The only throws in `src/sim/` (15
  `RangeError`s) guard invariants: in Effect terms they are *defects*, not expected errors. So typed errors would
  mostly rename what exists, not fix a problem.
- **Async is small and concentrated.** `async`/`Promise` appear in 4 files (`WorldLoader`, `GameLauncher`, `Game`,
  `GameElements`), plus two workers and `BackgroundClock`. 31 `addEventListener` sites and many `dispose()` methods
  manage lifetimes by hand — this is where Effect's `Scope` / `acquireRelease` and interruption really help.
- **Input validation is ad hoc.** `hasWholeTileCoordinates`, `isFacing`, `checkMatchSetup` (throws) validate data by
  hand. Once commands arrive over the network they are untrusted JSON — `Schema` is the natural tool.
- **Determinism is enforced by tests.** `tests/simPurity.test.ts` forbids `Date`, `performance`, `crypto` and most
  of `Math` in `src/sim/`; `tests/layers.test.ts` enforces the layer table.

## Where Effect fits, layer by layer

| Area | Fit | Why |
| --- | --- | --- |
| Command decoding at `CommandInbox` (`WorldCommand`, `PlayerCommand`, `MatchSetup`) | **Strong** | `Schema` gives one source for the type, the validator and the wire format; replaces the hand checks; essential once commands come from the network |
| `src/game/` loading, workers, launcher, disposal | **Strong** | Promises with hand-rolled pending maps, fallbacks and `dispose()` become `Effect.callback`/`async` with interruption, `orElse` for the main-thread fallback, `Scope` for workers, listeners and GPU resources |
| `src/multiplayer/` networking (planned) | **Strongest** | Reconnects (`Schedule`), message streams (`Stream`), turn collection (`Queue`), timeouts, cancellation — the problems Effect was built for. Build it in Effect from day one |
| Wiring of `Game` | Good | `Layer`s make dependencies explicit; a single `ManagedRuntime` per game |
| `World.apply` and command handlers (sim) | Possible, low value | Runs once per command, so speed is fine; but results are already typed unions and must stay plain serialisable data |
| `World.tick`, brains, `PathFinder`, walkers (sim) | **Poor** | Runs every tick for every unit (10 ticks/s × speed steps × hundreds of units). `Effect.gen` + `runSync` allocate a fiber and generator per run; even `Option`/`Either` allocate. Mutable, id-ordered loops are the deterministic design |
| `src/render/` | Poor | three.js per-frame code; only `Scope`-based disposal is worth considering |
| `src/ui/`, `src/input/` | Small | Event listener lifetimes via `Scope`; little else |
| `src/ai/` (planned) | Plain TS preferred | Its decisions must be deterministic and cheap; it already talks only through commands |

## Risks and conflicts to settle

1. **Determinism.** Effect's default `Clock` and `Random` services read real time and `Math.random`; `Effect.sleep`
   and fiber scheduling use timers. None may be used in `src/sim/`. `simPurity.test.ts` must be extended to forbid
   them (and `runPromise`/`runFork`) under `src/sim/` if `effect` is allowed there at all.
2. **Speed.** Wrapping the tick in Effect is the main way this migration could hurt the game. Rule: no Effect
   inside `World.tick()` or anything it calls. A benchmark in the spike measures `runSync` overhead to keep the
   rule honest.
3. **TypeScript 7.** The project builds with `typescript ^7.0.2` (the native compiler). Effect's types are heavy;
   compile time and correctness under TS 7 must be checked in the spike. The `@effect/language-service` plugin
   (diagnostics that keep Effect code idiomatic — the "enforced" part) depends on the compiler's plugin API and may
   not work with TS 7 yet.
4. **House style conflicts.** `AGENTS.md` says "one class per file" and "no factory functions returning object
   literals"; idiomatic Effect services are built with `Layer.effect(…, Effect.gen(function* () { return { … } }))`
   and `Effect.fn`. The style rules need an Effect section, or services must be written as classes
   (`class X extends Context.Tag/Service…`), which Effect also supports.
5. **AI-maintainability is a double edge.** For: one consistent way to express failures, dependencies and
   lifetimes, all visible in the types. Against: a very large API, and 4.x renamed and reshaped several core APIs
   compared with 3.x (most published examples and model training data are 3.x). A half-migrated codebase with two
   styles is harder for a model than either style alone — so each area must be migrated fully, and the rules
   must say which areas use Effect.
6. **Bundle size.** To be measured in the spike (`vite build` before/after); only the modules used are bundled.
7. **Dependency approval.** `effect` (and possibly `@effect/language-service`, `@effect/vitest`) are new
   dependencies; the root `AGENTS.md` needs the owner's yes for each.

## Recommended approach — phased

**Phase 0 — spike (one PR, throwaway branch allowed).** Add `effect@4.2`; check `tsc` (TS 7), `vite build` size
delta and Vitest; benchmark `Effect.runSync` of a trivial and of a `gen` effect against a plain call, at tick
volumes; try the language service. Extend `layers.test.ts` / `simPurity.test.ts` with the Effect rules. Write the
`AGENTS.md` "Effect" section. Exit: numbers in this document, go / no-go.

**Phase 1 — commands through `Schema`.** Define `WorldCommand`, `PlayerCommand` and `MatchSetup` as schemas in
`src/sim/` (the plain TS types become `Schema.Type<…>` of them — wire format unchanged: the `type` field stays,
`CommandResult` stays plain data). `CommandInbox.submit` decodes unknown input and answers `UnknownCommand` on a
decode failure. Removes `hasWholeTileCoordinates`, `isFacing` checks in `apply`, and the throws of
`checkMatchSetup`. Roughly 300–500 lines touched, tests mostly kept.

**Phase 2 — the async edge in `src/game/`.** `WorldLoader`, `worldGen.worker`, `BackgroundClock`, `GameLauncher`
and `Game`'s load as Effects with interruption and `Scope`; one `ManagedRuntime` per game; listener and GPU
disposal through scopes. Roughly 800–1 200 lines touched.

**Phase 3 — networking in Effect from the start** (its own spec with the multiplayer protocol; `@microsoft/signalr`
is a separate dependency decision).

**Not planned:** `World.tick` and everything under it, `PathFinder`, `render/` drawing, `ui/` widgets. Revisit
only with benchmark numbers and a concrete problem Effect would solve there.

Sketch of Phase 1 (names as in Effect's `Schema`; confirm exact 4.x names in the spike):

```ts
// src/sim/WorldCommand.ts
export const PlaceWallLine = Schema.Struct({
  type: Schema.Literal('placeWallLine'),
  fromTx: Schema.Int, fromTy: Schema.Int, toTx: Schema.Int, toTy: Schema.Int,
});
export const WorldCommand = Schema.Union(PlaceBuilding, Demolish, PlaceWallLine, TrainUnit, OrderMove, OrderAttack);
export type WorldCommand = typeof WorldCommand.Type;

// src/multiplayer/CommandInbox.ts — decode at the boundary, then the plain sim runs as today
const decoded = decodeWorldCommand(input);           // success or a parse issue
if (failed(decoded)) return { ok: false, reason: 'UnknownCommand' };
return world.apply(decoded.value, slot);
```

## Decisions for the owner

1. **Scope:** edges + command boundary (recommended), or also the sim rules (not recommended: speed and
   determinism)?
2. **Version:** Effect 4.x (recommended: current `latest`, smaller and where development happens) or 3.x (more
   examples and model familiarity)?
3. **Dependencies:** approve `effect`; try `@effect/language-service` and `@effect/vitest` in the spike?
4. **Style:** Effect services as classes (fits the one-class-per-file rule) or idiomatic `Layer` + object literal
   (rule change)?

## Owner decisions (2026-12-04)

| Question | Decision |
| --- | --- |
| Trial branch (phase 0) | Skipped. Its checks (TS 7 build, tests, bundle) become the first step of the change itself |
| Scope | Phase 1 (commands through `Schema`) and phase 2 (the async edge of `src/game/`) in one change; networking after it, from its own spec covering both projects |
| Version and packages | `effect` 4.2.0, `@effect/vitest` 4.2.0, and the Effect diagnostics tooling |
| Style | Idiomatic Effect: services are `Context.Service` classes provided by `Layer`s built with `Effect.gen`, whose implementation may be an object literal |

### Findings while building

- **Diagnostics under TypeScript 7.** `@effect/language-service` refuses TS 7 (`TypeScriptFoundIsNot5Or6`) and points
  to `@effect/tsgo`, which supports TS 7.0.2. `@effect/tsgo` was not part of the approved packages, so it is not
  installed; the owner decides whether to swap it in.
- **Where commands are checked.** Every command reaches the world through `World.apply` (the inbox calls it), so the
  schema check sits at the top of `World.apply`: a command that does not decode answers `UnknownCommand`. This
  replaces `hasWholeTileCoordinates`, the `isFacing` check in `apply`, and the shape checks in `ArmyOrders`.
- **Behaviour change.** A command naming an unknown object kind or unit kind is malformed now: it answers
  `UnknownCommand` (it answered `NotBuildable` and `UnknownUnitKind`). `UnknownUnitKind` is removed from the failure
  reasons. `canPlace` with an unknown kind still answers `NotBuildable`.
- **Phase 2 boundaries.** Converted: `WorldLoader` (and its worker as a scoped service), `GameLauncher`,
  `Game.loadMap`, `BackgroundClock`, `main.ts` (provides the layers). Left for a later step: the listener sites in
  `src/input/` and `src/ui/` and GPU disposal, which follow the world's load/replace cycle and work as they are.
- **Enforcement.** `tests/effectRules.test.ts`: no `async`/`await`/`new Promise`/`.then(` anywhere in `src/`;
  `Effect.run*` and `ManagedRuntime` only in `src/main.ts` and `src/game/`. `tests/simPurity.test.ts`: `src/sim/` may
  import only `Schema` from `effect`.
