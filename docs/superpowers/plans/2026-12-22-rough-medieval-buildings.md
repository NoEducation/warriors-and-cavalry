# Rough Medieval Buildings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remake the 14 building models with rough 12th–13th century geometry.

**Architecture:** New part builders (`rough-*.ts`) make irregular stone, timber, daub and thatch, and add them to the
existing `ShapeBuilder`. Shapes move to them one at a time; an old part goes when its last user does.

**Tech Stack:** TypeScript, three.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-rough-medieval-buildings-design.md`

## Global Constraints

- One merged mesh per building, inside its footprint, reaching 1.5 below the floor. `src/sim/` is not touched.
- Irregularity only from `hash2(salt, index, 0)`; never `Math.random`.
- Triangle limits: Wall 640, Keep 6500 (upgraded 9000), other buildings 5000.
- Files under about 150 lines, kebab-case, doc comments on public functions, no new dependencies.
- Commits carry no AI attribution.

## Review Focus

- An upgraded Keep: stays inside its footprint and budget.
- A rebuilt model: identical to the first one (deterministic).
- Soldiers on the keep roof: no stone pokes above the walk inside the parapet.
- The hovel's roof: daub never shows through the thatch from above.
- The placement ghost and owner banner: still work with the new models.

### Task 1: Rough parts

**Files:** create `src/render/buildings/rough-{geometry,masonry,timber,thatch}.ts`; test `tests/rough-parts.test.ts`

**Produces:**
- `jitter(salt: number, index: number, amount: number): number` in `-amount..amount`
- `roughBox(spec: BoxSpec, amount: number, salt: number): THREE.BufferGeometry` (corners moved inward only)
- `addMasonry(shape, wall: BoxSpec, options: { salt; courseHeight; stoneLength; proud; color? }): void`
- `addBatter(shape, wall: BoxSpec, height: number, spread: number): void`
- `addHewnBeam(shape, from: Vec3, to: Vec3, thickness: number, salt: number, color?): void`
- `addDaubWall(shape, wall: BoxSpec, face: WallFace, salt: number): void`
- `addSaggingThatch(shape, wall: BoxSpec, rise: number, overhang: number, salt: number): void`

- [x] Write failing tests: two builds have equal positions; `roughBox` stays in its spec; masonry stays within `proud`
  of its wall; thatch covers the whole wall box from above and its ridge sags in the middle.
- [x] Run `npx vitest run tests/rough-parts.test.ts`; expect failure, implement, expect a pass. Commit.

### Task 2: Hovel

**Files:** modify `hovel-shape.ts`, `shape-parts.ts`, `building-material.ts`, `tests/building-mesh-factory.test.ts`

- [x] Raise budgets to the limits above and the Hovel's detail floor to 1500; expect failure.
- [x] Remake the Hovel: rubble footing, crooked frame, daub with a wattle patch, plank door, shutters, sagging thatch,
  smoke hole, props. Run the test; expect a pass. Commit.

### Task 3: Keep

**Files:** modify `keep-shape.ts`; create `keep-tower.ts` for the upgrade; test `tests/building-mesh-factory.test.ts`

- [x] Raise the Keep's detail floor to 3500; add tests for the upgraded Keep's footprint and budget and for a clear
  walk; expect failure.
- [x] Remake the Keep: masonry, sloped base, round-arched door and windows, chipped battlements. Expect a pass. Commit.
- [x] Run `npm test` and `npm run build`, take screenshots, and **stop for the owner's look**.

### Task 4: Castle pieces

- [x] Wall, Gate, Tower, Stairs, with galleries on the Tower and Gate and ironbound Gate doors. The existing join,
  passage, parapet and raycast tests stay green; Wall at most 640 triangles. Commit per piece.

### Task 5: Houses and workshops

- [x] WoodcutterHut, Barracks, Blacksmith, Armourer, SiegeWorkshop (thatch, not tiles). Commit per building.

### Task 6: Work sites

- [x] Quarry, WheatFarm (the soil top stays clear for the crop), IronMine. Commit per building.

### Task 7: Finish

- [x] Delete parts nobody uses. Compare the frame time of a castle with 200 walls before and after.
- [x] Commit, then run `npm test` and `npm run build` on that HEAD.
