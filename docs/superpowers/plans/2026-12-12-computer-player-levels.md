# Easy and Hard Computer Players Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Easy and Hard clearly different from Medium: Easy rebuilds slowly; Hard raids exposed economy first,
attacks from two sides, rings its Keep with walls, a Gate and two Towers, and posts Archers on the towers. Prove with
whole matches that Hard beats Easy.

**Architecture:** Everything stays in `src/ai/` (the brain from PR 2) and acts only through commands. Each new
behaviour is a profile switch in the frozen `AI_CONFIG` plus a small class: `LossMemory` (rebuild pacing),
`war-target.ts` (economy raids), `FlankPlan` (two-sided attacks), `WallRing` + `CastleAdvisor` (walls and tower
archers). `computer-brain.ts` is first split so it stays under ~150 lines.

**Tech Stack:** TypeScript strict, Vitest; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-12-computer-player-and-levels-design.md` (stage 3 of "Suggested order of
work"; the profile table and Testing section). Builds on PR 2's plan `2026-12-12-computer-player-medium.md`.

## Global Constraints

- `src/ai/` follows the simulation purity rules: no `Math` member but `floor`, `sqrt`, `abs`, `min`, `max`, `imul`; no
  DOM, `Date`, `performance`, `crypto`, `three`, no `effect` import; imports only from `src/sim/`. Randomness only
  from `mulberry32` / `hash2` seeded with the map seed and the slot.
- The computer never changes the world itself: every change is a command submitted through the inbox as its slot. It
  never reads another slot's economy, population, training queues or opening, nor any rng state. No cheating: no free
  or extra resources, no building outside its area.
- Deterministic: iterate `world.objects()` / `world.units()` in ascending id order; no Map/Set iteration over keys not
  inserted in a fixed order; ratios as whole numbers (tenths).
- It keeps no reference to the `World` between thinks. Enemies come only from `enemiesOf(world, slot)`.
- Kebab-case files; one class per file, about 150 lines at most; explicit modifiers and return types; a doc comment on
  every public member; no `enum`; no factory functions returning object literals; single quotes, ~120 columns.
- Tunables live in the one frozen `AI_CONFIG` (`src/ai/ai-config.ts`).
- Medium plays exactly as in PR 2 unless a task says otherwise: every new switch is off for Medium.
- No new dependencies. Commits prefixed by area (`ai:`, `game:`, `docs:`), no `Co-Authored-By` or tool attribution.
- No new player-facing text is planned. If any appears, it gets English and Polish entries in `src/i18n/`.

## Review Focus

1. **A wall ring traps its own side.** The ring must leave the Gate as a way out: peasants still reach trees and
   farms outside, and soldiers still march out to attack. (Task 4 test: a soldier inside walks to a tile outside.)
2. **Walls starve the economy.** Buildings must not be placed on the reserved ring tiles, and the ring must not stop
   the site finder from placing huts and farms outside it. (Task 4 test: economy buildings keep growing after the
   ring stands.)
3. **A flank point nobody can reach** (water, cliffs). The flank must not wait forever: after `flankWaitTicks` it
   attacks from where it stands. (Task 3 test with an unreachable flank point.)
4. **A cramped or steep home** where no ring fits. The wall plan is dropped after its tries and never stalls
   building or training. (Task 4 test on a crowded home.)
5. **Easy's slow rebuild must not stall the opening.** Losing a building during the opening is the only case where
   the delay could block other steps; the delay holds only the lost kind. (Task 1 test: other steps go on.)

---

### Task 1: Split the brain, and rebuild at the level's pace

**Files:**
- Create: `src/ai/drop-book.ts`, `src/ai/loss-memory.ts`
- Modify: `src/ai/computer-brain.ts`, `src/ai/ai-config.ts`
- Test: `tests/loss-memory.test.ts`, `tests/computer-economy.test.ts`, `tests/ai-config.test.ts`

**Interfaces:**
- Produces: `DropBook`, the drop bookkeeping moved out of `ComputerBrain` (`droppedSteps`, `droppedKinds`, `drops`,
  `impossible`, `noteDrops`, `retryDue`, `possible`), with the same behaviour. `ComputerBrain` uses it and ends at
  ≤ 150 lines.
- Produces: `LevelProfile.rebuildDelayTicks` (easy 1200, medium 0, hard 0).
- Produces: `LossMemory` with `look(snapshot: RealmSnapshot): void` (once per think) and
  `held(kind: ObjectKind, tick: number, delay: number): boolean`.
  - It remembers, per kind, the most ever standing and the tick its count last fell below that most.
  - `held` is true while fewer stand than the most and fewer than `delay` ticks have passed since the fall.
- The brain filters every build request (opening, army, economy) through `held`.

- [ ] **Step 1: Write the failing tests**
  - `loss-memory.test.ts`: a count of 3 falls to 2 at tick 1000, so `held` is true at 1000+1199 and false at
    1000+1200; with no fall, `held` is never true; with delay 0, `held` is never true.
  - `computer-economy.test.ts`:
    - Easy: after a Woodcutter hut is demolished (after the opening), no new hut is placed for 1200 ticks, then one
      is placed within 1200 + 400.
    - Hard: a demolished Woodcutter hut is placed again within 100 ticks.
    - Easy: while a lost hut is held, the other wanted buildings are still placed (Review Focus 5).
  - `ai-config.test.ts`: `rebuildDelayTicks` is easy > medium = hard = 0.
- [ ] **Step 2: Run them and see them fail.** `npx vitest run tests/loss-memory.test.ts tests/computer-economy.test.ts tests/ai-config.test.ts`
- [ ] **Step 3: Implement.** First move the drop bookkeeping into `DropBook` with no change in behaviour (all
  `tests/computer-*.test.ts` stay green), then add `LossMemory` and the filter.
- [ ] **Step 4: Run them and see them pass,** plus every `tests/computer-*.test.ts` and `tests/sim-purity.test.ts`.
- [ ] **Step 5: Commit** `ai: Easy rebuilds what it lost slowly, Hard at once`

### Task 2: Hard raids exposed economy first

**Files:**
- Modify: `src/ai/war-target.ts`, `src/ai/war-planner.ts`, `src/ai/ai-config.ts`
- Test: `tests/war-target.test.ts` (create), `tests/computer-war.test.ts`

**Interfaces:**
- Produces: `LevelProfile.raidsEconomy` (easy false, medium false, hard true) and `AI_CONFIG.exposedRadius` (6).
- Produces: `attackTarget(world, snapshot, centre, raidsEconomy: boolean): number | null`.
  - With `raidsEconomy`, it first picks the nearest standing enemy gathering building (`OBJECT_KINDS[kind].gathering`)
    that has no enemy Wall, Gate or Tower within `exposedRadius` tiles (max of |dx|, |dy|) of its footprint. Ties go
    to the lowest id.
  - Without one, or without `raidsEconomy`, it falls back to today's rule unchanged.
- The planner passes `profile.raidsEconomy`. Re-targeting after a target falls works as before.

- [ ] **Step 1: Write the failing tests.**
  - `war-target.test.ts` on a war world, with an enemy farm and hut far from the group and an enemy Hovel near it:
    - Hard's target is the farm or hut (the nearer of the two).
    - Medium's target is the Hovel.
    - A hut with an enemy Wall 3 tiles from it is passed over for an unwalled farm.
    - With no exposed gatherers, Hard falls back to the Hovel.
  - `computer-war.test.ts`: Hard against an idle slot 0 that owns a woodcutter hut and a farm outside its walls
    first damages a gathering building (its hit points drop below max) before any other slot-0 building.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run and see them pass,** plus every `tests/computer-*.test.ts`.
- [ ] **Step 5: Commit** `ai: Hard strikes exposed farms, huts and quarries first`

### Task 3: Hard attacks from two sides

**Files:**
- Create: `src/ai/flank-plan.ts`
- Modify: `src/ai/war-planner.ts`, `src/ai/ai-config.ts`, `src/ai/rally-point.ts` (export the walkable-tile ring
  search for reuse, if needed)
- Test: `tests/flank-plan.test.ts`, `tests/computer-war.test.ts`

**Interfaces:**
- Produces: `LevelProfile.flanks` (easy false, medium false, hard true); `AI_CONFIG.flankDistance` (12) and
  `AI_CONFIG.flankWaitTicks` (300).
- Produces: `FlankPlan`, plain data, created by the planner when an attack starts with `flanks` on and at least
  `attackMinSoldiers` gathered (a smaller group, sent by the deadline, attacks as one).
  - `split(gathered: readonly UnitView[]): { main: number[]; flank: number[] }` gives alternating ids, so the main
    group gets the lowest id.
  - `flankPoint(world, snapshot): TileCoord | null` is the first walkable ground tile, ring by ring, around the point
    `flankDistance` tiles from the enemy Keep's centre, perpendicular to the line from the own Keep to the enemy Keep
    (the left-hand side, as seen from the own Keep).
  - `commands(world, snapshot, tick): WorldCommand[]`:
    - While waiting, it moves flank members still away from the point.
    - Once every living flank member stands within `rallyRadius` of the point, or `flankWaitTicks` have passed, it
      sends them at `attackTarget(...)` taken from the flank's centre, then reports done.
- The planner leaves flank members out of its re-send to the main target while the flank is waiting. Retreat and
  recall apply to the whole group.

- [ ] **Step 1: Write the failing tests.**
  - `flank-plan.test.ts`:
    - `split` alternates ids.
    - The flank point lies about `flankDistance` tiles from the enemy Keep, on the left side.
    - With the flank point in water (an unreachable area of a test map), the flank attacks after `flankWaitTicks`
      (Review Focus 3).
  - `computer-war.test.ts`:
    - When Hard starts an attack, the first commands send one half at a building and move the other half to a point
      at least 8 tiles from the main group's path.
    - Within `flankWaitTicks` + 600 ticks, both halves have attack orders on slot-0 buildings.
    - Medium's attack is still one group.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** Keep `war-planner.ts` at 150 lines or less, moving code into `flank-plan.ts`.
- [ ] **Step 4: Run and see them pass,** plus every `tests/computer-*.test.ts`.
- [ ] **Step 5: Commit** `ai: Hard splits its attack and strikes from two sides`

### Task 4: Hard rings its Keep with walls, a Gate and two Towers

**Files:**
- Create: `src/ai/wall-ring.ts` (the shape), `src/ai/castle-advisor.ts` (when and in which order to build it)
- Modify: `src/ai/computer-brain.ts`, `src/ai/site-finder.ts` (avoid reserved tiles), `src/ai/ai-config.ts`
- Test: `tests/wall-ring.test.ts`, `tests/computer-castle.test.ts`

**Interfaces:**
- Produces: `LevelProfile.walls` (easy false, medium false, hard true); `AI_CONFIG.wallMargins` (`[2, 3, 4, 5, 6]`)
  and `AI_CONFIG.wallAttempts` (2).
- Produces: `WallRing` (plain data: `x0, y0, x1, y1` inclusive perimeter, `gate: TileCoord`,
  `towers: readonly TileCoord[]` as footprint corners), built by
  `WallRing.around(world, snapshot): WallRing | null`.
  - The box is the bounding box of the own Keep, Granaries and Stockpiles, grown by the first margin in `wallMargins`
    for which every perimeter tile either passes `world.canPlace(ObjectKind.Wall, tx, ty, slot)` or already holds an
    own Wall, Gate or Tower. Null when no margin fits.
  - The enemy-facing side is the side whose outward direction best matches the direction to the enemy Keep (ties:
    the lower side index, in the order north, east, south, west).
  - The Gate is the middle tile of that side.
  - The two Towers are 2×2, one at each end of that side. Each covers its corner tile and lies outside the box.
  - `tiles(): TileCoord[]` lists the perimeter. `holds(tx, ty): boolean` says whether a tile is on the ring or under
    a tower.
- Produces: `CastleAdvisor` with
  `commands(world, snapshot, economy, profile, tick): WorldCommand[]` and `reserved(): WallRing | null`.
  - It starts once the opening phase is over, at least one Barracks stands, and soldiers ≥ `attackMinSoldiers`.
  - One step per think, in this order:
    - the first Tower, then the second Tower, then the Gate (`placeBuilding`, when affordable);
    - then the sides, each a `placeWallLine` from corner to corner. A side is repeated on later thinks until every
      tile of it holds an own castle piece (a line paid only in part continues).
  - A think in which the next step fails a rule other than cost counts as a failed try. After `AI_CONFIG.giveUpTries`
    failed tries, the plan is dropped. It is tried again with a new `WallRing.around` after
    `AI_CONFIG.dropRetryTicks`, at most `wallAttempts` times in all. After that it never builds walls again.
  - A finished ring is rebuilt piece by piece if pieces are lost.
- The site finder rejects a footprint that touches a tile `reserved()?.holds(...)` (the brain passes it in).
- The brain asks the castle advisor after placements and before training. A think that placed a castle piece also
  skips training, as building placements do today.

- [ ] **Step 1: Write the failing tests.**
  - `wall-ring.test.ts` on a flat war world:
    - The ring encloses the Keep, Granary and Stockpile.
    - The Gate is on the side facing slot 0's Keep.
    - The Towers sit at both ends of that side.
    - A ring is null when an own building fills every margin's perimeter (Review Focus 4).
    - The same world gives the same ring (determinism).
  - `computer-castle.test.ts`, Hard on `aiWorld()`:
    - By tick 12000, every ring tile holds an own Wall, Gate or Tower, and there are 2 Towers and 1 Gate.
    - After the ring stands, an own soldier inside ordered to a tile 10 tiles outside the ring reaches it
      (Review Focus 1).
    - The slot's gathering buildings keep growing in number after the ring stands, and none stand on ring tiles
      (Review Focus 2).
    - Medium and Easy never submit `placeWallLine`, nor a Gate or Tower.
    - On a home crowded with test-placed Hovels, no ring is found. The plan is dropped, training and building go on,
      and no castle command is sent after `wallAttempts` drops.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.** If the 12000-tick ring is not reachable under the game's real stone income, report the
  observed tick, and the stone at the time, rather than weakening the test silently.
- [ ] **Step 4: Run and see them pass,** plus every `tests/computer-*.test.ts` and `tests/site-finder.test.ts`.
- [ ] **Step 5: Commit** `ai: Hard rings its Keep with walls, a Gate and two Towers`

### Task 5: Archers on the towers

**Files:**
- Modify: `src/ai/castle-advisor.ts` (or a new `src/ai/tower-watch.ts` if the advisor would pass ~150 lines),
  `src/ai/war-planner.ts`, `src/ai/army-advisor.ts`, `src/ai/ai-config.ts`
- Test: `tests/computer-castle.test.ts`

**Interfaces:**
- Produces: `AI_CONFIG.towerArchers` (2 per tower).
- For each own Tower standing, up to `towerArchers` Archers are kept on it.
  - They are idle Archers outside the attack group, lowest ids first, ordered with `orderMove` to a tile of the
    tower's footprint.
  - Their ids are a `posted` set the advisor exposes.
  - A posted archer who died, or left its tower, is replaced on a later think. A posted archer is ordered again only
    when it is off its tower and idle.
- The war planner leaves `posted` out of its free soldiers. `ArmyAdvisor.defend` treats `posted` as busy, so tower
  archers stay up and shoot from height.

- [ ] **Step 1: Write the failing tests** in `computer-castle.test.ts`.
  - Hard: once both Towers stand and the slot has ≥ 4 Archers, 2 Archers stand on each tower's footprint within 600
    ticks and stay there while an attack group marches out.
  - A posted archer that is killed is replaced.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run and see them pass,** plus every `tests/computer-*.test.ts`.
- [ ] **Step 5: Commit** `ai: Hard posts archers on its towers`

### Task 6: Every level proven, and Hard beats Easy

**Files:**
- Test: `tests/computer-levels.test.ts` (create), `tests/computer-match.test.ts`
- Modify (tuning only, if a test needs it): `src/ai/ai-config.ts`

**Interfaces:**
- Consumes: everything above. Produces no new code interfaces.

- [ ] **Step 1: Write the tests.**
  - `computer-levels.test.ts`, for each level on `aiWorld()` with an idle slot 0, in the default suite:
    - the opening is done by tick 1800;
    - it has ≥ 1 Barracks and ≥ 4 soldiers by tick 6000 (Easy by tick 7000);
    - its soldiers damage a slot-0 building by the level's `firstAttackTick` + `attackDeadlineTicks` + 1800;
    - two runs give the same `worldChecksum`.
  - `computer-match.test.ts`, opt-in `AI_MATCHES` block:
    - Hard (slot 1) beats Easy (slot 0) on each of the seeds 1, 4 and 9 within 36000 ticks.
    - The existing Medium-beats-Easy test stays.
    - Log (do not assert) Hard against Medium on the same seeds.
    - The think-time test also covers Hard, under 8 ms on average.
- [ ] **Step 2: Run them.** `npx vitest run tests/computer-levels.test.ts`, and in bash
  `AI_MATCHES=1 npx vitest run tests/computer-match.test.ts`.
- [ ] **Step 3: Tune if needed.** Tune only `AI_CONFIG` numbers, within the spec's profile table and pacing targets,
  until they pass. Report every number changed and the per-seed outcomes. If Hard cannot beat Easy on all three
  seeds after reasonable tuning, report the outcomes (DONE_WITH_CONCERNS) rather than weakening the assertion.
- [ ] **Step 4: Run the full suite.** `npm test`, `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `ai: every level proven on the test world; Hard beats Easy in whole matches`

### Task 7: See it play, run the gate, open the PR

- [ ] **Step 1:** In the browser pane (`warriors-and-cavalry` preview), start "Play vs computer" at Hard on seed
  4242, set up slot 0's opening through the inbox, and run the game.
  - Check with `__debug.world` that slot 1 builds its wall ring with a Gate and Towers, posts archers on them, and
    sends a two-sided attack that hits a farm or hut first.
  - Take screenshots of the walled castle and of an attack.
- [ ] **Step 2:** Run the gate on the committed HEAD: `npm test` and `npm run build`. Also run the opt-in matches.
- [ ] **Step 3:** Open the PR against `main` with the `pr-description` skill.

## Deviations in stage 3

What the code does differently from the tasks above, as ruled during the reviews. The owner tunes the numbers in a
later PR.

- **Medium changed, against the Global Constraint that it plays as in PR 2.** Two fixes apply to every level,
  Medium included, because both were bugs a player would see:
  - **A stalled attack ends.** When no enemy building loses hit points for `attackDeadlineTicks` (the clock restarts
    while a flank stages), the group is pulled back to the rally point, and the next attack goes out with every free
    soldier.
  - **A wood reserve with `minHuts`.** While a slot owns fewer Woodcutter huts than its profile's `minHuts` (Easy 1,
    Medium 2, Hard 3), it keeps one hut's wood: nothing but a hut, and no training, may spend it. Below `minHuts` an
    affordable hut may also be placed past an unaffordable request.
  - Result: Medium now beats Easy on seed 4 as well (3 of 3). Its first damage on the test world moved from tick 5244
    to 6164, inside its limit.
- **The pincer waits longer.** `flankWaitTicks` is 1200, not 300. Both halves stage (the main half at a front point,
  the flank at its side point) and strike together once both have gathered, every member not there is idle, or
  `flankWaitTicks` has passed.
- **Hard's opening is reordered:** Keep, Granary, Stockpile, three Woodcutter huts, Wheat farm, Hovel, Wheat farm, two
  Quarries. With it, Hard's `minHuts` is 3.
- **"Opening done by 1800"** is read as the sim's opening phase: slot 1's opening is `playing` (Keep, Granary and
  Stockpile stand) by tick 1800. The rest of the profile's opening list is logged, not asserted.
- **A reachability check in the builder** (`src/ai/home-access.ts`). Before a site is committed, one flood fill over
  the slot's home area, with this think's planned footprints and the candidate counted as built, starts at the Keep's
  access tiles. It uses the game's walkability as the slot sees it, so an own Gate is passable. The site is taken only
  if the fill still reaches the home area's border and every own Keep and Barracks keeps a reached access tile. It runs
  once per candidate that passed the cheap checks. If the home is closed already without the candidate, the site is
  allowed, so the builder never stops altogether. `WallRing.fits` also requires every Gate-corridor tile to be free
  ground. Together these stop a computer from walling itself in with its own buildings.
- **A wall ring may run over trees.** On wooded maps every margin met a tree, so Hard never planned its ring. A
  perimeter tile holding a tree or stump now fits when a Wall would stand there once it is gone, up to
  `wallTreeTiles` (12) such tiles per ring; the Gate tile, the Tower footprints and the corridor stay strict. The castle
  advisor passes over a side whose only gaps are trees or stumps and walls them on a later think, once a woodcutter has
  cleared them. Trees do not block walking, so those gaps stay open until then. When no own hut fells one of those
  trees next, the advisor asks the builder for one Woodcutter hut within `clearingHutReach` (4) of the first tree
  (nearest first, then fewest trees to fell before it; off the ring, its corridor, and only where the home stays
  open), and waits for that hut while the tree stands. On seed 4242 (peaceful Hard) this closes 5 of the 7 tree gaps
  by tick 9131. The last two stand in thick forest: their huts have 2 or 3 trees to fell first, and from about tick
  12000 Hard's wood store is full, so its woodcutters stop.
