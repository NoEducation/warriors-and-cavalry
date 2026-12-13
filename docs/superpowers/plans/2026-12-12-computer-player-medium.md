# The computer player — Implementation Plan (PR 2 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In "Play vs computer", slot 1 is played by a thinking computer: it gets through its opening, builds an
economy, raises an army, defends its home and attacks until a Keep falls. All three levels play, with Medium the
tuned one; Hard's special tricks (economy raids, two-sided attacks, walls) come in PR 3.

**Architecture:** A new `src/ai/` folder (sim-pure, depends only on `src/sim/`). `ComputerPlayer` runs a
`ComputerBrain` on fixed simulation ticks; the brain reads the world through its public read-only views, builds a
`RealmSnapshot`, asks its advisors (opening, economy, army, war) for intentions, and turns them into commands through
the `Builder` and `SiteFinder`. `Game` gives every rival slot a `ComputerPlayer` (via `ComputerSeats`) and calls it
before each tick; commands go through the same `CommandInbox` as the player's. `IdleRival` is removed.

**Tech Stack:** TypeScript (strict), Vitest. No Effect inside `src/ai/` (it runs every tick).

**Spec:** `docs/superpowers/specs/2026-12-12-computer-player-and-levels-design.md` (section "The computer player",
"Testing", order of work step 2). PR 1 (`Level`, `?level=`, the setup screen) is on the base branch.

## Global Constraints

- All paths relative to `game-engine/`; run `npm`/`npx` there. Read `game-engine/AGENTS.md` first.
- `src/ai/` follows the simulation purity rules: no `Math` member but `floor`, `sqrt`, `abs`, `min`, `max`, `imul`;
  no DOM, `Date`, `performance`, `crypto`, `three`, no `effect` import; it imports only from `src/sim/`.
  Randomness only from `mulberry32` / `hash2` (`src/sim/rng.ts`) seeded with the map seed and the slot.
- The computer never changes the world itself: every change is a command submitted through the `CommandInbox` as its
  slot. It never reads another slot's economy, population, training queues or opening, nor any rng state.
- Deterministic: iterate `world.objects()` / `world.units()` in their (ascending id) order; no `Map`/`Set` iteration
  over keys that are not inserted in a fixed order; ratios as whole numbers (tenths), never float comparisons that
  could differ by rounding.
- It keeps no reference to the `World` between calls.
- Enemies come only from `enemiesOf(world, slot)`; no advisor compares slots itself.
- Kebab-case files; one class per file, about 150 lines at most; explicit modifiers and return types; doc comment on
  every public member; no `enum`; no factory functions returning object literals; single quotes, ~120 columns.
- Tunables live in one frozen `AI_CONFIG` (`src/ai/ai-config.ts`).
- No new dependencies. Commits prefixed by area (`ai:`, `game:`, `docs:`), no Co-Authored-By or tool attribution.
- Gate before the PR: `npm test` and `npm run build`, green on the committed HEAD.

## Review Focus

1. A step that can never be placed (no quarry ground anywhere near) must not block the rest: after
   `AI_CONFIG.giveUpTries` failed thinks the step is dropped. Test in Task 3.
2. The computer's Keep destroyed → the match ends (it is out) and the computer stops issuing commands without errors
   (every command answers `GameOver`; it must not loop on them). Test in Task 5.
3. A soldier ordered to attack dies or its target falls → the war planner notices on its next think and re-targets
   or regroups; no command names a dead unit or a fallen building twice in a row. Test in Task 5.
4. "New map" in a computer game → the old `ComputerPlayer` is dropped and a fresh one plays the new world (no memory
   carried over). Test in Task 6.
5. Same seed and level, run twice → identical world checksum after many thousands of ticks. Test in Task 6.

## Rulings already made

- **Barracks count.** The spec's table gives Medium 1 Barracks for a wanted army of 14, but a Barracks gives
  `soldierRoom` 8. The profiles take Barracks Easy 1, Medium 2, Hard 3, so the wanted army fits.
- **Iron.** Spearmen and Archers cost no iron, so no level builds an Iron Mine in this PR.
- **Hard's tricks.** Profiles carry Hard's numbers now; the flags `raidsEconomy`, `twoSided` and `walls` arrive in
  PR 3 with their behaviour.

---

### Task 1: AI groundwork — config, enemies, strength, the realm snapshot

**Files:**
- Create: `src/ai/ai-config.ts`, `src/ai/enemies-of.ts`, `src/ai/strength.ts`, `src/ai/realm-snapshot.ts`
- Modify: `tests/sim-purity.test.ts` (scan `src/ai/` with the same rules), `AGENTS.md` in `game-engine/` (layer row
  for `src/ai/`: "The computer player: brain, advisors, site finding")
- Test: `tests/enemies-of.test.ts`, `tests/strength.test.ts`, `tests/realm-snapshot.test.ts`, `tests/ai-config.test.ts`

**Interfaces (produces):**
```ts
// ai-config.ts
export interface LevelProfile {
  readonly thinkTicks: number;            // easy 30, medium 20, hard 10
  readonly buildsPerThink: number;        // 1, 1, 2
  readonly opening: readonly ObjectKind[]; // see below
  readonly gatherers: Readonly<Record<'woodcutters' | 'farms' | 'quarries', number>>; // caps: easy 2/2/1, medium 4/4/2, hard 5/5/3
  readonly barracks: number;              // 1, 2, 3
  readonly wantedArmy: number;            // 8, 14, 24
  readonly mix: readonly [spearmen: number, archers: number]; // [3,1], [2,1], [1,1]
  readonly firstAttackTick: number;       // 6000, 4200, 3000
  readonly attackMinSoldiers: number;     // 6, 8, 8
  readonly attackMarginTenths: number;    // 15, 12, 10  (own strength ≥ enemy × tenths / 10)
  readonly attackDeadlineTicks: number;   // 3600, 2400, 1800 (since the last attack started)
  readonly homeGuard: number;             // 2, 3, 4
  readonly retreatBelowTenths: number;    // 0 (never), 6, 8
  readonly rebuildsBarracks: boolean;     // false, true, true
}
export const AI_CONFIG: Readonly<{
  levels: Readonly<Record<Level, LevelProfile>>;
  siteTriesPerThink: number;  // 400
  giveUpTries: number;        // 8 thinks without a site → the step is dropped
  rallyDistance: number;      // 10 tiles from the own Keep toward the enemy Keep
  scoutRadius: number;        // 14 tiles: enemy soldiers this close to the attack group count against it
  storageFullTenths: number;  // 9: a resource at ≥ 90 % of capacity asks for storage
}>;
```
Openings: easy `[Keep, Granary, Stockpile, WoodcutterHut, WheatFarm, Hovel]`; medium
`[Keep, Granary, Stockpile, WoodcutterHut, WoodcutterHut, WheatFarm, Quarry, Hovel]`; hard
`[Keep, Granary, Stockpile, WoodcutterHut, WoodcutterHut, WheatFarm, WheatFarm, Quarry, Quarry, Hovel]`.
All frozen deeply.

```ts
// enemies-of.ts — every other playing slot, ascending (teams later narrow this one place)
export function enemiesOf(world: World, slot: number): readonly number[];
// strength.ts — hit points × damage per strike / strikeTicks, summed, as a whole number (floor at the end)
export function unitStrength(unit: UnitView): number;          // uses current hitPoints and UNIT_KINDS[kind]
export function strengthOf(units: Iterable<UnitView>): number;
// realm-snapshot.ts — what one think knows, read once per think
export interface RealmSnapshot {
  readonly slot: number;
  readonly tick: number;
  readonly keep: MapObject | null;               // own lowest-id Keep
  readonly counts: ReadonlyMap<ObjectKind, number>; // own standing buildings per kind
  readonly buildings: readonly MapObject[];      // own, ascending id
  readonly soldiers: readonly UnitView[];        // own living, ascending id
  readonly enemyUnits: readonly UnitView[];      // living units of enemiesOf, plus raiders, ascending id
  readonly enemyBuildings: readonly MapObject[]; // of enemiesOf, ascending id
  readonly enemyKeep: MapObject | null;          // lowest-id Keep of the first enemy that has one
}
export function readRealm(world: World, slot: number): RealmSnapshot;
```

- [ ] **Step 1: Failing tests.** `enemiesOf(warWorld(), 1)` → `[0]`; on `playingWorld()` (raids, both slots playing)
  → slot 0 gets `[1]`. `unitStrength` of a fresh Spearman = `floor(60 * 10 / 10)` = 60; of a fresh Archer =
  `floor(35 * 6 / 15)` = 14; `strengthOf` sums. `readRealm(warWorld(), 1)`: `keep` is slot 1's Keep, `counts.get(Keep)`
  is 1, `enemyKeep` is slot 0's Keep, `soldiers` empty; after `world.spawnUnit(0, Spearman, …)` it is in
  `enemyUnits`. `AI_CONFIG` is frozen down to `levels.medium.opening`; every profile's `wantedArmy ≤ barracks × 8`.
  The purity test fails for a fixture string with `Math.random` in an `src/ai/` path (follow how the test reports
  `src/sim` files; add the `src/ai` directory to its scan).
- [ ] **Step 2: Run** `npx vitest run tests/enemies-of.test.ts tests/strength.test.ts tests/realm-snapshot.test.ts tests/ai-config.test.ts tests/sim-purity.test.ts tests/layers.test.ts` → FAIL.
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run** the same → PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `ai: config, enemies, strength and the realm snapshot`.

### Task 2: The site finder

**Files:**
- Create: `src/ai/site-finder.ts`
- Create: `tests/ai-world.ts` (test helper), `tests/site-finder.test.ts`

**Interfaces:**
- Consumes: `World.canPlace(kind, tx, ty, slot)`, `World.map.tileAt`, `World.objectAt`, `OBJECT_KINDS`, `HomeArea`.
- Produces:
  ```ts
  /** Where the search for a kind starts and what ground it wants. */
  export class SiteFinder {
    public constructor(slot: number, seed: number);
    /** A tile where `kind` may be placed for the slot, searching on from where the last search for `kind` stopped;
     *  null when this think's budget (`AI_CONFIG.siteTriesPerThink` canPlace calls, shared by all kinds) ran out
     *  or every ring up to the search radius was tried (then `exhausted(kind)` is true). */
    public find(world: World, kind: ObjectKind, snapshot: RealmSnapshot): TileCoord | null;
    public exhausted(kind: ObjectKind): boolean;
    /** Starts a new think's budget; call once at the start of every think. */
    public newThink(): void;
    /** Forgets the search state for `kind` (after a placement, so the next search starts near the centre again). */
    public reset(kind: ObjectKind): void;
  }
  ```
  Search centres: home kinds (Keep before one stands, Granary, Stockpile, Hovel, Barracks) ring out from the Keep's
  centre, or the home area's centre before the Keep stands, out to the home area radius. Woodcutter huts: ring out from
  the Keep and accept only tiles where a Tree stands within 4 tiles of the footprint (so production's 8-tile radius
  holds for a long time). Quarry / Iron Mine: ring out from the Keep to `2 × radius` and accept only footprints whose
  ground is right (canPlace checks it; skip a tile quickly when `tileAt` is not the kind's ground). Wheat farm: rings
  from the Keep out to `1.5 × radius`. Rings are walked in the same fixed order as `IdleRival.placeNearCentre`
  (ring by ring, row by row); the seed only picks which of the four quadrants each ring starts in
  (`floor(hash2(seed, slot, ring) * 4)`), so two computers do not look identical.
- `tests/ai-world.ts`: `aiWorld(): World` — `flatMatchMap()` as in `tests/match-world.ts` with `warSetup()`, plus,
  for slot 1 (home at (100, 100), radius 24): a band of trees spawned at tx 84..90, ty 112..118 (every other tile),
  quarry ground tiles at tx 112..117, ty 84..89, and iron ore at tx 80..83, ty 80..83 (set in the tiles array before
  the `GameMap` is made). Slot 0's opening done as `warWorld()` does; slot 1's not.

- [ ] **Step 1: Failing tests** (`tests/site-finder.test.ts`, on `aiWorld()`):
  - the first Keep site for slot 1 is inside its home area and `canPlace(Keep, …, 1).ok`;
  - after the Keep is placed there, a Woodcutter hut site has a Tree within 4 tiles of its footprint;
  - a Quarry site's footprint lies within tx 112..117, ty 84..89;
  - with `siteTriesPerThink` exhausted mid-search, `find` returns null and the next think continues (a second call
    after `newThink()` returns a site), never re-trying the tiles already tried;
  - on a world with no quarry ground, `find(Quarry)` eventually returns null with `exhausted(Quarry) === true`;
  - the same seed gives the same sites; another seed may start a ring in another quadrant.
- [ ] **Step 2: Run** `npx vitest run tests/site-finder.test.ts` → FAIL.
- [ ] **Step 3: Implement** `SiteFinder`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `ai: site finder searching rings from the Keep, resumable across thinks`.

### Task 3: The brain's economy — opening, builder, economy advisor, the player

**Files:**
- Create: `src/ai/builder.ts`, `src/ai/opening-advisor.ts`, `src/ai/economy-advisor.ts`, `src/ai/computer-brain.ts`,
  `src/ai/computer-player.ts`
- Test: `tests/computer-economy.test.ts`, `tests/computer-player.test.ts`

**Interfaces:**
- Consumes: Task 1 and 2.
- Produces:
  ```ts
  /** A building the brain wants, in priority order; `reason` only for tests and debugging. */
  export interface BuildRequest { readonly kind: ObjectKind; readonly reason: 'opening' | 'economy' | 'army' }
  export class OpeningAdvisor { /** The first opening step whose kind the slot owns fewer of than the list asks
     (counting repeats), skipping dropped steps; null when done. */
     public next(snapshot: RealmSnapshot, dropped: ReadonlySet<number>): { step: number; kind: ObjectKind } | null }
  export class EconomyAdvisor { /** After the opening: the gathering, housing or storage building wanted now, or null. */
     public wants(snapshot: RealmSnapshot, economy: EconomyView, population: PopulationSummary, profile: LevelProfile): ObjectKind | null }
  export class Builder { public constructor(finder: SiteFinder);
     /** Commands placing `requests` in order, at most `profile.buildsPerThink`, only those the economy can afford
      *  now (a request it cannot afford stops the list: no skipping ahead to cheaper ones). Counts failed thinks per
      *  request key and reports keys to drop after `AI_CONFIG.giveUpTries`. */
     public place(world: World, snapshot: RealmSnapshot, requests: readonly BuildRequest[], economy: EconomyView, profile: LevelProfile): readonly WorldCommand[] }
  export class ComputerBrain { public constructor(slot: number, profile: LevelProfile, seed: number);
     /** One think: the commands to submit now, in order. */
     public think(world: World): readonly WorldCommand[] }
  export class ComputerPlayer { public constructor(slot: number, profile: LevelProfile, seed: number);
     public readonly slot: number;
     /** Call before every `world.tick()`: on its think ticks (`tickCount % thinkTicks === slot % thinkTicks`) asks the
      *  brain and submits each command through `inbox` as its slot. Does nothing once the slot is out or the match
      *  has ended. */
     public beforeTick(world: World, inbox: CommandInbox): void }
  ```
- Economy rule (exact): after the opening, in this order, the first that applies:
  1. a storage building when a resource is at ≥ `storageFullTenths`/10 of its capacity (Granary for Food, else
     Stockpile), at most one storage request per think;
  2. a Hovel when `population.count ≥ population.housing` and the slot owns more job buildings (woodcutters, farms,
     quarries, mines, Barracks) than `population.housing`;
  3. the gatherer of the scarcest of Wood, Stone, Food — scarcest = lowest `amount × 10 / capacity`, ties in
     `RESOURCE_KINDS` order — when below its cap in `profile.gatherers`; the next scarcest if at cap;
  4. null.
  The brain's request list per think: the opening's next step (while the opening list has steps left), then the army
  advisor's requests (Task 4), then the economy advisor's.
- Destroyed buildings are rebuilt by these same rules (counts drop, so they are wanted again).

- [ ] **Step 1: Failing tests** on `aiWorld()` with a `ComputerPlayer(1, AI_CONFIG.levels.medium, seed)` and a
  `LocalInbox`, ticking with a helper `runWithComputers(world, inbox, players, ticks)` (in `tests/ai-world.ts`:
  `player.beforeTick` for each player, then `world.tick()`):
  - slot 1's opening phase is `playing` well before `openingTicks` (1800);
  - by tick 3000 it owns ≥ 2 Woodcutter huts, ≥ 1 Wheat farm, 1 Quarry and ≥ 1 Hovel;
  - a demolished (by test: `world.apply({type:'demolish', …}, 1)`) Woodcutter hut is rebuilt within 600 ticks;
  - on `aiWorld()` with the quarry ground removed, the opening still ends and the Hovel after the Quarry step gets
    built (the Quarry step is dropped);
  - `beforeTick` submits nothing on ticks that are not its think ticks (spy inbox);
  - once slot 1 is out (`world.outcome.out` includes 1), `beforeTick` submits nothing.
- [ ] **Step 2: Run** `npx vitest run tests/computer-economy.test.ts tests/computer-player.test.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS; `npx vitest run tests/sim-purity.test.ts tests/layers.test.ts` → PASS.
- [ ] **Step 5: Commit** `ai: the computer builds its opening and economy`.

### Task 4: The army advisor — Barracks, training, defence

**Files:**
- Create: `src/ai/army-advisor.ts`
- Modify: `src/ai/computer-brain.ts`
- Test: `tests/computer-army.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export class ArmyAdvisor {
    /** Barracks wanted now: one when the slot owns fewer than `profile.barracks`, has ≥ 2 Woodcutter huts and ≥ 1
     *  Wheat farm and its opening is done (and, with `rebuildsBarracks` false, only while it has never lost one). */
    public buildRequests(snapshot: RealmSnapshot, profile: LevelProfile): readonly BuildRequest[];
    /** `trainUnit` commands: while soldiers + queued < min(wantedArmy, room) and the economy affords one, the kind
     *  that keeps Spearmen : Archers closest to `profile.mix` (Spearman on a tie), at the Barracks with the shortest
     *  queue (lowest id on a tie), queues below `COMBAT_CONFIG.queueLimit`; at most one per Barracks per think. */
    public train(world: World, snapshot: RealmSnapshot, economy: EconomyView, profile: LevelProfile): readonly WorldCommand[];
    /** `orderAttack` commands sending idle home soldiers (not in the war planner's attack group) at the nearest enemy
     *  unit inside the slot's home area; none when no enemy is inside. */
    public defend(snapshot: RealmSnapshot, area: HomeArea, busy: ReadonlySet<number>): readonly WorldCommand[];
  }
  ```
  Queued counts come from `world.trainingQueue(id)` of the slot's **own** Barracks only.

- [ ] **Step 1: Failing tests** on `aiWorld()`, Medium: by tick 6000 slot 1 owns 2 Barracks and ≥ 6 soldiers, with
  Spearmen ≥ Archers; never more soldiers + queued than `wantedArmy`; an enemy Spearman spawned (`spawnUnit(0, …)`)
  inside slot 1's home area is attacked (some slot-1 soldier's `target.id` is it) within 2 thinks; Easy
  (`rebuildsBarracks: false`) does not rebuild a demolished Barracks, Medium does within 900 ticks.
- [ ] **Step 2: Run** `npx vitest run tests/computer-army.test.ts` → FAIL.
- [ ] **Step 3: Implement** and wire into `ComputerBrain` (army build requests after the opening step; `train` and
  `defend` commands after placements).
- [ ] **Step 4: Run** → PASS, plus Task 3's tests still PASS.
- [ ] **Step 5: Commit** `ai: the computer trains an army and defends its home`.

### Task 5: The war planner — when, where, and pulling back

**Files:**
- Create: `src/ai/war-planner.ts`, `src/ai/rally-point.ts`
- Modify: `src/ai/computer-brain.ts`
- Test: `tests/computer-war.test.ts`

**Interfaces:**
- Produces:
  ```ts
  /** The walkable ground tile `AI_CONFIG.rallyDistance` tiles from the own Keep's centre toward the enemy Keep (the
   *  first `WalkClass.Ground` tile ring by ring around that point); null without both Keeps. */
  export function rallyPoint(world: World, snapshot: RealmSnapshot): TileCoord | null;
  export class WarPlanner {
    /** The ids of soldiers in the current attack group (empty between attacks). */
    public get group(): ReadonlySet<number>;
    public plan(world: World, snapshot: RealmSnapshot, profile: LevelProfile): readonly WorldCommand[];
  }
  ```
  States: `gathering` → `attacking` → (`retreating` →) `gathering`.
  - **Gathering**: soldiers beyond `homeGuard` (highest ids go; the guard is the lowest ids) are moved to the rally
    point (`orderMove`, only those not already there or moving there). Start an attack when `tick ≥ firstAttackTick`
    and the gathered count ≥ `attackMinSoldiers` and `strength(gathered) × 10 ≥ strength(all enemy soldiers) ×
    attackMarginTenths`; or when `tick − lastAttackTick ≥ attackDeadlineTicks` with at least `attackMinSoldiers / 2`
    gathered (never stalls).
  - **Attacking**: the group gets `orderAttack` on its target: the enemy building nearest the group's centre (walls,
    gates and stairs only when nothing else is left within 30 tiles), else the enemy Keep. Re-target only when the
    target fell or the group's members changed; drop dead ids from the group. Enemy units met on the way are fought by
    the soldiers' own brain (no extra orders).
  - **Retreating** (skipped when `retreatBelowTenths` is 0): when `strength(group) × 10 < strength(enemy soldiers
    within scoutRadius of the group centre) × retreatBelowTenths`, `orderMove` the group to the rally point and go to
    `gathering`, `lastAttackTick` kept.
  - **Called home**: when the own Keep's hit points are below max and an enemy unit is within the home area, the
    group is ordered (`orderAttack`) at the nearest such enemy and the state becomes `gathering`.
  - When the slot is out or the match ended: no commands.

- [ ] **Step 1: Failing tests** on `aiWorld()`, Medium vs an idle slot 0 (slot 0 has its opening buildings only):
  - by tick 9000 at least one slot-1 soldier has an `attack` order whose target is a slot-0 building;
  - with 8 slot-0 Spearmen spawned next to slot 0's Keep, the attack waits (not started at tick 4200) until strength
    allows, or the deadline passes;
  - a group losing badly (spawn 10 slot-0 Spearmen at the group) is moved back to the rally point (Medium);
  - when the targeted building is demolished, the next think orders a new target; no command repeats a dead unit id;
  - after the match ends (slot 0 demolishes its own Keep, which `aiWorld()` allows since slot 0's opening is done;
    see `tests/match-outcome.test.ts`), slot 1 issues no further commands; likewise after slot 1 demolishes its own
    Keep once its opening is over (slot 1 out).
- [ ] **Step 2: Run** `npx vitest run tests/computer-war.test.ts` → FAIL.
- [ ] **Step 3: Implement** and wire into `ComputerBrain` (war commands last; `defend` skips `group` members).
- [ ] **Step 4: Run** → PASS; Tasks 3–4 tests still PASS.
- [ ] **Step 5: Commit** `ai: the computer gathers, attacks and pulls back`.

### Task 6: Playing it in the game

**Files:**
- Create: `src/game/computer-seats.ts`
- Modify: `src/game/game.ts`, `src/game/game-launcher.ts`
- Delete: `src/game/idle-rival.ts`, `tests/idle-rival.test.ts`
- Test: `tests/computer-seats.test.ts`, `tests/computer-match.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export class ComputerSeats {
    /** A `ComputerPlayer` at `level`'s profile for every playing slot but the home slot, in a war match that is not
     *  online; none otherwise. Seeded with `world.map.seed`. */
    public constructor(world: World, level: Level, online: boolean);
    public get players(): readonly ComputerPlayer[];
    /** Call before every `world.tick()`. */
    public beforeTick(world: World, inbox: CommandInbox): void;
  }
  ```
  `Game` gains a constructor parameter `computerLevel: Level` (after `texts`; `OnlineMatch` passes `'medium'`, unused
  online). It holds `seats: ComputerSeats`, made in the constructor and again in `loadMap`'s show callback (replacing
  the `rival.build` calls), and calls `seats.beforeTick(this.world, this.inbox)` before each `this.world.tick()` in
  `advance` (not in the lockstep branch). `GameLauncher` passes `this.level`.

- [ ] **Step 1: Failing tests**: `ComputerSeats` on `warWorld()` with home slot 0 → one player for slot 1; on
  `playingWorld()` (raids) → none; with `online: true` → none; Easy level → the player's think cadence is 30.
  `tests/computer-match.test.ts`:
  - **determinism**: two `aiWorld()` runs with `ComputerSeats('medium')` for 6000 ticks → equal `worldChecksum`
    (use the existing checksum function the self-test uses);
  - **a fresh brain after New map**: a new `ComputerSeats` on a second world does not issue the first world's
    pending commands (its first think on the new world names only ids of that world);
  - **headless, opt-in** (`describe.runIf(process.env.AI_MATCHES)`): on generated seeds 1, 4 and 9 (512 map,
    `WorldAssembler().assemble(result, GAME_CONFIG.openingTicks, 'computer', 0, 'medium')`), slot 0 played by a
    second `ComputerPlayer` at Easy, slot 1 at Medium; within 36000 ticks the match ends; report the winner per seed
    in the test output; assert Medium wins at least 2 of 3.
  - **think budget**: one Medium think on the generated seed-1 world after 6000 ticks takes under 8 ms on average
    over 50 thinks (`performance.now` is allowed in tests).
- [ ] **Step 2: Run** `npx vitest run tests/computer-seats.test.ts tests/computer-match.test.ts` → FAIL.
- [ ] **Step 3: Implement**; remove `IdleRival` and its test; update the `src/ai/` row in `game-engine/AGENTS.md` if
  Task 1 did not.
- [ ] **Step 4: Run** the two tests, then `npm test`, `npx tsc --noEmit`; run the headless file once with
  `AI_MATCHES=1 npx vitest run tests/computer-match.test.ts` and keep its output for the PR.
- [ ] **Step 5: Commit** `game: the computer player plays slot 1; the idle rival goes`.

### Task 7: See it play, run the gate, open the PR

- [ ] **Step 1:** In the browser pane (`warriors-and-cavalry` preview), start "Play vs computer" at Medium on seed
  4242, run at the fastest speed, and check via `__debug.world`: slot 1's buildings grow past the opening, it trains
  soldiers, and its first attack reaches slot 0's buildings; take screenshots of its castle and of an attack.
- [ ] **Step 2:** Gate on the committed HEAD: `npm test`, `npm run build`.
- [ ] **Step 3:** Open the PR with the `pr-description` skill, based on `claude/computer-player` until PR 1 is merged
  (then on `main`).
