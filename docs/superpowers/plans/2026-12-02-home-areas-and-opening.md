# Home Areas and the Opening Stage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every game starts with a timed opening in which the player places a Keep, Granary and Stockpile inside a
marked home area; afterwards home buildings stay in the own area and gathering buildings may go anywhere except
another player's area.

**Architecture:** Home areas (circles) are picked from the seed in `MapGenerator.generateLayout` and travel with the
layout. A `World` built with a `MatchSetup` gets a `MatchRules` object that holds the areas and an `Opening`
(countdown, placed buildings, phase) and is consulted by `ObjectLifecycle.canPlace`, cost, refund and `World.apply`.
Render draws the rings; UI shows an opening panel and greys out the build bar.

**Tech Stack:** TypeScript (strict), Vite, three.js, Vitest. All commands run from `game-engine/`.

**Spec:** `docs/superpowers/specs/2026-12-02-home-areas-and-opening-design.md`

## Global Constraints

- `game-engine/AGENTS.md` rules: sim purity (only `Math.floor/sqrt/abs/min/max/imul` in `src/sim/`), layer table, one
  class per file, explicit modifiers and return types, doc comment on every public method, `as const` objects (no
  `enum`), files under ~150 lines, colours in `src/ui/colors.css`, tunables in one frozen config per area.
- New simulation rules are written test-first, with real `World`s.
- Commit prefixes `sim:`, `render:`, `ui:`, `game:`, `docs:`; never add `Co-Authored-By` or any AI attribution.
- No new dependencies.
- Values from the spec: up to **4** slots, local player **slot 0**, area **radius 24**, clear **core radius 8**,
  default opening **1800 ticks** (3 min), gathering kinds = **WoodcutterHut, Quarry, WheatFarm**, opening kinds =
  **Keep, Granary, Stockpile** (one each, free).
- A `World` without a `MatchSetup` behaves as today (no areas, no opening, free placement, raids start at first Keep).

## Review Focus

1. A building whose footprint is half inside the own circle → `OutsideHomeArea` (Task 3 test).
2. A wall line dragged across the own area's border → inside pieces built, outside ones skipped (Task 3 test).
3. Keep placed, then demolished during the opening, then the timer runs out → `'lost'` (Task 4 test).
4. After the opening ends, later ticks never switch to `'lost'`, and a free building demolished later refunds nothing (Task 4 tests).
5. A generated map where the picker finds no area (tiny test map) → the game world falls back to no `MatchSetup` and still plays (Task 5 test).

---

### Task 1: Home area data and the picker

**Files:**
- Create: `src/sim/homeArea.ts` (interface + pure functions), `src/sim/homeAreaConfig.ts`, `src/sim/HomeAreaPicker.ts`
- Test: `tests/homeArea.test.ts`, `tests/HomeAreaPicker.test.ts`

**Interfaces:**
- Produces:
  - `interface HomeArea { readonly slot: number; readonly cx: number; readonly cy: number; readonly radius: number }`
  - `tileInArea(area: HomeArea, tx: number, ty: number): boolean` — `(tx-cx)² + (ty-cy)² ≤ radius²`
  - `tileInCore(area: HomeArea, tx: number, ty: number): boolean` — same with `HOME_AREA_CONFIG.coreRadius`
  - `footprintInside(area: HomeArea, footprint: Footprint): boolean` (every tile), `footprintTouches(area, footprint): boolean` (any tile)
  - `HOME_AREA_CONFIG` frozen: `radius: 24, coreRadius: 8, gridStep: 8, maxSlots: 4, minSpacing: 160, landSharesPercent: [70, 50, 30]` (relaxation order), `coreMaxRange: 0.9` (corner height range over the core; ≤ the 3 × 3 slope limit, so every opening footprint inside the core passes `TooSteep`), `centreJitter: 64`, `seedSalt` (any fixed int).
  - `class HomeAreaPicker { public pick(map: GameMap): HomeArea[] }` — pure, deterministic, ascending slot order.

- [ ] **Step 1: Write failing tests**
  - `homeArea.test.ts`: `tileInArea({slot:0,cx:10,cy:10,radius:2}, 12, 10)` true, `(12, 11)` false; `footprintInside` true for a 2 × 2 at (9, 9), false for a 4 × 4 at (9, 9); `footprintTouches` true for a 4 × 4 at (11, 9).
  - `HomeAreaPicker.test.ts`, on `new MapGenerator().generateLayout({ seed, width: 512, height: 512 }).map` for seeds 1–12 (generate once per seed, reuse):
    - `pick(map)` returns ≥ 1 area, slot 0 first, slots `0..n-1`, `n ≤ 4`, each `radius === 24`;
    - every pair of centres is ≥ 160 tiles apart (Euclidean, integer compare of squares);
    - every core tile of every area is `TileType.Grass`, and the core corner height range ≤ 0.9;
    - `pick` twice on the same map gives equal results.

- [ ] **Step 2: Run** `npx vitest run tests/homeArea.test.ts tests/HomeAreaPicker.test.ts` — expect FAIL (modules missing).

- [ ] **Step 3: Implement.** Picker algorithm:
  - Candidates: centres `(gx, gy)` on multiples of `gridStep` with the whole circle in bounds.
  - A candidate qualifies when every core tile is Grass, the core's corner height range ≤ `coreMaxRange`, and the land
    (not `Water`) share of the circle's tiles is ≥ the current `landSharesPercent` step (integer compare: `land * 100 >= share * total`).
  - Try each land-share step in order; use the first step at which any candidate qualifies; return `[]` if none does.
  - Slot 0: the qualifying candidate with the smallest `d² + floor(hash2(seed ^ seedSalt, gx, gy) * centreJitter²)`, `d` = distance to the map centre; ties by `(gy, gx)` ascending.
  - Next slots: the qualifying candidate whose smallest squared distance to all chosen centres is largest, accepted only when ≥ `minSpacing²`; ties by `(gy, gx)`. Stop at `maxSlots` or when none is accepted.
  - If the seed 1–12 tests fail on flatness, tune `coreMaxRange` / `landSharesPercent` (not the test's 0.9 bound unless also changing it in config, since `coreMaxRange` must stay ≤ 0.9).

- [ ] **Step 4: Run** the two test files — expect PASS. Also `npx vitest run tests/simPurity.test.ts tests/layers.test.ts`.

- [ ] **Step 5: Commit** `sim: home areas picked from the seed on flat grass, far apart`

---

### Task 2: Generation carries the areas and keeps their cores clear

**Files:**
- Modify: `src/sim/MapGenerator.ts` (`MapLayout.homeAreas`, `generateLayout`, `buildWorld(layout, setup?)`), `src/sim/TreePlacer.ts` (`plan(map, seed, homeAreas)`), `src/sim/WildlifePlacer.ts` (`place(world, homeAreas)`), `src/game/WorldGenJob.ts` (`WorldGenResult.homeAreas`), `src/game/WorldAssembler.ts`
- Test: `tests/MapGenerator.test.ts` (or the existing generator test file), `tests/worldChecksum.test.ts`, any tree/wildlife/path tests whose pinned values move

**Interfaces:**
- Consumes: Task 1 `HomeAreaPicker.pick`, `tileInCore`.
- Produces: `MapLayout { map; treeTiles; homeAreas: readonly HomeArea[] }`; `WorldGenResult.homeAreas: readonly HomeArea[]` (plain objects, posted by structured clone, not transferred); `MapGenerator.buildWorld(layout: MapLayout, setup: MatchSetup | null = null): World` (the `setup` parameter is wired in Task 3; in this task accept and ignore it, or add it in Task 3).

- [ ] **Step 1: Write failing tests:** for seeds 1–3 at 512 × 512, `generate()` has no `Tree` object and no animal on any core tile of `layout.homeAreas`; `generateLayout(p).homeAreas` equals `new HomeAreaPicker().pick(map)`.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement:** pick areas after terrain, before `treePlacer.plan`; `plan` skips core tiles; `WildlifePlacer` skips a group centre or member tile in any core; `WorldGenJob.run` and `WorldAssembler.assemble` pass `homeAreas` through.
- [ ] **Step 4: Run** `npm test`. Re-record the golden checksum in `tests/worldChecksum.test.ts` (append to its history comment: "and again when home areas cleared their cores (was 1718736017 before that)"), and update any other pinned tree/wildlife/path values that moved, checking each moved only because of cleared cores. Expect all PASS.
- [ ] **Step 5: Commit** `sim: map generation picks home areas and keeps their cores clear of trees and animals`

---

### Task 3: Match setup, gathering flag and the area placement rule

**Files:**
- Create: `src/sim/MatchSetup.ts` (interface), `src/sim/MatchRules.ts`
- Modify: `src/sim/ObjectKind.ts` (`gathering`), `src/sim/placementRules.ts`, `src/sim/WorldCommand.ts`, `src/sim/ObjectLifecycle.ts`, `src/sim/World.ts`, `src/sim/MapGenerator.ts`, `src/game/BuildController.ts` (`REASON_TEXT` entries, so the `Record` type-checks)
- Test: `tests/homeAreaPlacement.test.ts`

**Interfaces:**
- Consumes: Task 1 `HomeArea`, `footprintInside`, `footprintTouches`.
- Produces:
  - `interface MatchSetup { readonly homeAreas: readonly HomeArea[]; readonly homeSlot: number; readonly openingTicks: number }`
  - `ObjectKindInfo.gathering: boolean` — true only for WoodcutterHut, Quarry, WheatFarm.
  - `PlacementFailure` gains `'OutsideHomeArea' | 'InOtherHomeArea' | 'NotDuringOpening' | 'AlreadyPlaced' | 'GameOver'`.
  - `checkPlacement(map, kind, tx, ty, isFree, kindAt, areaCheck: ((info: ObjectKindInfo, footprint: Footprint) => PlacementFailure | null) | null = null)` — `areaCheck` runs right after `OutOfBounds`.
  - `class MatchRules` (`constructor(setup: MatchSetup | null)`): `public areaFailure(info, footprint): PlacementFailure | null` — home kind not `footprintInside` the `homeSlot` area → `OutsideHomeArea`; gathering kind `footprintTouches` any other slot's area → `InOtherHomeArea`; null setup → always null. Task 4 adds the opening to this class.
  - `new World(map, economy = new Economy(), setup: MatchSetup | null = null)`; `World.homeAreas: readonly HomeArea[]` (`[]` without setup); `World.homeSlot: number` (0).
  - `ObjectFollowers` gains `match: MatchRules`; `ObjectLifecycle.canPlace` passes `match.areaFailure` to `checkPlacement`.
  - `MapGenerator.buildWorld(layout, setup)` passes `setup` to `new World`.
  - `REASON_TEXT`: `OutsideHomeArea: 'build inside your home area'`, `InOtherHomeArea: "too close to another lord's castle"`, `NotDuringOpening: 'raise your castle first'`, `AlreadyPlaced: 'already placed'`, `GameOver: 'the game is over'`.

- [ ] **Step 1: Write failing tests** on a flat all-grass `GameMap` (build heights/tiles arrays directly, like existing placement tests) of 128 × 128, with a setup of areas `{slot 0, cx 30, cy 30, r 24}` and `{slot 1, cx 100, cy 100, r 24}`, `openingTicks: 1800`, and a `World` given enough resources (pass an `Economy` with large start amounts; the opening is ignored in this task — if Task 4 is done first, end the opening by placing the three buildings at the start of each test):
  - Hovel at (29, 29) ok; Hovel at (60, 60) → `OutsideHomeArea`; Hovel whose footprint crosses the circle edge (e.g. (30, 53)) → `OutsideHomeArea`.
  - WoodcutterHut at (60, 60) ok; WoodcutterHut at (99, 99) → `InOtherHomeArea`; at (30, 30) ok.
  - `placeWallLine` from (30, 50) to (30, 60) → ok, `placed` equals the count of tiles with `tileInArea` true, the rest skipped.
  - Without setup: Hovel at (60, 60) ok (unchanged behaviour). `world.homeAreas` is `[]`.
- [ ] **Step 2: Run** `npx vitest run tests/homeAreaPlacement.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run** the test file and `npm test` — expect PASS.
- [ ] **Step 5: Commit** `sim: home buildings stay in the own area, gathering buildings out of other players' areas`

---

### Task 4: The opening stage

**Files:**
- Create: `src/sim/Opening.ts`, `src/sim/matchChecksum.ts`
- Modify: `src/sim/MatchRules.ts`, `src/sim/ObjectLifecycle.ts` (cost, refund, follower calls), `src/sim/World.ts` (`tick`, `apply`, `opening` getter), `src/sim/Army.ts` (raid hold), `src/sim/worldChecksum.ts`
- Test: `tests/Opening.test.ts`, `tests/worldChecksum.test.ts`

**Interfaces:**
- Consumes: Task 3 `MatchRules`, `MatchSetup`.
- Produces:
  - `OPENING_KINDS: readonly ObjectKind[]` = `[Keep, Granary, Stockpile]` (exported from `Opening.ts`, read by UI).
  - `type OpeningPhase = 'opening' | 'playing' | 'lost'`; `OPENING_PHASES` array (for the checksum index).
  - `interface OpeningView { readonly phase: OpeningPhase; readonly ticksLeft: number; readonly placed: readonly boolean[] }` — `placed[i]` for `OPENING_KINDS[i]`.
  - `class Opening` (`constructor(openingTicks: number)`): `view`, `tick(): void`, `kindFailure(kind): PlacementFailure | null`, `added(object)`, `removed(object)`, `isFreeId(id): boolean`, `freeIds(): Iterable<number>` (ascending).
  - `MatchRules` gains: `public get opening(): OpeningView | null`, `placeFailure(kind): PlacementFailure | null` (`'GameOver'` when lost; opening's `kindFailure` while opening), `costOf(kind): ResourceAmounts` (`NO_RESOURCES` for opening kinds while opening), `refunds(object): boolean` (false for free ids), `commandFailure(type: WorldCommand['type']): CommandFailure | null` (lost → `GameOver` for every command; opening → `NotDuringOpening` for `trainUnit`, `orderMove`, `orderAttack`), `added/removed(object)`, `tick()`, `onOpeningEnded(callback: () => void)` or a returned flag — builder's choice.
  - `World.opening: OpeningView | null`.
  - `Army.holdRaids(): void` / `Army.releaseRaids(): void` — while held, a Keep being added does not call `raids.keepBuilt()`; release calls it if a Keep stands. World holds raids at construction when it has a setup and releases when the phase becomes `'playing'`.
  - `feedMatch(hash: number, world: World): number` — feeds `-1` without an opening, else phase index, `ticksLeft`, each `placed` flag as 0/1, the free ids (count then each), then each home area's slot, cx, cy, radius. `worldChecksum` calls it last.

- [ ] **Step 1: Write failing tests** (`Opening.test.ts`, flat 128 × 128 map and the Task 3 setup with `openingTicks: 100`, default `Economy`):
  - Starts `{ phase: 'opening', ticksLeft: 100, placed: [false, false, false] }`.
  - Hovel in the area → `NotDuringOpening`; `placeWallLine` → failure, nothing placed; `trainUnit` → `NotDuringOpening`.
  - Keep, Granary, Stockpile in the area succeed and cost nothing (economy amounts unchanged); a second Keep → `AlreadyPlaced`; Keep outside the area → `OutsideHomeArea`.
  - After the third: phase `'playing'`; `world.raids.ticksToNextWave === 3000`; Hovel now costs its normal price; 500 more ticks keep `'playing'`.
  - Before the third: `world.raids.ticksToNextWave === null` even with a Keep standing.
  - 100 ticks with only Keep and Granary → `'lost'`; then every command returns `GameOver`; `canPlace` returns `GameOver`.
  - Keep placed, demolished (economy unchanged: no refund), 100 ticks → `'lost'`.
  - Demolishing the free Granary after `'playing'` refunds nothing; demolishing a paid Hovel still refunds half.
  - World without setup: `world.opening === null`, Hovel placeable at tick 0.
  - `worldChecksum.test.ts`: two worlds with the same setup and commands have equal checksums; placing the Keep changes the checksum; re-record the golden value if Task 4 changed it (extend the history comment).
- [ ] **Step 2: Run** `npx vitest run tests/Opening.test.ts tests/worldChecksum.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** Order: `World.tick` calls `match.tick()` first. `ObjectLifecycle.canPlace`: `NotBuildable` for unknown/unbuildable kind, then `match.placeFailure(kind)`, then `checkPlacement` with the area check. `placeBuilding` spends `match.costOf(kind)`; `add`/`detach` call `match.added/removed`; `demolish` refunds only when `match.refunds(object)`. `World.apply` checks `match.commandFailure(command.type)` first.
- [ ] **Step 4: Update** `tests/homeAreaPlacement.test.ts`'s world helper to end the opening first by placing Keep at (22, 22), Granary at (27, 22), Stockpile at (22, 27); move any Task 3 placement that now collides. Run the files, then `npm test` — expect PASS.
- [ ] **Step 5: Commit** `sim: timed opening stage: free Keep, Granary and Stockpile, defeat when time runs out, raids wait`

---

### Task 5: Game wiring and UI

**Files:**
- Create: `src/ui/openingText.ts`, `src/ui/OpeningPanel.ts`
- Modify: `src/game/GameConfig.ts` (`openingTicks: 1800`), `src/game/WorldAssembler.ts`, `src/game/StatusDisplay.ts`, `src/game/BuildInput.ts`, `src/ui/BuildBar.ts`, `src/ui/BuildButton.ts`, `src/ui/Hud.ts` or `src/game/GameElements.ts` + `index.html` (panel root), `src/ui/ui.css`, `src/ui/colors.css`
- Test: `tests/openingText.test.ts`, `tests/WorldAssembler.test.ts` (create if absent)

**Interfaces:**
- Consumes: Task 4 `OpeningView`, `OPENING_KINDS`, `World.opening`.
- Produces:
  - `WorldAssembler.assemble(result: WorldGenResult, openingTicks: number): LoadedWorld` — setup `{ homeAreas, homeSlot: 0, openingTicks }` when `homeAreas.length > 0`, else `null`.
  - `openingClockText(ticksLeft: number): string` — `1800 → '3:00'`, `1610 → '2:41'`, `5 → '0:01'` (ceil seconds).
  - `OPENING_TITLE = 'Raise your castle'`, `OPENING_DEFEAT_TEXT = 'Your castle was not raised in time'`.
  - `class OpeningPanel { constructor(root: HTMLElement); update(view: OpeningView | null): void }` — rows "Keep", "Granary", "Stockpile" with a tick when placed, the clock (class `urgent` under 300 ticks); hidden unless `phase === 'opening'`. DOM changes only when text/state changes.
  - `BuildButton.setAllowed(allowed: boolean)` (sets `disabled`, class), `BuildButton.setSuggested(suggested: boolean)`; `BuildBar.setAllowed(opening: OpeningView | null)` — during `'opening'` only `OPENING_KINDS` not yet placed are allowed and suggested, plus demolish; `'lost'` disables all; otherwise all allowed. `BuildInput.showOpening(opening)` forwards and, when the selected tool becomes disallowed, clears it.
  - `StatusDisplay.update`: panel update, build bar update, banner = `OPENING_DEFEAT_TEXT` when phase `'lost'`, else existing `keepFallen` banner.

- [ ] **Step 1: Write failing tests:** `openingClockText` cases above; `WorldAssembler` with a small result whose `homeAreas` is `[]` gives `world.opening === null`, and with one area gives `world.opening.ticksLeft === 1800` when passed 1800.
- [ ] **Step 2: Run** them — expect FAIL.
- [ ] **Step 3: Implement** the interfaces; `GameLauncher` / `Game.loadMap` pass `GAME_CONFIG.openingTicks`. Colours: add `--opening-gold`, `--opening-urgent` (or reuse existing vars) in `colors.css`. Panel at top centre, styled like existing `.panel`s.
- [ ] **Step 4: Run** `npm test` and `npm run build` — expect PASS.
- [ ] **Step 5: Commit** `ui: opening panel, build bar limited to the opening buildings, defeat when time runs out`

---

### Task 6: Rings on the ground and the camera start

**Files:**
- Create: `src/render/HomeAreaLayer.ts`
- Modify: `src/render/WorldView.ts` (add the layer), `src/render/CameraRig.ts` (`focusOn`), `src/game/Game.ts` (`showWorld` focuses the camera)
- Test: `tests/HomeAreaLayer.test.ts`

**Interfaces:**
- Consumes: `World.homeAreas`, `World.homeSlot`, `World.opening`, `groundHeightAt(map, x, z)`.
- Produces:
  - `class HomeAreaLayer` with the same shape as the other world layers (`object: THREE.Group`, `update(world, tickFraction)`, `dispose()`): one ring per area, a flat band ~0.35 tiles wide on radius `r` around `(cx + 0.5, cy + 0.5)`, 128 segments, each vertex at `groundHeightAt + 0.08`; own area gold, others muted red (colours as constants in this file); a very faint fill (optional). Opacity: own ring pulses between 0.7 and 1 during `'opening'` (driven by `performance`-free elapsed time from `update` calls is fine in render), 0.35 otherwise.
  - `CameraRig.focusOn(x: number, z: number): void` — moves the focus there (clamped like `pan`).
  - `Game.showWorld` calls `rig.focusOn(cx + 0.5, cy + 0.5)` of the own area, or the map centre without areas.

- [ ] **Step 1: Write failing tests:** a world with two areas gives a layer with two ring meshes; every ring vertex's distance from the centre is within `[r - 0.4, r + 0.4]` and its `y` equals `groundHeightAt(map, x, z) + 0.08` (± 1e-4); a world without areas gives an empty group; `dispose()` disposes the geometries (spy on `geometry.dispose` is acceptable or check `geometry.attributes` are released — follow the pattern used in existing layer tests).
- [ ] **Step 2: Run** `npx vitest run tests/HomeAreaLayer.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run build` — expect PASS.
- [ ] **Step 5: Commit** `render: home area rings on the ground; the camera starts over the own area`

---

### Task 7: Play it in the browser and run the gate

- [ ] **Step 1:** Start the `game-engine` preview (`.claude/launch.json`), start a game. Check: camera over a gold ring; opening panel with three rows and a 3:00 countdown; only Keep/Granary/Stockpile clickable; a Hovel hotkey does nothing / says "raise your castle first"; a Keep outside the ring is red with "build inside your home area"; placing all three hides the panel, unlocks the bar and starts "Raiders in 5:00"; no console errors. Screenshot.
- [ ] **Step 2:** New map, let the timer run out at 4× speed: defeat banner "Your castle was not raised in time", building refused.
- [ ] **Step 3:** Gate on the committed HEAD: `npm test` and `npm run build`, both green.
- [ ] **Step 4:** Commit any fixes (`game:`/`ui:`/`render:` prefixes).
