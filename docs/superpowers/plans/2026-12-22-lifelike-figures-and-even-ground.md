# Lifelike Figures and Even Ground Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Real-looking people and animals, real grass, and level lowlands with real mountains.

**Architecture:** `evenGround` reshapes the hill noise in the map generator. Figures stay instanced parts, but limbs
split into an upper and a lower part and profiles get smooth normals. Grass is one instanced mesh that follows the camera.

**Tech Stack:** TypeScript, three.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-lifelike-figures-and-even-ground-design.md`

## Global Constraints

- Models are built in code; no new dependencies. Light, sky and fog stay as they are.
- `src/sim/` uses only the allowed `Math` members. Irregularity only from `hash2`.
- Figures stay under 0.9 tall with their feet at y = 0. One draw call per part.
- Files under about 150 lines, kebab-case, doc comments on public functions. Commits carry no AI attribution.

## Review Focus

- A figure lying dead: knees and elbows stay straight and nothing sinks through the ground at once.
- An archer at full draw: the arrow still leaves from the bow hand.
- A building placed or demolished in the grass: tufts go and come back.
- Soldiers on walls: their shadow lies on the walk, not on the ground below.
- A small or non-square map, and the camera at the map's edge: no grass outside the map or in the sea.

### Task 1: Even ground

**Files:** create `src/sim/even-ground.ts`; modify `map-generator.ts`, `determinism-self-test.ts`; test `tests/even-ground.test.ts`

**Produces:** `evenGround(hill: number): number`

- [x] Tests: unchanged up to 0.6; never falls; at most 1.3 at the mountain foot (4.4); equals the noise from 6.8; on
  seeds 1-3 at 512, 90 % of grass tiles have a corner range below 0.2.
- [x] Implement, fix tests that pinned old maps after checking each is only a changed map, update `SELF_TEST_EXPECTED`.

### Task 2: Bending people

**Files:** modify `figure-profile.ts`, `peasant-parts.ts`, `peasant-rig.ts`, `peasant-pose.ts`, `soldier-pose.ts`,
`peasant-meshes.ts`, `peasant-layer.ts`, `unit-layer.ts`; create part files per group; test the matching test files

**Produces:** parts `Shin` and `Forearm`; `Pose.leftKnee/rightKnee/leftElbow/rightElbow?: number` (radians, 0 straight)

- [x] Tests: a bent knee moves the foot back and keeps the shin joined at the knee; the tool follows the forearm; the
  bow arm is straight at release; every part has unit normals and stays under 700 triangles.
- [x] Remake the body, the peasant's hat and hood, and the Spearman's and Archer's gear.

### Task 3: Deer

**Files:** modify `animal-parts.ts`, `animal-meshes.ts`, `animal-layer.ts`, `animal-pose.ts`; test `tests/animal-layer.test.ts`

- [x] Tests: a lower leg per leg; hooves reach y = 0 when standing; the deer's muzzle reaches the ground when grazing.

### Task 4: Shadows under figures

**Files:** create `src/render/figure-shadows.ts`; test `tests/figure-shadows.test.ts`

- [x] Tests: one patch per visible figure at its feet; none for hidden units.

### Task 5: Grass

**Files:** create `src/render/grass-geometry.ts`, `grass-material.ts`, `grass-layer.ts`; modify `terrain-color.ts`,
`terrain-detail-shader.ts`, `world-view.ts`, `game.ts`; test `tests/grass-layer.test.ts`

- [x] Tests: tufts only on Grass tiles without a building; gone after a placement, back after a demolition; none when the
  camera is far; same place gives the same tufts.

### Task 6: Show the samples

- [x] Screenshots of each sample in the game; frame time before and after; full tests and build. **Stop for the owner's yes.**

Measured in the dev build, 200 soldiers in view, median time to draw a frame and read it back (before → after): camera
at 12: 11–13 → 17–21 ms; at 30: about 10.5 → 13–16 ms; at 60: 12–13 → 12 ms. Updating the layers: 6–7 → 5–6 ms. To get
there, figures outside the camera's view are no longer drawn (`figure-view.ts`), and lighter shapes stand in beyond a
camera distance of 24.

### Task 7: The rest

- [x] Knight, Berserker, tools and bundles, wolf, in the approved look. Same tests as Tasks 2 and 3.
- [x] Screenshots, frame time, full gate, spec's measured numbers.

The owner approved the look on 2026-12-22. An army of all four kinds of soldier costs the same to draw as Spearmen and
Archers alone (200 soldiers: 8–9 against 9–12 ms at camera distance 12, 6.5–7 against 6–6.5 ms at 30, in a small pane, so
not comparable with the numbers of Task 6).
