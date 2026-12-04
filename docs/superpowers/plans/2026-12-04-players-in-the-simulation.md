# Players in the Simulation Implementation Plan (PR 1 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every building, peasant and soldier has an owner. Every player slot has its own economy, production, peasants, soldier room and opening. Commands are applied as a slot and can act only on what that slot owns, and they all enter the world through one command inbox. Raiders mode plays exactly as before.

**Architecture:** A new `Owner` type replaces `Side`: slots 0–3 for players, plus `RAIDERS`. A `Realm` per slot taking part holds that slot's `Economy`, `Production` and `Population`. `ObjectLifecycle` routes each building to its owner's realm. `MatchRules` keeps one `Opening` per slot. `World.apply(command, slot)` threads the slot through placement, cost, walls, training and orders. `src/multiplayer/CommandInbox` is the single entry point for commands, and `src/game/` sends the local player's commands through it.

**Tech Stack:** TypeScript (strict), Vitest, Vite. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-04-computer-opponent-design.md`. This plan covers its "Suggested order of work" step 1. Step 2 (war between players, winning and losing, the menu, colours) and step 3 (the computer player in `src/ai/`) get their own plans after this one lands.

## Global Constraints

- All rules in `game-engine/AGENTS.md`:
  - Simulation purity: no `Math.random`, `Date`, `performance`, `crypto`, `three` or DOM in `src/sim/`.
  - Per-tick loops run in ascending id order.
  - One class per file, kept under about 150 lines.
  - Every member has an explicit `public`, `private` or `readonly` modifier, and every function has an explicit return type.
  - No `enum`.
  - Every public method has a doc comment.
- The world changes only through `World.apply(command, slot)` and `World.tick()`. Commands stay plain serialisable data.
- `World.apply(command)` without a slot acts as the home slot, so every existing test and tool keeps working unchanged.
- **Raiders mode is unchanged.** A world without a match, or with `players: [0]`, must behave exactly as today. Apart from the deliberate re-recording in Task 6, every existing test stays green with no change other than the `Side` → `Owner` rename.
- Commit messages are prefixed with the area (`sim:`, `game:`, `docs:`, …). Do **not** add a `Co-Authored-By` trailer or any tool attribution.
- Run single test files while iterating: `npx vitest run tests/<file>` (from `game-engine/`). Gate at the end: `npm test` and `npm run build`.

## Review Focus

1. **Peasant ids across realms.** Two realms must never hand out the same peasant id. Render layers and `peasantById` key on it. This is covered in Task 4 (`peasant ids are unique across slots`).
2. **Two realms' woodcutters on one tree.** Tree claims must be shared by all realms, or two woodcutters chop the same tree at once. This is covered in Task 4 (`a tree claimed by one slot's woodcutter is not claimed by another's`).
3. **A slot that is not taking part** (`apply(cmd, 3)` in a two-player match, or a negative or fractional slot) must be refused, not crash. This is covered in Task 3 (`refuses a slot that is not playing`).
4. **Demolishing an enemy building** must fail with `NotYours` and refund nothing to anyone. This is covered in Task 5.
5. **Wall lines paid from the right economy.** `placeWallLine` as slot 1 must check slot 1's area and pay from slot 1's stone. This is covered in Task 4 (`slot 1 wall line pays from slot 1`).

---

## File map

| File | Change |
| --- | --- |
| `src/sim/Owner.ts` | **Create.** `Owner` type, `RAIDERS`, `isPlayerSlot` |
| `src/sim/UnitKind.ts` | Remove `Side` |
| `src/sim/Unit.ts`, `UnitView.ts`, `Army.ts`, `ArmyOrders.ts`, `Battlefield.ts`, `RaiderBrain.ts`, `RaidSpawner.ts`, `armyChecksum.ts`, `World.ts`, render/ui/game users of `Side` | `side` → `owner` |
| `src/sim/MapObject.ts` | `owner?: Owner` |
| `src/sim/ObjectLifecycle.ts` | Buildings get an owner; route to the owner's realm |
| `src/sim/MatchSetup.ts` | `players`, `raids`, `startAmounts` |
| `src/sim/MatchRules.ts` | One `Opening` per playing slot; every rule takes a slot |
| `src/sim/Realm.ts` | **Create.** One slot's economy, production, population |
| `src/sim/Realms.ts` | **Create.** Realms by slot, the shared id counter and tree claims, iteration helpers |
| `src/sim/IdCounter.ts` | **Create.** Shared increasing id source |
| `src/sim/Population.ts`, `WoodcutterTrips.ts`, `Peasant.ts`, `PeasantView.ts` | Owner on peasants; injected id counter and tree claims |
| `src/sim/WallBuilder.ts` | Pays from the acting slot's economy, places as that slot |
| `src/sim/Training.ts`, `ArmyHost.ts`, `WorldArmyHost.ts` | Room and queue per owner; `economyOf(slot)` |
| `src/sim/WorldCommand.ts` | `slot` on results' callers; `NotYours`; `PlayerCommand` |
| `src/sim/World.ts` | `apply(command, slot)`, `canPlace(…, slot)`, `economyOf`, `openingOf`, `soldiersOf`, `populationOf`, `players` |
| `src/sim/worldChecksum.ts`, `matchChecksum.ts` | Owners, per-slot economies, per-slot openings |
| `src/multiplayer/CommandInbox.ts` | **Create.** |
| `src/game/Game.ts`, `BuildController.ts`, `BuildingInput.ts`, `SelectionController.ts`, `WorldAssembler.ts` | Commands through the inbox; setup gains `players: [0]`, `raids: true` |
| `tests/layers.test.ts`, `game-engine/AGENTS.md` | `multiplayer` (and the future `ai`) layer rows |
| `tests/matchWorld.ts` | Two playing slots; helper to open slot 1 |

---

### Task 1: `Owner` replaces `Side`

A mechanical rename that changes no behaviour.

**Files:**
- Create: `src/sim/Owner.ts`
- Modify: `src/sim/UnitKind.ts` (delete `Side`), every file `grep -rln "Side" src tests` lists that means the unit side. Do not touch `Facing` "side" wording.
- Test: `tests/Owner.test.ts`

**Interfaces:**
- Produces:
  ```ts
  /** Who something belongs to: a player slot 0–3, or the raiders. */
  export type Owner = number;
  export const RAIDERS: Owner = 255;
  /** Player slots run 0 .. MAX_SLOTS - 1 (same as HOME_AREA_CONFIG.maxSlots). */
  export function isPlayerSlot(value: unknown): value is Owner; // safe integer in [0, HOME_AREA_CONFIG.maxSlots)
  ```
- `Unit.owner: Owner` (readonly, replaces `side`). `UnitView.owner`. `Army.spawn(owner: Owner, …)`. `World.spawnUnit(owner: Owner, kind, tx, ty)`.
- Today's `Side.Player` becomes slot `0`, and `Side.Raider` becomes `RAIDERS`. Where code asks "is a player soldier", it now asks `unit.owner !== RAIDERS`. Where it asks "are these enemies", it asks `a.owner !== b.owner`.
- `armyChecksum` feeds `u.owner` where it fed `u.side`.

- [ ] **Step 1: Write the failing test** `tests/Owner.test.ts`
  - `isPlayerSlot(0)`, `isPlayerSlot(3)` → true.
  - `isPlayerSlot(4)`, `isPlayerSlot(-1)`, `isPlayerSlot(1.5)`, `isPlayerSlot(RAIDERS)`, `isPlayerSlot('1')` → false.
  - `matchWorld().spawnUnit(RAIDERS, UnitKind.Spearman, 5, 5).owner` → `RAIDERS`.
- [ ] **Step 2:** `npx vitest run tests/Owner.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Create `Owner.ts`. Delete `Side` and rename across `src/` and `tests/`.
- [ ] **Step 4:** `npx vitest run` → every test passes. The seed-1 golden checksum in `tests/worldChecksum.test.ts` changes only if a raider exists in that world (none do), so it must still pass. `npx tsc --noEmit` is clean.
- [ ] **Step 5: Commit** `sim: units belong to an owner, a player slot or the raiders, instead of a side`

---

### Task 2: Buildings have an owner

**Files:**
- Modify: `src/sim/MapObject.ts`, `src/sim/ObjectLifecycle.ts`, `src/sim/World.ts`
- Test: `tests/buildingOwner.test.ts`

**Interfaces:**
- `MapObject.owner?: Owner`. It is set on every object whose kind is `buildable` and absent on every other kind (trees, stumps, rocks).
- `ObjectLifecycle.placeBuilding(kind, tx, ty, facing, owner: Owner)` and `add(kind, tx, ty, facing, owner?)`.
- `ObjectLifecycle.spawn(kind, tx, ty)` gives buildable kinds the owner `0`, so tests and tools that spawn buildings keep working.
- `World.apply` passes owner `0` for now. Task 3 makes it the acting slot.

- [ ] **Step 1: Failing tests**
  - `places a building owned by the home slot`: on `playingWorld()`, `apply(placeBuilding Hovel)` gives a result whose `object.owner` is `0`.
  - `trees have no owner`: a `spawn(ObjectKind.Tree, …)` object has `owner === undefined` (in `matchWorld(null)`).
  - `spawned buildings belong to slot 0`: `world.spawn(ObjectKind.Keep, 10, 10).owner === 0`.
  - `objectById returns the owner`: `world.objectById(id)?.owner === 0`.
- [ ] **Step 2:** `npx vitest run tests/buildingOwner.test.ts` → FAIL.
- [ ] **Step 3:** Implement. `describe()` includes `owner` only for buildable kinds, so trees stay unchanged and the frozen objects keep their shape.
- [ ] **Step 4:** Tests pass, and `npx vitest run` is all green.
- [ ] **Step 5: Commit** `sim: buildings remember the player slot that owns them`

---

### Task 3: Match setup for several players, per-slot openings and rules, `apply` as a slot

**Files:**
- Modify: `src/sim/MatchSetup.ts`, `src/sim/MatchRules.ts`, `src/sim/ObjectLifecycle.ts`, `src/sim/World.ts`, `src/sim/WorldCommand.ts`, `src/game/WorldAssembler.ts`, `tests/matchWorld.ts`
- Test: `tests/matchSlots.test.ts`

**Interfaces:**
- `MatchSetup`, added fields:
  ```ts
  /** The slots taking part, ascending; each must have a home area. Raiders: [0]. */
  readonly players: readonly number[];
  /** Whether raider waves come. Raiders: true. */
  readonly raids: boolean;
  /** What every slot but the home slot starts with (the home slot's economy is the one passed to `World`). Default: ECONOMY_CONFIG.startAmounts. */
  readonly startAmounts?: ResourceAmounts;
  ```
- `MatchRules`. Every slot-dependent method gains a trailing `slot: number`:
  - `commandFailure(type, slot)`
  - `placeFailure(kind, slot)`
  - `costOf(kind, slot)`
  - `areaFailure(info, footprint, slot)`
  - `openingOf(slot): OpeningView | null`
  - `isPlaying(slot): boolean`: true when the slot is in `players`. Without a match, only slot 0 is playing.
  - `opening` stays as the home slot's opening.
  - `refunds(object)` looks at the object owner's opening.
  - `added(object)` and `removed(object)` go to the object owner's opening. `added` returns true only when it ended the **home slot's** opening, and only if `setup.raids` is true.
  - `freeIds()` returns every slot's free ids merged ascending.
  - `MatchRules.tick()` ticks every slot's opening in slot order.
- `World.apply(command: WorldCommand, slot: number = this.homeSlot): CommandResult`. The `ObjectCommand` overload keeps its narrower result type. If `!isPlayerSlot(slot) || !match.isPlaying(slot)`, it returns `{ ok: false, reason: 'UnknownCommand' }`.
- `World.canPlace(kind, tx, ty, slot = this.homeSlot)`.
- `World.openingOf(slot)`. `World.players: readonly number[]` is `setup.players`, or `[0]` without a match.
- The `World` constructor does `if (setup?.raids) army.holdRaids()`. With `raids: false`, raids never start: `Army` gets a `disableRaids()` that keeps `releaseRaids`/`keepBuilt` from ever starting the timer.
- `WorldAssembler`: `{ homeAreas, homeSlot: 0, openingTicks, players: [0], raids: true }`.
- `tests/matchWorld.ts`:
  - `matchSetup()` gains `players: [0, 1]`, `raids: true` and `startAmounts: resources(100, 100, 100)`.
  - New `openSlot(world: World, slot: 1): void` places slot 1's Keep at (92, 92), Granary at (97, 92) and Stockpile at (92, 97) as slot 1, and throws unless `world.openingOf(1)?.phase === 'playing'`.

- [ ] **Step 1: Failing tests** `tests/matchSlots.test.ts`
  - `slot 1 places its Keep in its own area`: `matchWorld().apply({placeBuilding Keep 92,92}, 1)` → ok, with `object.owner === 1`.
  - `slot 1 may not place home buildings in slot 0's area`: a Keep at (22, 22) as slot 1 → `reason: 'OutsideHomeArea'`.
  - `slot 1's gathering building may not touch slot 0's area`: on a world where both slots are open (`playingWorld()` then `openSlot`), a WoodcutterHut at (30, 30) as slot 1 → `'InOtherHomeArea'`.
  - `openings run per slot`: after slot 0 opens (`playingWorld()`), `world.openingOf(1)?.phase === 'opening'` and `world.opening?.phase === 'playing'`.
  - `slot 1 losing its opening does not stop slot 0`: with `matchWorld(matchSetup(5))`, open slot 0, tick 6 times, then `openingOf(1)?.phase === 'lost'` and slot 0's `placeBuilding Hovel` → ok.
  - `refuses a slot that is not playing`: `apply(cmd, 2)`, `apply(cmd, -1)`, `apply(cmd, 0.5)` → `'UnknownCommand'`, with the object count unchanged.
  - `canPlace checks the given slot`: `canPlace(Keep, 92, 92, 1).ok === true` and `canPlace(Keep, 92, 92).ok === false` (`OutsideHomeArea`).
  - `no raids when the match has none`: with `{ ...matchSetup(), raids: false }`, open slot 0, tick `COMBAT_CONFIG.firstWaveTicks + 50` times, then `world.raids.ticksToNextWave === null` and no unit has `owner === RAIDERS`.
- [ ] **Step 2:** `npx vitest run tests/matchSlots.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Keep `MatchRules` under about 150 lines by moving the per-slot `Opening` map into a small `SlotOpenings` class (`src/sim/SlotOpenings.ts`) if needed.
- [ ] **Step 4:** Run `npx vitest run tests/matchSlots.test.ts tests/homeAreaPlacement.test.ts tests/raidsOutsideHomeArea.test.ts`, then `npx vitest run`. All green.
- [ ] **Step 5: Commit** `sim: a match lists its players, each slot has its own opening, and commands apply as a slot`

---

### Task 4: Realms — per-slot economy, production and peasants

**Files:**
- Create: `src/sim/IdCounter.ts`, `src/sim/Realm.ts`, `src/sim/Realms.ts`
- Modify: `src/sim/World.ts`, `src/sim/ObjectLifecycle.ts`, `src/sim/WallBuilder.ts`, `src/sim/Population.ts`, `src/sim/WoodcutterTrips.ts`, `src/sim/Peasant.ts`, `src/sim/PeasantView.ts`, `src/sim/WorldArmyHost.ts`
- Test: `tests/realms.test.ts`

**Interfaces:**
- `IdCounter`: `next(): number` (starts at 1), and `peek: number` (the next id, for the checksum).
- `Population` constructor: `(world: PopulationHost, economy: Economy, owner: Owner, ids: IdCounter, claims: TreeClaims)`.
  - `WoodcutterTrips` takes `claims` instead of creating its own.
  - `Peasant` gains `readonly owner: Owner` (constructor param after `id`), and `PeasantView.owner`.
- `Realm` (one slot): `readonly slot`, `readonly economy: Economy`, `readonly production: Production`, `readonly population: Population`.
- `Realms`:
  - Built from `(world: PopulationHost, map, players: readonly number[], homeSlot, homeEconomy: Economy, otherStart: ResourceAmounts, isTreeAt)`. The home slot uses `homeEconomy`, and every other slot gets `new Economy(otherStart)`.
  - `of(slot): Realm | undefined`.
  - `all(): readonly Realm[]` in slot order.
  - `peasants(): Iterable<PeasantView>`: realms in slot order, each ascending by id.
  - `peasantById(id)`.
  - `damagePeasant(id, amount)`.
  - `removeDeadPeasants()`.
- `ObjectLifecycle` followers: `economy`, `production` and `population` are replaced by `realms: Realms`.
  - In `add` and `detach`, an object with an owner whose realm exists gets, in the same fixed order as today: capacity (and refund), then structures, then production, then population. An object without one gets only the global steps.
  - `placeBuilding` spends from `realms.of(owner).economy`.
- `WallBuilder`: `build(command, slot)` and `preview(from, to, slot)` place as `slot` and pay from `realms.of(slot).economy`. `WallSite` gains the slot on `canPlace` and `add`.
- `World.tick()`: `match.tick()`, then for each realm in slot order `population.tick()` and `felling.chop(population.collect(production.tick(…)))`, then `felling.tick()`, `army.tick()` and `wildlife.tick()`. With one realm this is today's order exactly.
- `World`:
  - `economy` and `population` stay as the home slot's views.
  - New `economyOf(slot): EconomyView | null` and `populationOf(slot): PopulationSummary | null`.
  - `peasants()` and `peasantById()` go through `Realms`.
  - `productionState`, `jobSkipTicks` and `productionProgress` find the owner's realm through `objectById(id)?.owner`.
- `WorldArmyHost`: its peasant calls go through `Realms`.

- [ ] **Step 1: Failing tests** `tests/realms.test.ts`, all on `playingWorld()` then `openSlot(world, 1)` unless noted:
  - `slot 1 pays from its own economy`: placing a Hovel as slot 1 lowers `economyOf(1)!.amount(Wood)` by the Hovel's wood cost and leaves `economy.amount(Wood)` unchanged.
  - `storage capacity counts per slot`: slot 1's Stockpile raises `economyOf(1)` capacity. Slot 0's capacity is the same as in a world where slot 1 never built.
  - `slot 1's woodcutter delivers to slot 1`: slot 1 places a WoodcutterHut near trees spawned in its area. After enough ticks (run until `economyOf(1)!.amount(Wood)` rises, capped at 3000 ticks), slot 0's wood is unchanged.
  - `slot 1's peasants spawn at slot 1's Keep and belong to slot 1`: after a slot 1 WoodcutterHut, a peasant with `owner === 1` exists within 6 tiles of (94, 94).
  - `peasant ids are unique across slots`: with a woodcutter for each slot, `new Set(ids).size === ids.length` over `world.peasants()`.
  - `a tree claimed by one slot's woodcutter is not claimed by another's`: build both slots' woodcutters next to a single tree, placed midway outside both areas. Tick until one woodcutter has `treeId` set, then check that the other peasant's `treeId` is not the same.
  - `slot 1 wall line pays from slot 1`: `apply(placeWallLine (88,100)→(92,100), 1)` → ok, with `placed > 0`. Slot 1's stone drops, and slot 0's does not.
  - `a world without a match keeps one realm`: `matchWorld(null).economyOf(0)` is not null, and `economyOf(1)` is null.
- [ ] **Step 2:** `npx vitest run tests/realms.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Keep `World.ts` from growing: the per-realm loops live in `Realms`.
- [ ] **Step 4:** `npx vitest run` → all green. The golden checksum must still pass here, because nothing fed into it has changed yet.
- [ ] **Step 5: Commit** `sim: each player slot has its own economy, production and peasants`

---

### Task 5: The army per owner, and `NotYours`

**Files:**
- Modify: `src/sim/Training.ts`, `src/sim/Army.ts`, `src/sim/ArmyOrders.ts`, `src/sim/ArmyHost.ts`, `src/sim/WorldArmyHost.ts`, `src/sim/ObjectLifecycle.ts`, `src/sim/WorldCommand.ts`, `src/sim/World.ts`
- Test: `tests/armyOwners.test.ts`

**Interfaces:**
- `CommandFailure.reason` gains `'NotYours'`.
- `ArmyHost`: `readonly economy` is replaced by `economyOf(owner: Owner): Economy | null`.
- `Training`: `roomOf(owner): number` and `queuedOf(owner): number`. It knows a Barracks' owner from `object.owner` in `buildingAdded`. A trained unit steps out with its Barracks' owner.
- `Army`:
  - `train(command, slot)`. A Barracks not owned by `slot` → `NotYours`, checked after `NotABarracks`. Room counts only `slot`'s soldiers and queue, and it pays from `economyOf(slot)`.
  - `order(command, slot)`.
  - `soldiersOf(owner): SoldierSummary`. `soldiers` is `soldiersOf(0)`.
- `ArmyOrders.apply(command, slot)`:
  - If any listed id is a living unit whose `owner !== slot` → `NotYours`.
  - Otherwise the units are the living units of `slot`, as before (`NoUnits` when there are none).
  - `orderAttack`'s target must be a living unit whose owner is not `slot` (raider or other player). Otherwise → `UnknownUnit`.
- `ObjectLifecycle.demolish(objectId, slot)`. A buildable object owned by another slot → `NotYours`, with no refund and no change.
- `World.soldiersOf(slot)`.

- [ ] **Step 1: Failing tests** `tests/armyOwners.test.ts` (both slots open, a Barracks for each)
  - `slot 1 trains at its own Barracks and pays from its own stores`: ok. Slot 1's wood drops, and slot 0's does not.
  - `slot 0 may not train at slot 1's Barracks`: → `'NotYours'`, with nothing paid.
  - `soldier room is per slot`: fill slot 0's room, then slot 1 may still train.
  - `a trained soldier belongs to its Barracks' owner`: tick through `UNIT_KINDS[Spearman].trainTicks + 5` ticks, and a unit with `owner === 1` exists.
  - `slot 0 may not order slot 1's soldiers`: → `'NotYours'`, and the unit's order is unchanged.
  - `slot 0 may attack slot 1's soldier`: `orderAttack` as slot 0 at a slot 1 unit → ok.
  - `slot 0 may not attack its own soldier`: → `'UnknownUnit'`.
  - `slot 0 may not demolish slot 1's building`: → `'NotYours'`. The object is still standing, and neither economy changed.
  - `raiders mode is unchanged`: on `playingWorld()` with `raids: true`, `spawnUnit(RAIDERS…)` and `orderAttack` at it as the home slot → ok.
- [ ] **Step 2:** `npx vitest run tests/armyOwners.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run` → all green.
- [ ] **Step 5: Commit** `sim: soldiers, training and orders belong to a slot, and a slot may not command what it does not own`

---

### Task 6: The checksum covers owners and every slot

**Files:**
- Modify: `src/sim/worldChecksum.ts`, `src/sim/matchChecksum.ts`, `tests/worldChecksum.test.ts`
- Test: `tests/worldChecksum.test.ts`

**Interfaces:**
- `worldChecksum` feeds:
  - each realm's amounts and capacities, in slot order (the slot number first);
  - each object's `owner ?? -1` after its facing;
  - each peasant's `owner` after its id;
  - the shared peasant `IdCounter.peek`.
- `feedMatch` feeds, for each playing slot in order: slot, phase index, ticks left, placed flags. Then the free ids and the home areas, as today. Update both doc comments to describe the new byte order.

- [ ] **Step 1: Failing tests**
  - `differs when a building has another owner`: two `matchWorld()` worlds, one placing a Keep as slot 0 at (22, 22), the other placing a slot 1 Keep at (92, 92) and a slot 0 Keep at (22, 22). Their checksums differ. Also, two identical sequences give equal checksums.
  - `differs when only slot 1's stores differ`: two worlds equal except slot 1 placed a Hovel (which pays) → checksums differ.
- [ ] **Step 2:** `npx vitest run tests/worldChecksum.test.ts` → the new tests FAIL.
- [ ] **Step 3:** Implement. Run the file, then re-record the seed-1 golden value and extend its comment chain: "…and again when it started covering owners and every player slot (was 3135353968 before that)."
- [ ] **Step 4:** `npx vitest run` → all green.
- [ ] **Step 5: Commit** `sim: the world checksum covers owners and every player slot`

---

### Task 7: The command inbox and the new layer

**Files:**
- Create: `src/multiplayer/CommandInbox.ts`
- Modify: `src/sim/WorldCommand.ts` (add `PlayerCommand`), `src/game/Game.ts`, `src/game/BuildController.ts`, `src/game/BuildingInput.ts`, `src/game/SelectionController.ts`, `tests/layers.test.ts`, `game-engine/AGENTS.md` (layer table and the `src/multiplayer/` row), root `AGENTS.md` is untouched
- Test: `tests/CommandInbox.test.ts`, `tests/layers.test.ts`

**Interfaces:**
- `PlayerCommand` (sim): `{ readonly slot: number; readonly command: WorldCommand }`.
- `CommandInbox`:
  ```ts
  /** One applied command and the tick it was applied after (world.tickCount at that moment). */
  export interface LoggedCommand extends PlayerCommand { readonly tick: number; }
  export class CommandInbox {
    /** Applies `command` as `slot` to `world` now and logs it (failed ones too). Call for every command from any player. */
    public submit(world: World, slot: number, command: ObjectCommand): ObjectCommandResult;
    public submit(world: World, slot: number, command: WorldCommand): CommandResult;
    /** Every submitted command in order. */
    public get log(): readonly LoggedCommand[];
    /** Forgets the log. Call when a new world is loaded. */
    public clear(): void;
  }
  ```
- `Game` owns one `CommandInbox` and clears it on "New map". It hands the controllers a `send` function: `(world: World, command: WorldCommand) => CommandResult`, with the `ObjectCommand` overload, bound to `inbox.submit(world, world.homeSlot, command)`. `BuildController` takes it as a constructor parameter. `BuildingInput` and `SelectionController` take it in the same way. No `src/game/` code calls `world.apply` any more.
- `tests/layers.test.ts` `FORBIDDEN`:
  - `sim` adds `'multiplayer', 'ai'`.
  - `render`, `ui` and `input` add `'multiplayer', 'ai'`.
  - New entries: `multiplayer: ['render', 'game', 'ui', 'input', 'ai']` and `ai: ['render', 'game', 'ui', 'input', 'multiplayer']`.
- The `AGENTS.md` layer table gains two rows:
  - `src/multiplayer/`: "Connecting players: `CommandInbox`, the one entry point for every player's commands; networking later". May depend on `src/sim/`.
  - `src/ai/`: "The computer player (from PR 3)". May depend on `src/sim/`.

- [ ] **Step 1: Failing tests** `tests/CommandInbox.test.ts`
  - `applies as the given slot`: `submit(world, 1, placeBuilding Keep 92,92)` → ok, with `object.owner === 1`.
  - `logs commands with their tick, failures too`: tick the world 3 times, then submit one valid and one invalid command. `log` has length 2, both entries have `tick === 3`, and the slots and commands are as submitted.
  - `clear empties the log`.
  - In `tests/layers.test.ts`, add a check that `src/game/` has no `.apply(` call on a world. A source scan for `/\bworld\(\)?\.apply\(|currentWorld\(\)\.apply\(/` in `src/game/**` should match nothing.
- [ ] **Step 2:** `npx vitest run tests/CommandInbox.test.ts tests/layers.test.ts` → FAIL.
- [ ] **Step 3:** Implement the inbox, wire `Game` and the controllers, and update the layer test and `AGENTS.md`.
- [ ] **Step 4:** `npx vitest run` → all green.
- [ ] **Step 5: Play check.** Use `preview_start` with the project's launch config. Start a game, place the three opening buildings, then a woodcutter and a Barracks. Train a spearman and order it to move. Everything works as before, and the console shows no errors.
- [ ] **Step 6: Commit** `multiplayer: every player's commands enter the world through one command inbox`

---

### Task 8: Gate

- [ ] **Step 1:** From `game-engine/`: `npm test` → all pass. `npm run build` → type-checks and builds.
- [ ] **Step 2:** Then open the PR with the `pr-description` skill. Its title, body and commits carry no AI or tool attribution.
