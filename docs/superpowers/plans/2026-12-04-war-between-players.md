# War Between Players Implementation Plan (PR 2 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players can make war on each other. Soldiers attack enemy buildings and break through the walls in the way. They strike enemy peasants who come within reach. Any player's soldiers climb any stairs, while gates and towers serve their owner until enemy soldiers capture them by holding them. A war match ends in victory, defeat or a draw when a Keep falls or an opening runs out. You see whose is whose by colour, and you can order your soldiers onto anything of the enemy's. This is playable against an idle slot 1.

**Architecture:** Every rule lives in `src/sim/`. A per-owner walk class (`ownerWalkClass.ts`) replaces the raiders-only gate rule in `UnitWalks`, and `Captures` hands a held Gate or Tower to its holder through `ObjectLifecycle.transfer`. `orderAttack` gains `targetObjectId`. `SoldierBrain` gets an attack-building branch that uses the shared `Breach` (now told whose buildings to skip). `MatchRules` learns about war matches: one Keep each, no demolishing the Keep during the opening, and a new `MatchOutcome` that marks slots out and settles the winner at the end of each tick. The game, render and UI layers read `World.outcome` and `owner`, and they send attack orders through the existing `CommandSender`.

**Tech Stack:** TypeScript (strict), Vitest, Vite, three.js. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-04-computer-opponent-design.md`, step 2 of its "Suggested order of work". The game-type menu, the URL `mode` and `matchPlayers` have already landed in PR 1 (`src/game/gameType.ts`, `StartMenu`), so they are not repeated here. Step 3 (the computer player in `src/ai/`) gets its own plan after this lands.

## Global Constraints

- All rules in `game-engine/AGENTS.md`: sim purity, per-tick loops in ascending id order, one class per file under about 150 lines, explicit `public`/`private`/`readonly` and return types, no `enum`, a doc comment on every public method, CSS colours only in `src/ui/colors.css`.
- The world changes only through `World.apply(command, slot)` and `World.tick()`. Game code sends through the `CommandSender` → `CommandInbox`.
- **A war match** is a match whose setup has `raids: false` and two or more `players` (what `matchPlayers('computer', n ≥ 2)` gives). `MatchRules.isWar` is the one place this is decided. Every new match rule (one Keep, the Keep-demolish refusal, the outcome, colours by slot, the victory banner) applies only in a war match.
- **Raiders mode is unchanged.** A world without a match, or with `raids: true`, plays exactly as today. Every existing test stays green unchanged, apart from the deliberate edits named in a task (`UnitLayer.test.ts` palette keys).
- Existing world checksums keep their values. New state (`Unit.breachId`, the outcome) is fed so that a world with no units and no war match hashes exactly as before.
- Commit messages are prefixed with the area (`sim:`, `render:`, `ui:`, `game:`, `docs:`). Do **not** add a `Co-Authored-By` trailer or any tool attribution.
- While iterating: `npx vitest run tests/<file>` (from `game-engine/`). Gate at the end: `npm test` and `npm run build`.

## Review Focus

1. **Soldiers hacking at their own walls.** A soldier walled off from an enemy building must never pick one of its own buildings as the hole. Covered in Task 3 (`never breaks through its own buildings`).
2. **Both last players out on one tick.** Both openings running out on the same tick must give a draw, not a win for whichever slot is checked second. Covered in Task 5 (`both openings running out on one tick is a draw`).
3. **Commands after the end.** Once the match has ended, every command from every slot fails with `GameOver`, including the winner's. `canPlace` refuses too, so the ghost shows red. Covered in Task 5.
4. **The raiders' walking unchanged.** The new per-owner walk class must give raiders exactly today's classes (gates blocked, stairs and lookouts as the world says). Covered in Task 1 (`raiders walk as before`).
5. **Right-clicking your own building with soldiers selected** must send a move order, not an attack that fails. Covered in Task 6 (`a right click on an own building moves there`).
6. **A captured building's followers.** After a capture, the building must not linger under its old owner anywhere: the army's building list, the realms, render meshes. Covered in Task 4 (`a captured gate serves its new owner`, `capturing keeps hit points and the id`).

---

## File map

| File | Change |
| --- | --- |
| `src/sim/ownerWalkClass.ts` | **Create.** `ownerWalkClass(host, owner)`: the walk classes one owner's units see |
| `src/sim/UnitWalks.ts` | Per-owner classes for planning and stepping; `raiderWalkClass` kept as a property |
| `src/sim/Battlefield.ts` | `nearestEnemy` skips peasants of the unit's own owner |
| `src/sim/SoldierBrain.ts` | Strikes enemy peasants in reach; the attack-building branch with breaching |
| `src/sim/Breach.ts` | `find(unit, goal, goalId, owner)` skips `owner`'s buildings |
| `src/sim/Unit.ts`, `UnitView.ts`, `armyChecksum.ts` | `breachId` |
| `src/sim/WorldCommand.ts` | `orderAttack.targetObjectId?`; `OneKeepOnly` placement failure |
| `src/sim/ArmyOrders.ts` | Validates and gives building attack orders |
| `src/sim/Army.ts` | Passes `Breach` to `SoldierBrain` |
| `src/sim/Captures.ts` | **Create.** Hold counts on Gates and Towers; hands one to its holder |
| `src/sim/ObjectLifecycle.ts`, `ObjectIndex.ts`, `WorldCommand.ts` (`WorldChange`) | `transfer(object, owner)`; the `captured` change |
| `src/sim/MatchOutcome.ts` | **Create.** Slots out, the winner, the end |
| `src/sim/MatchRules.ts` | `isWar`, Keep tracking, `OneKeepOnly`, `demolishFailure`, outcome wiring |
| `src/sim/ObjectLifecycle.ts` | Asks `match.demolishFailure` |
| `src/sim/World.ts` | `outcome`; `match.settle()` after `apply` and at the end of `tick` |
| `src/sim/matchChecksum.ts` | Feeds the outcome in a war match |
| `src/game/unitPick.ts`, `SelectionController.ts` | Attack enemy units of any owner and enemy buildings |
| `src/game/BuildingInput.ts`, `src/ui/buildingText.ts` | An enemy building's panel shows its name and health only |
| `src/game/failureText.ts` | `OneKeepOnly`; `NotDemolishable` wording |
| `src/render/playerColors.ts` | **Create.** Scene colours per slot |
| `src/render/UnitLayer.ts` | Tunic, hood, helmet and shield by slot |
| `src/render/BuildingLayer.ts`, `src/render/OwnerBanner.ts` | **Create** `OwnerBanner`: a pennant in the owner's colour, war matches only |
| `src/render/HomeAreaLayer.ts` | Rings in slot colours in a war match |
| `src/ui/minimapColors.ts`, `src/ui/Minimap.ts` | Buildings and units by slot colour in a war match |
| `src/ui/outcomeText.ts` | **Create.** Banner text for the home slot |
| `src/ui/Hud.ts`, `src/ui/ui.css`, `src/ui/colors.css`, `src/game/StatusDisplay.ts` | Victory / Defeat / Draw banner |
| `tests/matchWorld.ts` | `warSetup()`, `warWorld()` |

---

### Task 1: Stairs for everyone; gates and towers for their owner

**Files:**
- Create: `src/sim/ownerWalkClass.ts`
- Modify: `src/sim/UnitWalks.ts`
- Modify: `tests/matchWorld.ts` (add the war helpers used from here on)
- Test: `tests/ownerWalkClass.test.ts`

**Interfaces:**
- Produces: `ownerWalkClass(host: OwnerWalkHost, owner: Owner): WalkClassOf`, where `interface OwnerWalkHost { walkClass(tx: number, ty: number): WalkClass; objectAt(tx: number, ty: number): MapObject | undefined }`. `ArmyHost` and `World` both satisfy it.
- Produces (test helpers): `warSetup(openingTicks = 1800): MatchSetup` is `matchSetup(openingTicks)` with `raids: false`. `warWorld(): World` is a `matchWorld(warSetup())` with slot 0's opening done as in `playingWorld` and slot 1's done by `openSlot(world, 1)`.
- `UnitWalks.classesFor(unit)` returns `ownerWalkClass(world, unit.owner)`, cached in a `Map<Owner, WalkClassOf>`. `plan` passes it to `walker.walkTo` for player soldiers too (both the `Climb` and the `Down` try).

The rule: for `RAIDERS`, a `Gate` tile is `Blocked` and every other tile keeps the world's class (today's `raiderWalkClass`, kept as the `raiderWalkClass` property for `RaidSpawner`). For a player slot, a tile under a building whose `owner` is another slot is changed as follows: a `Gate` becomes `Blocked`; a `Tower` becomes `Top` (so it is reached along the wall walk but never climbed from the ground, since `canStep` lets only `Stairs` lead up onto `Top`); a `Keep` becomes `Blocked`. `Stairs` keep the world's class for everyone, as does everything else.

- [ ] **Step 1: Write the failing tests** in `tests/ownerWalkClass.test.ts`, on `warWorld()` with a wall line, a Gate, Stairs and a Tower placed by slot 1 inside its area:
  - `a gate lets only its owner through`: `ownerWalkClass(world, 1)` at the gate is `WalkClass.Stairs`, `ownerWalkClass(world, 0)` there is `WalkClass.Blocked`.
  - `stairs serve every player`: slot 0 and slot 1 both see `Stairs` on slot 1's Stairs.
  - `an enemy tower is a wall top, an enemy keep is closed`: slot 0 sees `Top` on slot 1's Tower tiles and `Blocked` on its Keep, slot 1 sees `Lookout` on both.
  - `enemy soldiers climb enemy stairs onto the wall walk`: a slot-0 Spearman ordered to a slot-1 wall-top tile reached by slot 1's Stairs stands on it within 300 ticks.
  - `an enemy tower is reached along the walls, not from the ground`: with slot 1's Tower joined to a wall run with Stairs, a slot-0 Spearman ordered onto the Tower gets there through the Stairs and the wall walk. With the Stairs removed, it does not get there and ends idle.
  - `raiders walk as before`: for every tile of the map, `ownerWalkClass(world, RAIDERS)` equals the world's class except on Gate tiles, which are `Blocked`.
  - `a slot 0 spearman ordered to a tile behind slot 1's gate does not walk through it`: spawn a slot-0 Spearman outside slot 1's closed wall ring (a ring of wall with one Gate), `orderMove` to a tile inside it, tick 300 times, and expect the unit never stood inside the ring.
- [ ] **Step 2: Run** `npx vitest run tests/ownerWalkClass.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `ownerWalkClass` and wire it into `UnitWalks` as described above.
- [ ] **Step 4: Run** `npx vitest run tests/ownerWalkClass.test.ts tests/combat*.test.ts tests/raid*.test.ts tests/worldChecksum.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `sim: stairs serve every player, gates and towers only their owner`

### Task 2: Soldiers strike enemy peasants within reach

**Files:**
- Modify: `src/sim/Battlefield.ts`, `src/sim/SoldierBrain.ts`
- Test: `tests/soldierPeasants.test.ts`

**Interfaces:**
- `Battlefield.nearestEnemy(unit, peasants, range)`: the peasant loop skips `p.owner === unit.owner`. For raiders (`RAIDERS` owns no peasant) nothing changes.
- `SoldierBrain.stand`: when no enemy unit is within the soldier's usual range, it picks `field.nearestEnemy(unit, true, 'reach')`. A kept peasant target is dropped as soon as it is out of reach, so a soldier never walks after a peasant.

- [ ] **Step 1: Write the failing tests** on `warWorld()` with a slot-1 peasant (take one housed by slot 1's Keep and place a slot-0 Spearman next to its path, or spawn units around where it stands):
  - `a soldier strikes an enemy peasant beside it`: within 30 ticks, the peasant's hit points drop.
  - `a soldier does not chase an enemy peasant`: a slot-0 Spearman 4 tiles from a slot-1 peasant, with no enemy units, keeps its tile for 50 ticks.
  - `a soldier leaves its own slot's peasants alone`: a slot-0 Spearman beside a slot-0 peasant, and the peasant keeps full hit points.
  - `a soldier prefers an enemy soldier to a peasant`: with both in reach, its `target.type` is `'unit'`.
- [ ] **Step 2: Run** `npx vitest run tests/soldierPeasants.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the two changes above.
- [ ] **Step 4: Run** `npx vitest run tests/soldierPeasants.test.ts tests/combat*.test.ts tests/raid*.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `sim: soldiers strike enemy peasants within reach, never chase them`

### Task 3: Ordering soldiers to attack an enemy building

**Files:**
- Modify: `src/sim/WorldCommand.ts`, `src/sim/ArmyOrders.ts`, `src/sim/SoldierBrain.ts`, `src/sim/Breach.ts`, `src/sim/RaiderBrain.ts`, `src/sim/Army.ts`, `src/sim/Unit.ts`, `src/sim/UnitView.ts`, `src/sim/armyChecksum.ts`
- Test: `tests/attackBuilding.test.ts`

**Interfaces:**
- `orderAttack` becomes `{ type: 'orderAttack'; unitIds: readonly number[]; targetUnitId?: number; targetObjectId?: number }`. Exactly one of the two must be a safe integer, else `UnknownCommand`. Existing callers with `targetUnitId` are unchanged.
- `ArmyOrders.apply`: with `targetObjectId`, the target must be attackable (`world.isAttackable`) and its `owner` must be a player slot other than `slot`, else `UnknownObject`. Then come the same `NotYours` and `NoUnits` checks, and each soldier gets `setOrder('attack', { type: 'building', id })`.
- `Unit.breachId: number` is the building it is breaking on the way to its order's building, 0 for none, and it is cleared by `setOrder`. `UnitView.breachId` is readonly. `feedUnit` feeds it after `ignoreTicks`.
- `Breach.find(unit, goal, goalId, owner: Owner): number | null` skips buildings whose `owner === owner`. `RaiderBrain` passes `RAIDERS`.
- `SoldierBrain` is constructed with `(field, walks, breach)`. `Army` passes its `Breach`.

An attack order on a building, one tick. When the building is gone, the soldier becomes idle. When an enemy unit or enemy peasant is in reach (`nearestEnemy(unit, true, 'reach')`), it strikes that first. With a `breachId` whose building still stands, it pursues that building. Otherwise it pursues the building it was ordered to. On `noWay`, it sets `breachId = breach.find(unit, place, goal.id, unit.owner)` and pursues the hole. With no hole, it halts and becomes idle.

- [ ] **Step 1: Write the failing tests** in `tests/attackBuilding.test.ts` on `warWorld()`:
  - `soldiers ordered at an enemy building strike it until it falls`: 4 slot-0 Spearmen beside slot 1's Granary, `orderAttack` with `targetObjectId`, tick until it is gone (at most 2000 ticks). Expect `objectById` to be undefined and the soldiers to be `idle`.
  - `cannot attack an own building`: `orderAttack` on slot 0's Granary as slot 0 is `UnknownObject`.
  - `cannot attack a tree`: a tree id is `UnknownObject`.
  - `a command with both targets or neither is malformed`: `UnknownCommand` both ways.
  - `breaks through an enemy wall in the way`: slot 1's Granary is ringed by slot-1 wall pieces with no gate. Ordered slot-0 Spearmen set a `breachId` on a slot-1 wall piece, that piece falls, and then the Granary falls (at most 4000 ticks).
  - `never breaks through its own buildings`: a slot-0 wall line between the soldiers and slot 1's building, with a way around it. No slot-0 building loses hit points, and the target still falls.
  - `fights an enemy soldier that attacks it on the way`: a slot-1 Spearman next to the ordered group's path is struck (its hit points drop) before the building falls.
  - `same seed, same result`: two identical runs give equal `worldChecksum` after 1500 ticks.
- [ ] **Step 2: Run** `npx vitest run tests/attackBuilding.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the command shape, the order validation, `breachId`, the `Breach.find` owner, and the soldier's attack-building branch.
- [ ] **Step 4: Run** `npx vitest run tests/attackBuilding.test.ts tests/combat*.test.ts tests/raid*.test.ts tests/worldChecksum.test.ts tests/ArmyOrders*.test.ts`. Expected: PASS, with the golden checksums unchanged.
- [ ] **Step 5: Commit** `sim: soldiers attack enemy buildings and break through the walls in the way`

### Task 4: Capturing gates and towers by holding them

**Files:**
- Create: `src/sim/Captures.ts`
- Modify: `src/sim/combatConfig.ts` (`captureTicks: 100`, `captureGuardRange: 3`), `src/sim/ObjectIndex.ts`, `src/sim/ObjectLifecycle.ts`, `src/sim/WorldCommand.ts`, `src/sim/World.ts`, `src/sim/worldChecksum.ts`, `src/render/BuildingLayer.ts`
- Test: `tests/captures.test.ts`

**Interfaces:**
- `WorldChange.type` gains `'captured'`: `object` is the building as it now stands, with the same id and the new `owner`. Grep every `change.type` reader. `BuildingLayer` remakes the mesh on `captured`, and the others ignore it.
- `ObjectIndex.replace(next: MapObject): void` swaps the stored object with the same id.
- `ObjectLifecycle.transfer(object: MapObject, owner: Owner): MapObject`. The next object is `Object.freeze({ ...object, owner })`. Fixed order: index replace, then `realms.removed(old)` / `realms.added(next)`, then `army.buildingRemoved(old)` / `army.buildingAdded(next)`, then `match.removed(old)` / `match.added(next)`, then listeners (`captured`). Structures, and with them the hit points, are untouched (same id). Stumps are not involved.
- `Captures` is built with `constructor(host: CaptureHost)` and has:
  - `tick(units: Iterable<UnitView>, transfer: (object: MapObject, owner: Owner) => void): void`;
  - `entries(): Iterable<readonly [id: number, holder: Owner, ticks: number]>` (ascending id; only holds under way), for the checksum.
- `CaptureHost` is `{ objects(): Iterable<MapObject>; objectAt(tx, ty): MapObject | undefined }`.
- `World.tick` runs `captures.tick` right after `army.tick`. `feedCaptures` writes nothing when no hold is under way, else the count and each entry, so the existing checksums keep their values.

The rule, per Gate or Tower with an owner, in ascending id:
- **Holders** are the living player-slot units (never `RAIDERS`) of an owner other than the building's that stand, for a Tower, on its footprint, or, for a Gate, on a tile touching its footprint.
- **Guarded** means a living unit of the building's owner stands on the Tower's footprint, or within `captureGuardRange` tiles (Chebyshev, to the footprint) of the Gate.
- If the building is guarded or its holders belong to anything but exactly one owner, its count is dropped. If the holder is the same as last tick, the count goes up by 1. Otherwise the count starts at 1 for the new holder.
- At `captureTicks` the building goes to the holder through `transfer`, and its count is dropped.

- [ ] **Step 1: Write the failing tests** in `tests/captures.test.ts` on `warWorld()` with slot 1's wall run, Gate, Stairs and Tower:
  - `a tower held for ten seconds changes owner`: slot-0 Spearmen standing on slot 1's Tower, 100 ticks later, give `objectById(tower).owner === 0`, and a `captured` change was heard.
  - `a guard on the tower stops the capture`: with a slot-1 Spearman also on the Tower, it is still slot 1's after 200 ticks.
  - `a gate held beside it changes owner`: slot-0 Spearmen on tiles touching slot 1's Gate, with no slot-1 unit within 3 tiles, make it slot 0's after 100 ticks.
  - `leaving resets the count`: held 60 ticks, left, held 60 again, and it is still slot 1's.
  - `a captured gate serves its new owner`: after the capture, `ownerWalkClass(world, 0)` at the Gate is `Stairs` and `ownerWalkClass(world, 1)` is `Blocked`.
  - `capturing keeps hit points and the id`: damaged first, it keeps the same `buildingHitPoints` and the same id.
  - `raiders never capture`: raiders standing beside a slot-0 Gate in a raiders world for 300 ticks leave it slot 0's.
  - `holds are in the checksum`: two worlds differing only in a 50-tick hold hash differently, and a world with no holds hashes as before.
- [ ] **Step 2: Run** `npx vitest run tests/captures.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `ObjectIndex.replace`, `ObjectLifecycle.transfer`, `Captures`, the tick and checksum wiring, and `BuildingLayer`'s `captured` handling.
- [ ] **Step 4: Run** `npx vitest run tests/captures.test.ts tests/ownerWalkClass.test.ts tests/worldChecksum.test.ts tests/BuildingLayer.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `sim: soldiers capture an enemy gate or tower by holding it for ten seconds`

### Task 5: One Keep each, and winning and losing

**Files:**
- Create: `src/sim/MatchOutcome.ts`
- Modify: `src/sim/MatchRules.ts`, `src/sim/ObjectLifecycle.ts`, `src/sim/World.ts`, `src/sim/WorldCommand.ts`, `src/sim/matchChecksum.ts`
- Test: `tests/matchOutcome.test.ts`

**Interfaces:**
- `WorldCommand.ts`: `export interface OutcomeView { readonly phase: 'playing' | 'ended'; readonly winner: number | null; readonly out: readonly number[] }` and `PlacementFailure` gains `'OneKeepOnly'`.
- `MatchOutcome` is built with `constructor(players: readonly number[])` and has:
  - `markOut(slot: number): void`, which can be called many times;
  - `isOut(slot): boolean`;
  - `settle(): void`: while playing, if at most one slot is not out, the match ends, and `winner` is that slot or `null` with none left;
  - `get view(): OutcomeView`, where `out` is ascending.
- `MatchRules`:
  - `get isWar(): boolean`.
  - `get outcome(): OutcomeView`, which is `{ phase: 'playing', winner: null, out: [] }` outside a war match.
  - `settle(): void`.
  - `demolishFailure(object: MapObject): CommandFailure | null`.
  - In a war match it tracks each slot's Keep id in `added`/`removed`.
  - `placeFailure(kind, slot)` gives `'OneKeepOnly'` for a Keep when the slot has one, and `'GameOver'` once the slot is out or the match has ended.
  - `commandFailure(type, slot)` gives `GameOver` once the slot is out or the match has ended.
  - `tick()` marks a war slot out when its opening is `lost`.
  - `removed(object)` marks a war Keep's owner out.
  - `demolishFailure` gives `NotDemolishable` for a war Keep while its owner's opening is `'opening'`.
- `ObjectLifecycle.demolish` asks `match.demolishFailure(object)` after the `NotYours` check.
- `World`:
  - `get isWar(): boolean` (from `MatchRules.isWar`); render, UI and game use it for every war-only view.
  - `get outcome(): OutcomeView`.
  - `apply` calls `match.settle()` before returning.
  - `tick` calls `match.settle()` last, so both slots going out on one tick settle together.
- `feedMatch` appends, only when `isWar`, the outcome phase index (`playing` 0, `ended` 1), `winner ?? -1`, `out.length` and each out slot.

- [ ] **Step 1: Write the failing tests** in `tests/matchOutcome.test.ts`:
  - `a second keep is refused in a war match`: `warWorld()`, then a Keep in slot 0's area gives `OneKeepOnly`, and `canPlace` says the same.
  - `raiders matches keep allowing a second keep`: `playingWorld()` (with raids), then a second Keep is placed.
  - `a keep cannot be demolished during its opening`: `matchWorld(warSetup())`, slot 0's Keep placed, then `demolish` gives `NotDemolishable`.
  - `demolishing your keep after the opening puts you out`: `warWorld()`, then demolishing slot 0's Keep gives `outcome` `{ phase: 'ended', winner: 1, out: [0] }`.
  - `a keep destroyed by enemy soldiers ends the match`: slot-1 Spearmen ordered at slot 0's Keep and ticked until it falls. The winner is 1.
  - `an opening that runs out puts that slot out`: `matchWorld(warSetup(50))` with only slot 1's opening done, ticked 60 times. The winner is 1 and `out` is `[0]`.
  - `both openings running out on one tick is a draw`: `matchWorld(warSetup(50))` ticked 60 times gives `{ phase: 'ended', winner: null, out: [0, 1] }`.
  - `after the end every command fails with GameOver`: the winner's `placeBuilding`, `orderMove` and `trainUnit` give `GameOver`, and `canPlace` gives `GameOver`.
  - `units keep moving after the end`: `world.tick()` still runs and `tickCount` grows.
  - `raiders matches have no outcome`: `playingWorld()` after its Keep is wrecked or demolished still reports `phase: 'playing'`, and `raids.keepFallen` behaves as today.
  - `the outcome is in the checksum of a war match`: two war worlds differing only in whether slot 0's Keep was demolished hash differently, and a no-match world's checksum equals its value before this task (compare against the existing golden in `worldChecksum.test.ts`).
- [ ] **Step 2: Run** `npx vitest run tests/matchOutcome.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `MatchOutcome`, the `MatchRules` changes, the lifecycle check, `World.outcome` and the settling, and the checksum feed.
- [ ] **Step 4: Run** `npx vitest run tests/matchOutcome.test.ts tests/match*.test.ts tests/opening*.test.ts tests/realms.test.ts tests/worldChecksum.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `sim: one keep each in a war match, and a fallen keep or a lost opening ends it`

### Task 6: Ordering attacks and looking at enemy buildings

**Files:**
- Modify: `src/game/unitPick.ts`, `src/game/SelectionController.ts`, `src/game/BuildingInput.ts`, `src/ui/buildingText.ts`, `src/game/failureText.ts`
- Test: `tests/SelectionController.test.ts`, `tests/buildingText.test.ts`, (`REASON_TEXT` is checked by `tsc`: the record must cover every reason)

**Interfaces:**
- `nearestEnemyUnit(world: World, tile: TileCoord, slot: number): UnitView | null` is the same search as `nearestUnit`, but over living units of any owner other than `slot`.
- `SelectionController.orderAt` tries three things in order. First, an enemy unit on or next to the tile gives `orderAttack { targetUnitId }`. Second, an attackable building on the tile (`buildingHitPoints(id) !== null`) whose `owner` is a slot other than `homeSlot` gives `orderAttack { targetObjectId }`. Anything else gives `orderMove`.
- `BuildingInfoView` gains `readonly enemy: boolean`. When it is true, `buildingInfoLines` returns only the health line. `BuildingInput.update` sets `enemy = object.owner !== world.homeSlot`, and for an enemy building it passes `production: null` and `training: null`.
- `REASON_TEXT` gains `OneKeepOnly: 'you already have a keep'`. `NotDemolishable` becomes `'cannot be demolished now'`.

- [ ] **Step 1: Write the failing tests:**
  - `SelectionController`: `a right click on a slot 1 soldier attacks it`; `a right click on an enemy building attacks it` (the sent command has `targetObjectId`); `a right click on an own building moves there`; and `a right click on a raider still attacks it`.
  - `buildingText`: `an enemy building shows only its health` (for a Barracks with `enemy: true`, the lines are `['Health 300/300']`, using the kind's real max).
- [ ] **Step 2: Run** `npx vitest run tests/SelectionController.test.ts tests/buildingText.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the changes above.
- [ ] **Step 4: Run** the same tests and `npx tsc --noEmit`. Expected: PASS, no type errors (the `REASON_TEXT` record is exhaustive).
- [ ] **Step 5: Commit** `game: right-click attacks any enemy unit or building; an enemy building's panel shows only its health`

### Task 7: Player colours

**Files:**
- Create: `src/render/playerColors.ts`, `src/render/OwnerBanner.ts`
- Modify: `src/render/UnitLayer.ts`, `src/render/BuildingLayer.ts`, `src/render/HomeAreaLayer.ts`, `src/ui/minimapColors.ts`, `src/ui/Minimap.ts`
- Test: `tests/UnitLayer.test.ts`, `tests/BuildingLayer.test.ts`, `tests/minimapColors.test.ts`

**Interfaces:**
- `PLAYER_COLORS` (render, sRGB hex, frozen, indexed by slot 0–3) holds `tunic`, `helmet`, `hood`, `shield` and `banner`. Slot 0 keeps today's player values (tunic `0x34508e` …). Slot 1 is red, distinct from the raiders' (for example a crimson tunic `0xb02a3a` with a steel helmet, where the raiders have a dark-leather one). Slots 2–3 are green and gold. `playerPalette(owner: Owner): SoldierPalette` returns the raiders' palette for `RAIDERS`.
- `UNIT_RENDER_CONFIG.tunic` and the others become `{ slots: readonly number[]; raiders: number }`. Update `UnitLayer.test.ts` to `.slots[0]`. Add the test `a slot 1 soldier wears slot 1's tunic`.
- `OwnerBanner.create(owner: Owner, kind: ObjectKind): THREE.Object3D` makes a small pole and pennant on top of the footprint in `PLAYER_COLORS[owner].banner`. `BuildingLayer` adds it as a child only when `world.isWar`. Walls and Stairs get no banner, and the banner is disposed with its building. Test: `buildings carry a banner in a war match only`.
- `HomeAreaLayer`: in a war match, each ring is drawn in its slot's `banner` colour. The own ring still pulses. Raiders mode keeps gold and muted red.
- `MINIMAP_MARKS.slots: readonly string[]` (CSS strings). `markColor(owner: Owner | undefined, war: boolean, base: string): string` returns the slot's colour in a war match, the raider colour for `RAIDERS`, else `base`. `Minimap.drawMarks` uses it for buildings and units. Test it in `tests/minimapColors.test.ts`.

- [ ] **Step 1: Write the failing tests** named above.
- [ ] **Step 2: Run** `npx vitest run tests/UnitLayer.test.ts tests/BuildingLayer.test.ts tests/minimapColors.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the palettes, the banner and the minimap colours.
- [ ] **Step 4: Run** the same tests. Expected: PASS.
- [ ] **Step 5: Commit** `render: each player's soldiers, buildings, rings and map marks wear their colour`

### Task 8: Victory, defeat and draw

**Files:**
- Create: `src/ui/outcomeText.ts`
- Modify: `src/ui/Hud.ts`, `src/ui/ui.css`, `src/ui/colors.css`, `src/game/StatusDisplay.ts`
- Test: `tests/outcomeText.test.ts`, `tests/raidText.test.ts`

**Interfaces:**
- `outcomeBanner(outcome: OutcomeView, homeSlot: number): { text: string; kind: 'victory' | 'defeat' } | null` returns `null` while playing and the home slot is not out. When the home slot is the winner, it returns `{ 'Victory! The rival keep has fallen', 'victory' }`. When the home slot is out, it returns `{ 'Defeat', 'defeat' }`. A draw returns `{ 'Draw: no castle stands', 'defeat' }`.
- `Hud.setRaid(line, banner: string | null, kind: 'victory' | 'defeat' = 'defeat')` toggles the class `victory-banner` on the existing `defeat-banner` element. `colors.css` gains `--gold-veil` (derived with `color-mix` from an existing gold), and `.defeat-banner.victory-banner` uses it.
- `StatusDisplay.update`: in a war match (`world.isWar`) the banner comes from `outcomeBanner(world.outcome, world.homeSlot)`. Otherwise it stays as today. The HUD's existing "New map" button is how a finished match is left.

- [ ] **Step 1: Write the failing tests:**
  - `outcomeText`: `victory for the winner`, `defeat for a slot out`, `draw`, `nothing while playing`.
  - `raidText`: `no raid line in a match without raids` (`raidLineText(warWorld().raids)` is `''`).
- [ ] **Step 2: Run** `npx vitest run tests/outcomeText.test.ts tests/raidText.test.ts`. Expected: FAIL for `outcomeText`.
- [ ] **Step 3: Implement** the text, the HUD class and the `StatusDisplay` choice.
- [ ] **Step 4: Run** the same tests. Expected: PASS.
- [ ] **Step 5: Commit** `ui: a war match ends with a victory, defeat or draw banner`

### Task 9: Play it and run the gate

- [ ] **Step 1:** `npm test` and `npm run build`. Expected: both pass.
- [ ] **Step 2:** Start the preview (`.claude/launch.json`) and open `?seed=1&mode=computer`. Build the opening and a Barracks, train soldiers, walk them to slot 1's castle, and right-click its Keep. Expect: red banners on slot 1's buildings, the attack, the Keep falling, and the "Victory" banner, after which commands report `the game is over`. Take a screenshot for the PR.
- [ ] **Step 3:** Open `?seed=1&mode=raiders` and check that it plays as before: gold ring, no banners, raid timer after the opening.
- [ ] **Step 4:** Update the spec's status line to say step 2 has landed (`docs:` commit) and open the PR with the `pr-description` skill.
