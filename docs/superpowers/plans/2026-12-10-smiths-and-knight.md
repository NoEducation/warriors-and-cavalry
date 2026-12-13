# Smiths and the Knight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Iron gets a use. The Blacksmith forges swords and the Armourer makes armour. Each one's worker fetches iron
from storage and carries the finished piece back, and the Barracks trains a Knight for a sword, an armour and food.

**Architecture:**
- Swords and armour become two more `ResourceKind`s, stored and counted like the rest.
- `ProductionInfo` gains an optional `input`. A producer with an input advances only while it *holds* that input,
  and uses it up at the end of each cycle.
- A new `FetchTrips` class (beside `WoodcutterTrips`) walks the worker to storage, takes the iron from the economy
  at pickup, and hands it to the building on return, so `worker-trips.ts` stays small.
- `UnitKind.Knight` joins `UNIT_KIND_LIST`, so the command schema and the training panel pick it up.

**Tech Stack:** TypeScript (strict), Vitest, three.js (render only), Effect Schema (commands; untouched).

**Spec:** `docs/superpowers/specs/2026-12-10-iron-lowlands-smiths-knight-design.md`: sections "Goods: swords and
armour", "Buildings: Blacksmith and Armourer", "Production with an input", "The fetch walk", "Soldier: the Knight",
"Testing". This is step 2 of its "Two steps". Step 1 (lowland iron, and bigger iron fields) is merged or on this
branch.

## Global Constraints

- `src/sim/` stays pure: no `three`, DOM, `Date`, `performance` or `crypto`, and `Math` only `floor`, `sqrt`, `abs`,
  `min`, `max`, `imul`. Per-tick loops run in ascending id order. The world changes only through `World.apply` and
  `World.tick`.
- Every player-facing name or sentence has an English and a Polish entry in `src/i18n/en/` and `src/i18n/pl/`:
  - "swords" / "miecze", "armour" / "zbroje";
  - "Blacksmith" / "Kuźnia", "Armourer" / "Płatnerz", "Knight" / "Rycerz";
  - statuses "needs iron" / "brak żelaza", "fetching iron" / "przynosi żelazo";
  - failures "not enough swords" / "za mało mieczy", "not enough armour" / "za mało zbroi".
- Exact values from the spec:
  - `ResourceKind.Swords = 4`, `ResourceKind.Armour = 5`;
  - base capacity 10 / 10; each Stockpile adds 20 / 20; start amounts 0;
  - Blacksmith: 2 × 2, Grass, costs 40 wood + 10 stone, takes 2 iron per cycle, makes 1 sword per 300 ticks, 120 hit
    points, not gathering;
  - Armourer: 2 × 2, Grass, costs 40 wood + 10 stone, takes 3 iron per cycle, makes 1 armour per 400 ticks, 120 hit
    points, not gathering;
  - Knight: costs 1 sword, 1 armour and 20 food; trains in 200 ticks; 180 hit points; damage 20 every 12 ticks;
    reach 1; sight 6.
- `'toFetch'` is appended to the **end** of `PEASANT_STATES`. New `ObjectKind`s are `Blacksmith: 16` and
  `Armourer: 17`.
- Kebab-case file names, one class per file, explicit return types, a doc comment on every public method, files
  around 150 lines or less. Don't grow `world.ts` (379 lines).
- No new dependencies and no new audio files. Knights reuse the Spearman's voices and melee cues; smiths reuse the
  Iron mine's pick cue.
- Commits are prefixed by area (`sim:`, `render:`, `ui:`, `i18n:`, `docs:`), with **no** `Co-Authored-By` or tool
  attribution.
- Gate before the PR, from `game-engine/`: `npm test` and `npm run build`, both green on the committed HEAD.

## Review Focus

1. **Iron spent but never forged.** If a worker dies on the way back, or its building falls while it carries or
   holds iron, that iron is gone, and nothing may refund it or let it be counted twice. Test: the realm's iron drops
   by exactly 2 per pickup and never comes back. (Task 3.)
2. **Two smiths, one batch of iron.** When two smiths arrive at the store on the same tick with only enough iron for
   one, the lower id takes it and the other waits. Neither takes iron the realm doesn't have. (Task 3.)
3. **Swords storage full.** The Blacksmith must not fetch iron while swords are at capacity. It would otherwise
   strand iron in a building that can't finish. Test: status `storageFull`, and no fetch walk. (Task 2.)
4. **No store reachable.** If every Keep and Stockpile is walled off, the worker waits at work and retries. It must
   not loop or throw. (Task 3.)
5. **Old saves and the self-test.** Worlds without smiths must play exactly as before, apart from the pinned
   checksums changing once because two resources were added. The determinism self-test still "really plays" (both
   slots train soldiers). (Tasks 1 and 6.)

---

### Task 1: Swords and armour as goods

**Files:**
- Modify: `src/sim/resource-kind.ts`, `src/sim/economy.ts` (`ECONOMY_CONFIG`), `src/sim/object-kind.ts` (Stockpile
  `storage`), `src/sim/wall-builder.ts:130` (sum every kind, not three)
- Modify: `src/i18n/en/names.ts`, `src/i18n/pl/names.ts`, `src/i18n/en/failures.ts`, `src/i18n/pl/failures.ts`
- Modify: `src/ui/icons.ts`, `src/ui/icon-shapes.ts` (icons `sword` and `armour`), `src/render/peasant-parts.ts`,
  `src/render/peasant-layer.ts` (bundles), plus the geometry for the two bundle parts where `OreBundle`'s is built
- Modify: `src/game/determinism-self-test.ts` (`SELF_TEST_EXPECTED`), `tests/world-checksum.test.ts` (seed-1 pin)
- Test: `tests/economy.test.ts`, `tests/icons.test.ts`, `tests/peasant-layer.test.ts`, `tests/names.test.ts`

**Interfaces:**
- Produces:
  - `ResourceKind.Swords = 4`, `ResourceKind.Armour = 5`, appended to `RESOURCE_KINDS`;
  - `resources(wood, stone, food, iron = 0, swords = 0, armour = 0): ResourceAmounts`;
  - icon names `'sword'` and `'armour'`;
  - `PeasantPart.SwordBundle` and `PeasantPart.ArmourBundle`.

- [ ] **Step 1: Write the failing tests**
  - `economy.test.ts`, `'stores swords and armour, 10 of each at first, 20 more per Stockpile'`: a new `Economy()`
    has `capacity(ResourceKind.Swords) === 10`, `capacity(ResourceKind.Armour) === 10`, and amount 0 of each.
    After `addCapacity(OBJECT_KINDS[ObjectKind.Stockpile].storage)`, both capacities are 30.
  - `icons.test.ts`: `RESOURCE_ICONS[ResourceKind.Swords] === 'sword'`, `RESOURCE_ICONS[ResourceKind.Armour] ===
    'armour'`, and `iconSvg` of each contains `<svg`.
  - `peasant-layer.test.ts`: a peasant carrying `{ resource: ResourceKind.Swords, amount: 1 }` draws a
    `SwordBundle`; the same pattern as the existing iron-bundle test.

Run: `npx vitest run tests/economy.test.ts tests/icons.test.ts tests/peasant-layer.test.ts`
Expected: FAIL (`ResourceKind.Swords` is undefined).

- [ ] **Step 2: Implement the goods**

Set the values from Global Constraints. In `names.ts` and `failures.ts`, add both kinds in both languages; the
Polish files are typed by the English shape, so `npm run build` catches a missing entry. Draw the icons in
`icon-shapes.ts` (16 × 16, like `iron`): a sword with a cross-guard, and a breastplate. Bundles: a short bundle of
blades and a folded mail shape, built like `OreBundle`. `wall-builder.ts:130` multiplies every kind in
`RESOURCE_KINDS`.

- [ ] **Step 3: Run the tests**

Run: `npx vitest run tests/economy.test.ts tests/icons.test.ts tests/peasant-layer.test.ts tests/names.test.ts`
Expected: PASS

- [ ] **Step 4: Re-pin checksums**

Run: `npm test`
Expected: only `world-checksum.test.ts` ("seed 1 world") and `determinism-self-test.test.ts` ("pinned checksum")
fail, because the checksum feeds every kind in `RESOURCE_KINDS`. Paste the new values. Extend the seed-1 history
comment with "…and again when swords and armour joined the resources (was <old> before that)". Re-run
`npm test`: PASS. Any other failure is a bug, not a re-pin.

- [ ] **Step 5: Commit**

```bash
git add game-engine/src game-engine/tests
git commit -m "sim: swords and armour join the resources, stored in the Keep and Stockpiles"
```

### Task 2: Production that takes an input, and the two smith kinds

**Files:**
- Modify: `src/sim/object-kind.ts` (`ProductionInfo.input`; `ObjectKind.Blacksmith` and `Armourer` with the values from Global Constraints), `src/sim/production.ts`, `src/sim/world-checksum.ts`
  (feed the held input after progress)
- Modify: `src/i18n/en|pl/names.ts` (the two building names; `names.objects` is a `Record<ObjectKind, string>`, so the build needs them now), `src/i18n/en|pl/hud.ts` (statuses `noInput`, `workerFetching`)
- Test: `tests/production.test.ts`

**Interfaces:**
- Produces:
  - `ObjectKind.Blacksmith = 16`: `production: { resource: Swords, cycleTicks: 300, yield: 1, treeRadius: null,
    input: { resource: Iron, amount: 2 } }`; `ObjectKind.Armourer = 17`: Armour, 400 ticks, input 3 iron.
  - `ProductionInfo.input: Load | null` (`Load` from `peasant-view.ts`). Every existing kind gets `input: null`.
  - `ProductionStatus` gains `'noInput'` and `'workerFetching'`.
  - `Production.inputNeeded(buildingId: number): Load | null`: the input the building waits for. It is null when
    the kind takes none, the input is already held, or the output is at capacity.
  - `Production.giveInput(buildingId: number): void`: marks the input held. It throws if `inputNeeded` was null,
    to guard the invariant.
  - `Production.holdsInput(buildingId: number): boolean`, for the checksum.
  - `ProductionState` gains `holdsInput: boolean`.

- [ ] **Step 1: Write the failing tests**

In `production.test.ts`, add a Blacksmith producer the way the file already adds producers (`OBJECT_KINDS[Blacksmith]`:
2 iron in, 1 sword per 300 ticks).
- `'does not advance without its input, and says noInput'`: 5 ticks with the worker present give progress 0,
  status `'noInput'`, and no outputs.
- `'forges once per held input'`: `giveInput`, then 300 ticks, gives exactly one output `{ resource: Swords, amount:
  1 }`; `holdsInput` is false; `inputNeeded` again equals `{ Iron, 2 }`.
- `'asks for no input while its output is full'`: with swords at capacity, `inputNeeded` is null and the status is
  `'storageFull'`. (Review Focus 3.)
- `'leaves buildings without an input as before'`: an existing producer such as the Quarry ticks exactly as
  today, and its `inputNeeded` is null.

Run: `npx vitest run tests/production.test.ts`
Expected: FAIL (`giveInput` is not a function).

- [ ] **Step 2: Implement**

Add the two kinds and their English and Polish names and status texts (Global Constraints). `Producer` gains `holds: boolean`. In `status(p)`: a full output gives `storageFull` first, then
`p.info.input && !p.holds` gives `noInput`. In `tick`, when a cycle completes, set `holds = false`. In
`world-checksum.ts`, right after `production.progress`, feed `production.holdsInput ? 1 : 0`. That changes the pins
once (Step 3).

- [ ] **Step 3: Run the tests, then re-pin**

Run: `npx vitest run tests/production.test.ts`. Expected: PASS.
Run: `npm test`. Expected: only the two pinned checksums fail. Re-pin them as in Task 1 Step 4, with the history
note "…when it started covering held inputs". PASS.

- [ ] **Step 4: Commit**

```bash
git add game-engine/src game-engine/tests
git commit -m "sim: the Blacksmith and Armourer kinds, production that waits for an input and uses it up each cycle"
```

### Task 3: The fetch walk

**Files:**
- Create: `src/sim/fetch-trips.ts` (`FetchTrips`)
- Modify: `src/sim/peasant-view.ts` (append `'toFetch'`), `src/sim/peasant.ts` (transitions),
  `src/sim/worker-trips.ts` (delegate), `src/sim/jobs.ts` (`status`: `toFetch` → `'workerFetching'`),
  `src/sim/population.ts` and `src/sim/realm.ts` (pass `production` to `Population` → `WorkerTrips`)
- Test: `tests/fetch-trips.test.ts`

**Interfaces:**
- Consumes: `Production.inputNeeded` and `giveInput` (Task 2); `StoragePlaces.candidatesFor` and `has`;
  `Economy.amount` and `spend`.
- Produces:
  - `interface InputHolder { inputNeeded(buildingId: number): Load | null; giveInput(buildingId: number): void }`
    in `fetch-trips.ts`. `Production` satisfies it structurally.
  - `class FetchTrips`, constructed with `(world: PopulationHost, stores: StoragePlaces, economy: Economy, inputs:
    InputHolder, walker: StepWalker)`. Its methods:
    - `wantsToFetch(p: Peasant): boolean`: in `'working'`, `inputNeeded` is non-null, and the realm holds at least
      its amount;
    - `startFetch(p: Peasant): void`;
    - `tick(p: Peasant): void`, for state `'toFetch'`;
    - `arriveWithInput(p: Peasant): boolean`, called on arrival at work: it hands any carried input to the
      building and returns true if it did.
  - `Peasant` gains:
    - `headToFetch(): void` (working → toFetch);
    - `carryInput(load: Load): void` (toFetch → toWorkBack, with the load);
    - `returnEmpty(): void` (toFetch → toWorkBack, no load);
    - `handInput(): Load | null` (clears the load, keeps the state).

- [ ] **Step 1: Write the failing tests**

`tests/fetch-trips.test.ts` uses a real `World` on a small flat grass map with a Keep (the storage place) and a
Blacksmith (Task 2), set up the way `population.test.ts` sets up a working building. It ticks `World.tick()` and
reads the peasant through `world.peasants()`. Tests:
- `'walks to storage, takes the iron there, and brings it back'`: with 10 iron, the worker reaches `'toFetch'`.
  Iron stays 10 until it stands at the Keep, then drops to 8 on that tick. It walks back in `'toWorkBack'` carrying
  `{ Iron, 2 }`. On arrival the load is null and the building `holdsInput`.
- `'forges a sword from the iron it fetched'`: ticking until the cycle ends puts 1 sword in the economy, delivered
  by the same worker through the normal `toStore` trip.
- `'stays at work while the realm has too little iron'`: with 1 iron, the worker stays `'working'` and the
  building shows `'noInput'`. Adding 1 more iron sends it out.
- `'lets the lower id take the last iron'`: two smiths, 2 iron, both workers arriving on the same tick. Arrange it
  by placing both at the same distance and asserting that their arrival ticks are equal. Iron ends at 0, the lower
  peasant id carries the load, and the other waits (`waitTicks > 0`) and then walks back empty. (Review Focus 2.)
- `'loses the iron when its carrier dies'`: kill the carrier through the path raiders use (`Realms.damagePeasant`,
  reached the way `population.test.ts` damages peasants) while it carries iron. Iron stays 8, nothing is refunded, and the next worker starts
  with no input. (Review Focus 1.)
- `'loses held iron when the building is demolished'`: demolish while `holdsInput`. Only the building refund comes
  back: 20 wood, 5 stone, 0 iron. (Review Focus 1.)
- `'re-plans when its store falls mid-walk'`: a Keep and a Stockpile; demolish the target Stockpile during
  `'toFetch'`. The worker ends at the Keep and takes the iron there.
- `'waits at work when no store is reachable'`: wall the Keep in (or have no Keep, if the world allows it). The
  worker stays `'working'` or waits with `waitTicks > 0`, nothing throws over 500 ticks, and iron doesn't change.
  (Review Focus 4.)

Run: `npx vitest run tests/fetch-trips.test.ts`
Expected: FAIL (`'toFetch'` is never reached).

- [ ] **Step 2: Implement `FetchTrips` and the peasant transitions**

`WorkerTrips.tick` routes `'toFetch'` to `fetches.tick(p)`. In `'working'`, it calls
`if (fetches.wantsToFetch(p)) fetches.startFetch(p)` before the woodcutter tick. `tickToWork` calls
`fetches.arriveWithInput(p)` on arrival before `arriveAtWork`.

`startFetch` plans one walk toward `stores.candidatesFor(input.resource)` with `targetTiles`/`targetAtWalkEnd`, like
`planDelivery`. With no way, it calls `p.waitToRetry()` and stays `'working'`.

`tick` in `'toFetch'`:
- re-plan if the target store is gone or the next step is blocked;
- on arrival, `economy.spend(resources-of(input))`. If it succeeds, `p.carryInput(input)` and walk to work. If it
  fails and `waitTicks` is 0, `p.waitToRetry()`. If it fails after a wait, `p.returnEmpty()` and walk to work.

`Jobs.status` maps `toFetch` to `'workerFetching'`. Keep `worker-trips.ts` near 150 lines.

- [ ] **Step 3: Run the tests**

Run: `npx vitest run tests/fetch-trips.test.ts tests/population.test.ts tests/realms.test.ts`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add game-engine/src game-engine/tests
git commit -m "sim: smith workers walk to storage for iron and carry it back to forge"
```

### Task 4: The Blacksmith and the Armourer on the build bar and on screen

**Files:**
- Modify: `src/ui/build-tool.ts` (Industry tab: Blacksmith on `KeyF`, Armourer on `KeyM`, after the Iron mine)
- Create: `src/render/buildings/blacksmith-shape.ts`, `src/render/buildings/armourer-shape.ts`; Modify:
  `src/render/building-mesh-factory.ts`
- Modify: `src/ui/icon-shapes.ts`, `src/ui/icons.ts` (build-bar icons `anvil` and `breastplate-stand`),
  `src/render/peasant-look.ts` (smiths hold the `Pick`), `src/audio/worker-sounds.ts` (`SoundCue.Pick`)
- Test: `tests/world.test.ts` (placement), `tests/build-tool.test.ts`, `tests/building-mesh-factory.test.ts`,
  `tests/fetch-trips.test.ts`

**Interfaces:**
- Consumes: `ObjectKind.Blacksmith` and `Armourer` (Task 2); `FetchTrips` (Task 3).
- Produces: build tools and the icon names `anvil` and `breastplate-stand`.

- [ ] **Step 1: Write the failing tests**
  - `world.test.ts`, `'places a Blacksmith on grass for 40 wood and 10 stone, not on iron ore'`: `canPlace` is ok
    on grass; on an iron ore tile it is not ok, failing with the same reason any non-mine building gets on mine
    ground today; after `apply`, wood is down 40 and stone down 10. Do the same for the Armourer.
  - `build-tool.test.ts`: both appear in the Industry category with keys `KeyF` and `KeyM`, and every key in the
    table is still unique.
  - `building-mesh-factory.test.ts`: both kinds build a non-empty mesh. Follow the existing per-kind test.
  - `fetch-trips.test.ts`: `'an Armourer turns 3 iron into 1 armour'`, end to end.

Run: `npx vitest run tests/world.test.ts tests/build-tool.test.ts tests/building-mesh-factory.test.ts tests/fetch-trips.test.ts`
Expected: FAIL (no build tool for the Blacksmith; the mesh factory has no shape for it).

- [ ] **Step 2: Implement**

Shapes, built with `shape-builder`/
`prop-parts` like `iron-mine-shape.ts`:
- Blacksmith: an open-fronted timber workshop with a stone chimney, an anvil and an ember-glow block in the forge;
- Armourer: a timber workshop with a breastplate on a stand outside.


- [ ] **Step 3: Run the tests, then the build**

Run: `npx vitest run tests/world.test.ts tests/build-tool.test.ts tests/building-mesh-factory.test.ts tests/fetch-trips.test.ts`, then `npm run build`
Expected: PASS, and the build exits 0 (it type-checks the Polish entries).

- [ ] **Step 4: See it in the game**

Run the preview: the `start-screen-5181` config, or `warriors-and-cavalry` if port 5180 is free. Play vs computer,
build a Keep, an Iron mine on swamp ore, a Stockpile and a Blacksmith. Use `__debug` to add iron if you need to.
Watch a worker fetch iron and a sword reach the resource bar. Screenshot the Blacksmith for the PR.

- [ ] **Step 5: Commit**

```bash
git add game-engine/src game-engine/tests
git commit -m "render, ui: build the Blacksmith and the Armourer, and see them work"
```

### Task 5: The Knight

**Files:**
- Modify: `src/sim/unit-kind.ts` (`Knight: 3`, its info, appended to `UNIT_KIND_LIST`)
- Modify: `src/i18n/en|pl/names.ts` (units)
- Modify: `src/ui/icons.ts`, `src/ui/icon-shapes.ts` (`UNIT_ICONS[Knight] = 'knight'`), `src/audio/voices.ts`
  (`[UnitKind.Knight]: 'spearman'`)
- Modify: `src/render/peasant-parts.ts` (`KnightHelm`, `Sword`, `HeaterShield`, `Plate`), `src/render/unit-layer.ts`
  (`pushFigure` draws a Knight), plus the part geometry next to the existing `Helmet` and `Shield`
- Test: `tests/army.test.ts`, `tests/training.test.ts`, `tests/unit-layer.test.ts`, `tests/icons.test.ts`

**Interfaces:**
- Consumes: `ResourceKind.Swords` and `Armour` (Task 1).
- Produces: `UnitKind.Knight = 3`.

- [ ] **Step 1: Write the failing tests**
  - `army.test.ts`, `'trains a Knight for a sword, an armour and 20 food'`: given a Barracks and a stock of 1 sword,
    1 armour and 20 food, `trainUnit` with `unitKind: UnitKind.Knight` succeeds and leaves 0 / 0 / 0. With no
    sword, it fails `'NotEnoughResources'` and `economy.missing(UNIT_KINDS[Knight].cost) === ResourceKind.Swords`.
  - `training.test.ts`: a queued Knight steps out after 200 ticks.
  - `army.test.ts`, `'a Knight beats a Spearman one on one'`: one Knight and one Spearman of different owners,
    adjacent and ordered to attack each other. After at most 400 ticks the Spearman is dead and the Knight has at
    least 180 − 60 hit points left.
  - `unit-layer.test.ts`: a Knight pushes `KnightHelm`, `Sword`, `HeaterShield` and `Plate`, and no `Spear`.
  - `icons.test.ts`: `UNIT_ICONS[UnitKind.Knight] === 'knight'`.

Run: `npx vitest run tests/army.test.ts tests/training.test.ts tests/unit-layer.test.ts tests/icons.test.ts`
Expected: FAIL (`UnitKind.Knight` is undefined).

- [ ] **Step 2: Implement**

Use the values from Global Constraints. Turn `pushFigure`'s `if (kind === Archer) … else …` into a `switch` with a
Knight case: a plate torso part in a steel tint with the owner's tunic as a surcoat stripe, a closed helm, a
sword, and a heater shield in the owner's `palette.shield`. Any other `UnitKind.Archer` checks (`sound-cues.ts`,
`reach-rings.ts`, `arrow-flights.ts`) stay as they are: a Knight is melee. The Polish name is "Rycerz".

- [ ] **Step 3: Run the tests, then the build**

Run: `npx vitest run tests/army.test.ts tests/training.test.ts tests/unit-layer.test.ts tests/icons.test.ts`, then `npm run build`
Expected: PASS, and the build exits 0.

- [ ] **Step 4: See it in the game**

In the preview, give the realm 1 sword, 1 armour and food through `__debug`, train a Knight at a Barracks, and
screenshot it beside a Spearman.

- [ ] **Step 5: Commit**

```bash
git add game-engine/src game-engine/tests
git commit -m "sim, render, ui: the Knight, trained for a sword, an armour and food"
```

### Task 6: Gate and PR

- [ ] **Step 1: Run the gate on the committed HEAD**

Run (from `game-engine/`): `npm test`, then `npm run build`
Expected: both exit 0. `determinism-self-test` "really plays" passes (Review Focus 5). A timing test such as
`path-finder` "gives up after the expansion limit" can fail under load: re-run that file alone and say so in the
PR. Never call a failing gate green.

- [ ] **Step 2: Open the PR with the `pr-description` skill**

Include:
- screenshots of the Blacksmith, the Armourer and a Knight;
- the fetch-walk diagram;
- the re-pinned checksums;
- the bigger iron fields commit, explained as an owner request after play;
- what's left out: computer opponent use, horses, an Armoury.
