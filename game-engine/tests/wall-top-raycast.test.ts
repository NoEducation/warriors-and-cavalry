import { describe, expect, it } from 'vitest';
import { raycastHeightfield } from '../src/render/heightfield-raycast';
import { raycastWallTop, wallRun } from '../src/render/wall-top-raycast';
import { WALL_SIZES } from '../src/render/buildings/castle-parts';
import { ObjectKind } from '../src/sim/object-kind';
import { combatWorld } from './combat-world';

/** A unit vector from `from` towards `to`. */
function towards(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const len = Math.hypot(d.x, d.y, d.z);
  return { x: d.x / len, y: d.y / len, z: d.z / len };
}

describe('raycastWallTop', () => {
  it('picks the wall walk a slanted ray passes over, though the ground it reaches lies behind the wall', () => {
    const world = combatWorld();
    for (let ty = 4; ty <= 14; ty++) world.spawn(ObjectKind.Wall, 10, ty);
    const origin = { x: 2, y: 12, z: 9.5 };
    // Aimed at the middle of the wall walk of (10, 9): the ground under that ray lies beyond the wall.
    const dir = towards(origin, { x: 10.5, y: WALL_SIZES.walkHeight, z: 9.5 });
    const ground = raycastHeightfield(world.map, origin, dir, 1000)!;
    expect(ground.tx).toBeGreaterThan(10);
    const t = Math.hypot(ground.point.x - origin.x, ground.point.y - origin.y, ground.point.z - origin.z);
    expect(raycastWallTop(world, origin, dir, t, ground.point.y)).toMatchObject({ tx: 10, ty: 9 });
  });

  it('finds nothing when the ray passes no wall', () => {
    const world = combatWorld();
    const origin = { x: 2, y: 12, z: 9.5 };
    const dir = towards(origin, { x: 10.5, y: 0, z: 9.5 });
    const ground = raycastHeightfield(world.map, origin, dir, 1000)!;
    const t = Math.hypot(ground.point.x - origin.x, ground.point.y - origin.y, ground.point.z - origin.z);
    expect(raycastWallTop(world, origin, dir, t, ground.point.y)).toBeNull();
  });
});

describe('wallRun', () => {
  it('collects the joined wall and tower tops, corners included, from the hovered tile', () => {
    const world = combatWorld();
    for (const [tx, ty] of [[5, 5], [6, 5], [7, 6], [20, 20]]) world.spawn(ObjectKind.Wall, tx, ty);
    const run = wallRun(world, 5, 5, 100);
    expect(run[0]).toEqual({ tx: 5, ty: 5 });
    expect(run.map((t) => `${t.tx},${t.ty}`).sort()).toEqual(['5,5', '6,5', '7,6']);
    expect(wallRun(world, 1, 1, 100)).toEqual([]);
    expect(wallRun(world, 5, 5, 2)).toHaveLength(2);
  });
});
