import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WALL_SIZES } from '../src/render/buildings/castle-parts';
import { TOWER_TOP } from '../src/render/buildings/tower-shape';
import { CLIMB_LOOK, stepPosition } from '../src/render/step-position';
import { ObjectKind } from '../src/sim/object-kind';
import type { WalkerView } from '../src/sim/walker';
import { WalkMode } from '../src/sim/walk-rules';
import { combatWorld } from './combat-world';

/** A walker stepping from (tx, ty) to (nx, ny), `progress` of `ticks` ticks done. */
function stepping(tx: number, ty: number, nx: number, ny: number, progress: number, ticks: number): WalkerView {
  return { id: 1, tx, ty, nextTx: nx, nextTy: ny, stepProgress: progress, stepTicks: ticks, path: [], pathIndex: 0, walkMode: WalkMode.Climb };
}

describe('stepPosition', () => {
  it('walks a plain step straight between the tile centres', () => {
    const world = combatWorld();
    const out = new THREE.Vector3();
    expect(stepPosition(world, stepping(4, 4, 5, 4, 2, 4), out)).toBe(true);
    expect(out.x).toBeCloseTo(5);
    expect(out.z).toBeCloseTo(4.5);
  });

  it('climbs a tower inside: to its foot on the ground, out of sight, then out on top', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Tower, 10, 10);
    const out = new THREE.Vector3();
    const ticks = 20;
    expect(stepPosition(world, stepping(9, 10, 10, 10, Math.floor(ticks * CLIMB_LOOK.enter), ticks), out)).toBe(true);
    expect(out.x).toBeCloseTo(10); // at the tower's foot
    expect(out.y).toBeCloseTo(0);
    expect(stepPosition(world, stepping(9, 10, 10, 10, 10, ticks), out)).toBe(false);
    expect(stepPosition(world, stepping(9, 10, 10, 10, 19, ticks), out)).toBe(true);
    expect(out.y).toBeCloseTo(TOWER_TOP);
    expect(out.x).toBeGreaterThan(10);
  });

  it('walks between a stair and a wall top as a slope, never out of sight', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Wall, 10, 10);
    world.spawn(ObjectKind.Stairs, 9, 10);
    const out = new THREE.Vector3();
    expect(stepPosition(world, stepping(9, 10, 10, 10, 2, 4), out)).toBe(true);
    expect(out.y).toBeCloseTo(WALL_SIZES.walkHeight / 2);
  });
});
