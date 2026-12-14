# Mountain passes and soldiers implementation plan

**Goal** — Match defensible highland routes to movement and make combat readable.

**Architecture** — Share deterministic tile slope math in the simulation. Keep all pose, mesh and flight calculations inside the three.js renderer. Paths below are relative to `game-engine/`.

**Review focus** — Boundary precision, cliffs under one tower corner, unreachable breaches, disappearing targets and arrows at reduced resolution.

### 1. Terrain

- [ ] In `tests/mountain-lift.test.ts` and `tests/walls.test.ts`, exercise the 0.8 boundary, detours, a breach at the only pass, tree and bog access, a 1.2 tower rise and one bad tile. Run with `npx vitest run tests/mountain-lift.test.ts tests/walls.test.ts` to see the gaps.
- [ ] Add shared slope math in `src/sim/terrain-slope.ts`. Use it in `object-index.ts`, `breach.ts` and `placement-rules.ts`. Recheck wall previews, generated routes, determinism and the terrain tests before committing.

### 2. Soldiers

- [ ] Test real strikes, hand placement and the soldier poses in Vitest. Check a killing shot and an attack made during another order.
- [ ] Retain the strike location in `src/sim/unit-view.ts`, `unit.ts`, `unit-walks.ts` and `battlefield.ts`. Implement the soldier gait and timed poses in `src/render/soldier-pose.ts` and `unit-layer.ts`. Pivot equipment around the hand in `peasant-rig.ts`. Run the affected tests before committing.

### 3. Arrows

- [ ] Test flight direction, release, elevation, lifetime and a fatal hit with real meshes. Keep the existing knife and disposal checks.
- [ ] Update `src/render/arrow-flights.ts` and its geometry. Check the visible result in a battle, commit by path and verify with `npm test` and `npm run build` on the final commit.
