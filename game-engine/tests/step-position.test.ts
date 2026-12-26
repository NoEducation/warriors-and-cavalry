import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WALL_SIZES } from '../src/render/buildings/castle-parts';
import { TOWER_TOP } from '../src/render/buildings/tower-shape';
import { CLIMB_LOOK, stepPosition } from '../src/render/step-position';
import { FORE } from '../src/render/buildings/keep-parts';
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

  it('goes into a keep at its door and is not seen again until it stands on the roof, and the same way out', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const out = new THREE.Vector3();
    const ticks = 20;
    for (const column of [11, 12]) {
      const seen: number[] = [];
      for (let i = 0; i < ticks; i++) {
        const goingIn = stepPosition(world, stepping(column, 14, column, 13, i, ticks), out);
        if (goingIn) seen.push(i);
        if (goingIn) expect(out.y).toBeLessThan(0.3); // on the ground or the door's steps, never up in the air
        if (goingIn) expect(out.z).toBeGreaterThan(10 + FORE.z1);
      }
      expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6]);
      stepPosition(world, stepping(column, 14, column, 13, 6, ticks), out);
      expect(out.x).toBeCloseTo(12); // the middle of the door, from either tile
      for (let i = 1; i < ticks; i++) {
        const comingOut = stepPosition(world, stepping(column, 13, column, 14, i, ticks), out);
        expect(comingOut).toBe(i >= 14);
        if (comingOut) expect(out.y).toBeLessThan(0.3);
      }
    }
  });

  it('goes between two roofs of a keep inside it, out of sight', () => {
    const world = combatWorld();
    const keep = world.spawn(ObjectKind.Keep, 10, 10);
    const out = new THREE.Vector3();
    expect(stepPosition(world, stepping(11, 11, 12, 11, 2, 4), out)).toBe(true); // one flat roof
    const upgraded = { ...keep, upgraded: true };
    const built = Object.create(world, { objectAt: { value: (tx: number, ty: number) => (world.objectAt(tx, ty) ? upgraded : undefined) } }) as typeof world;
    expect(stepPosition(built, stepping(11, 11, 12, 11, 2, 4), out)).toBe(false); // from the corner tower down to the hall
    expect(stepPosition(built, stepping(12, 11, 13, 11, 2, 4), out)).toBe(true);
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
