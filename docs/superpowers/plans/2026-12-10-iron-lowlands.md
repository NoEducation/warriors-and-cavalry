# Iron Lowlands Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move iron ore ground from the mountain foothills to flat coastal lowland and give it a swamp look. Quarry
ground stays exactly where it is.

**Architecture:** `QuarrySites` gets a placement mode on `SiteConfig`: `'foothill'` (today's search, used by
quarries) and `'lowland'` (new, used by iron). Only the candidate test changes. Flattening, growth, spacing, the
`avoid` rule and `mark` stay shared. The look changes are in the terrain colour code and the minimap colours.

**Tech Stack:** TypeScript (strict), Vitest, three.js (render only).

**Spec:** `docs/superpowers/specs/2026-12-10-iron-lowlands-smiths-knight-design.md`, sections "Map: iron ore in the
lowlands" and "Look: swamp ore ground". This plan is step 1 of the spec's "Two steps"; the smiths and the Knight
get their own plan.

## Global Constraints

- Everything under `src/sim/` stays pure: no `three`, no `Date`/`performance`/`crypto`, `Math` only `floor`,
  `sqrt`, `abs`, `min`, `max`, `imul` (`tests/sim-purity.test.ts`).
- Quarry sites must not change: same tiles for the same seed.
- Iron keeps `coreSize: 3`, `growRadius: 1`, `maxSites: 6`, `minSpacing: 48`, `avoidSpacing: 14`.
- Each 512 × 512 map gets **at least 2** iron sites (seeds 1–20).
- `TileType.IronOre` keeps id 5 and its name ("Iron ore"); no player text changes.
- File names are kebab-case; no new dependencies.
- Commits are prefixed (`sim:`, `render:`, `ui:`, `docs:`) with **no** `Co-Authored-By` or tool attribution.
- Gate before the PR, from `game-engine/`: `npm test` and `npm run build`, both green on the committed HEAD.

## Review Focus

1. **A seed with almost no coast-side grass** (a very rocky or very small island) must still give ≥ 2 sites at 512,
   or the test must fail loudly. The site-count test runs seeds 1–20, not 1–5.
2. **Flattening a core next to the beach** must not push its corners under the sand band, which would leave ore
   tiles that look like beach. Test: every iron ore tile's mean height is above `seaLevel + sandBand`.
3. **A lowland core inside a player's home core** would sit where the opening buildings go. Test: no iron ore tile
   is in any home area's clear core (`tileInAnyCore`).
4. **Trees and animals on the ore.** Ore was always tree-free, and a new location shouldn't change that. The
   existing "free of trees" test stays.
5. **The start-screen showcase map** (smaller than 512) may find no lowland site. That's allowed: no test needs
   iron there, and generation must not throw. Covered by the existing map-generator tests running unchanged.

---

### Task 1: Lowland placement mode for iron sites

**Files:**
- Modify: `game-engine/src/sim/quarry-sites.ts` (the `SiteConfig` interface, `QUARRY_CONFIG`, `carve`, the
  `isFoothill` path, header comment)
- Modify: `game-engine/src/sim/iron-sites.ts` (config values, header comment)
- Test: `game-engine/tests/quarry-sites.test.ts`, `game-engine/tests/iron-sites.test.ts`

**Interfaces:**
- Produces, on `SiteConfig`:
  - `readonly place: 'foothill' | 'lowland'`;
  - `readonly maxLowlandHeight: number`: the highest mean height a lowland core may have; unused by foothill;
  - `readonly minShoreTiles: number`: the fewest Sand or Water tiles in the ring; unused by foothill.
- `QUARRY_CONFIG` gets `place: 'foothill'`, `maxLowlandHeight: 0` and `minShoreTiles: 0`.
- `IRON_SITE_CONFIG` gets `place: 'lowland'`, `maxLowlandHeight: 1.6`, `minShoreTiles: 3` and `ringWidth: 3`.
  These are starting values; Task 2 tunes them.

- [ ] **Step 1: Pin today's quarry ground (before any change)**

In `tests/quarry-sites.test.ts` add `it('keeps quarry ground exactly as before')`. For seeds 1, 2 and 3 at
512 × 512, it builds a 32-bit FNV-1a hash of the indices of every `TileType.Quarry` tile in `map.tiles`, in
ascending order, and `expect(hash).toBe(<value>)`. Run the test once with placeholder values, copy the three
printed hashes into it, and run again: it must PASS on the unchanged code.

Run: `npx vitest run tests/quarry-sites.test.ts`
Expected: PASS

- [ ] **Step 2: Rewrite the iron placement tests for the lowlands**

In `tests/iron-sites.test.ts`:
- Loop over seeds 1–20 (was 1–5).
- Replace `'puts every site at the foot of a mountain'` with `'puts every site on low ground by the sea'`. Every
  site has at least one tile with a Sand or Water tile within 3 tiles (Chebyshev). No tile of the site has Rock
  within 2 tiles. Every tile's `map.tileHeight` is `> MAPGEN_CONFIG.seaLevel + MAPGEN_CONFIG.sandBand` and
  `<= IRON_SITE_CONFIG.maxLowlandHeight + 0.5`.
- Add `'keeps iron ore out of every home core'`: use `generator.generateLayout({ seed, width: 512, height: 512 })`;
  no `TileType.IronOre` tile satisfies `tileInAnyCore(layout.homeAreas, tx, ty)`.
- Keep `'has a few iron sites…'`, `'gives every site room for an Iron mine'` and `'keeps iron ore apart from quarry
  ground and free of trees'` as they are.

Generate each seed's layout once per `describe` and build the world from it with `generator.buildWorld(layout)`,
so the 20 seeds don't run the generator twice.

Run: `npx vitest run tests/iron-sites.test.ts`
Expected: FAIL. `'puts every site on low ground by the sea'` fails: sites are still foothills.

- [ ] **Step 3: Implement the `'lowland'` candidate test in `QuarrySites`**

In `carve`, use `this.config.place === 'lowland' ? this.isLowland(…) : this.isFoothill(…)` for the candidate.
Add `private isLowland(grid: HeightGrid, tx: number, ty: number, classify): boolean`, which is true when:
- every core tile classifies as Grass;
- `max - min <= maxRange` and `mean <= maxLowlandHeight` (from `blockStats`);
- in the ring (`ringWidth` around the core), the count of Sand or Water tiles is `>= minShoreTiles`;
- in the ring, there is no Rock tile.

The candidate grid loop already keeps the ring in bounds. Update the file's header comment and `carve`'s doc
comment: mine ground is either foothill shelves (quarry) or coastal lowland (iron). Set the iron config values listed
under Interfaces, and rewrite the `iron-sites.ts` header: "Iron ore sites: small, rare patches of flat coastal
lowland, just inland of the beach."

- [ ] **Step 4: Run the site tests**

Run: `npx vitest run tests/iron-sites.test.ts tests/quarry-sites.test.ts`
Expected: the quarry pin PASSES. Iron tests PASS, or only `'has a few iron sites…'` fails on some seeds, which
Task 2 fixes. Any other failure is a bug in Step 3.

- [ ] **Step 5: Commit**

```bash
git add game-engine/src/sim/quarry-sites.ts game-engine/src/sim/iron-sites.ts game-engine/tests/quarry-sites.test.ts game-engine/tests/iron-sites.test.ts
git commit -m "sim: iron ore sites on flat coastal lowland instead of foothills"
```

### Task 2: Tune site count, fairness report, pinned checksums

**Files:**
- Modify: `game-engine/src/sim/iron-sites.ts` (tuning values only)
- Create: `game-engine/tests/iron-fairness.test.ts`
- Modify: `game-engine/src/game/determinism-self-test.ts` (`SELF_TEST_EXPECTED`), plus any other test that pins
  map output and now fails

**Interfaces:**
- Consumes: `IRON_SITE_CONFIG.maxLowlandHeight`, `minShoreTiles` and `ringWidth` from Task 1.

- [ ] **Step 1: Tune until every seed has ≥ 2 sites**

Run: `npx vitest run tests/iron-sites.test.ts`
If `'has a few iron sites…'` fails, loosen in this order, one change per run: raise `maxLowlandHeight` in steps of
0.3 up to 2.5; lower `minShoreTiles` to 2, then 1; raise `ringWidth` to 4. Stop at the first setting where all 20
seeds pass. If none pass, stop and report the failing seeds to the owner rather than loosening further. Don't touch
`maxSites`, `minSpacing` or `avoidSpacing`.
Expected: PASS.

- [ ] **Step 2: Write the fairness report**

`tests/iron-fairness.test.ts`, `describe('iron ore fairness')`, one `it('reports the distance from each home area to
the nearest iron ore')`. For seeds 1–20 at 512 × 512 it uses `generateLayout`. For each of the 4 home areas it
computes the Chebyshev distance from the area centre `(cx, cy)` to the nearest `TileType.IronOre` tile. It prints
one `console.info` line per seed (`seed 7: 64 118 201 90`) and a summary line: the min, median and max over all
slots, and the count of slots with no iron within 160 tiles. It asserts only
`expect(nearest).toBeLessThan(Infinity)`, meaning every map has iron at all. This replaces the spec's "path
distance from the Keep" with straight-line distance from the home-area centre, which is cheap and close enough for
a report. Note that in the PR.

Run: `npx vitest run tests/iron-fairness.test.ts`
Expected: PASS. Copy the summary line into the PR notes. If more than a quarter of the slots have no iron within
160 tiles, flag it to the owner in the PR (the spec says not to fix it in this PR).

- [ ] **Step 3: Update pinned outputs**

Run: `npm test`
Expected: the only failures are pinned map/world outputs, for example `determinism-self-test.test.ts` "computes the
pinned checksum". For each, check that the change comes from the new iron sites (the test changes when iron sites
move, and the quarry pin from Task 1 still passes). Then paste the new value, `SELF_TEST_EXPECTED` among them. Any
other failure is a bug: fix it, don't re-pin it.
Re-run: `npm test`. Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add game-engine/src game-engine/tests
git commit -m "sim: tune lowland iron sites, report their fairness, re-pin map checksums"
```

### Task 3: Swamp look for iron ore ground

**Files:**
- Modify: `game-engine/src/render/terrain-color.ts` (the `oreDark` and `oreRust` palette and the
  `TileType.IronOre` case)
- Modify: `game-engine/src/render/terrain-tile-shade.ts` (no quarried chunks on iron ore)
- Modify: `game-engine/src/ui/minimap-colors.ts` (the `TileType.IronOre` entry)
- Modify: `docs/superpowers/specs/2026-12-02-iron-design.md` (one line under Map)
- Test: `game-engine/tests/terrain-corner-color.test.ts`, plus the tile-shade test if one exists
  (`tests/terrain-tile-shade.test.ts`)

**Interfaces:** none new.

- [ ] **Step 1: Write the failing tests**

In `terrain-corner-color.test.ts`:
- keep `'draws iron ore much darker than quarry ground'`;
- add `'draws iron ore as green-brown swamp, not grey rock'`. The ore colour at (4, 3) has `g >= b` and `r > b`, and
  its HSL hue is between 0.08 and 0.30 (brown to olive).

In the tile-shade test, add `'does not cut iron ore into chunks'`: the shade for a `TileType.IronOre` tile is `1`.


Run: `npx vitest run tests/terrain-corner-color.test.ts tests/terrain-tile-shade.test.ts`
Expected: FAIL (the ore is near-black grey; the shade varies).

- [ ] **Step 2: Implement the swamp colours**

In `terrain-color.ts`, replace `oreDark`/`oreRust` with `bogPeat: 0x2f2a1c`, `bogMoss: 0x3d4426`,
`bogWater: 0x1d2324` and `bogRust: 0x5a3a22`. The `IronOre` case starts from peat and mixes in moss on one noise
(`SALT.patch`), darkens toward the water colour on dark pockets of a finer noise (`SALT.dry`,
`smooth(0.62, 0.75, …)`), and adds rust streaks on a third. Reuse the `n(salt, scale, octaves)` noise already in
the function. The exact mix is the builder's call, within the tests. In `terrain-tile-shade.ts`, chunk only
`TileType.Quarry`; iron ore returns `1`. In `minimap-colors.ts`, set `[TileType.IronOre]: [60, 62, 40]`.

In the 2026-12-02 iron design, under "Map: iron ore ground", add: "Superseded 2026-12-10: iron ore is now carved on
coastal lowland with a swamp look; see `2026-12-10-iron-lowlands-smiths-knight-design.md`."

- [ ] **Step 3: Run the tests**

Run: `npx vitest run tests/terrain-corner-color.test.ts tests/terrain-tile-shade.test.ts`
Expected: PASS

- [ ] **Step 4: See it in the game**

Start the preview (`npm run dev`, http://localhost:5180), begin a game, and pan to an iron site along the coast
(the minimap shows the dark olive patches). Take a screenshot for the PR. Check that the ore reads as swamp next to
the beach and grass, and that an Iron mine can still be placed on it.

- [ ] **Step 5: Commit**

```bash
git add game-engine/src/render game-engine/src/ui/minimap-colors.ts game-engine/tests docs/superpowers/specs/2026-12-02-iron-design.md
git commit -m "render: swamp look for iron ore ground on the coast"
```

### Task 4: Gate and PR

- [ ] **Step 1: Run the gate on the committed HEAD**

Run (from `game-engine/`): `npm test`, then `npm run build`
Expected: both exit 0.

- [ ] **Step 2: Open the PR with the `pr-description` skill**

Include: the fairness summary line from Task 2, the screenshot from Task 3, the note that the seed-1 checksum was
re-pinned on purpose, and that the smiths and the Knight follow in the next PR.
