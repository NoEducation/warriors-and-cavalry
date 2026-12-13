import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/sim/game-map';
import { isPeak, MOUNTAIN_CONFIG } from '../src/sim/mountain-lift';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { UnitKind } from '../src/sim/unit-kind';
import { WalkClass } from '../src/sim/walk-rules';
import { World } from '../src/sim/world';
import { run } from './combat-world';

/** A 20 x 20 rock world, flat at 6, with a peak ridge (corners x 9..11 at peak height + 1) across all of it but row 0. */
function ridgeWorld(): World {
  const heights = new Float32Array(21 * 21).fill(6);
  for (let cy = 2; cy <= 20; cy++) for (let cx = 9; cx <= 11; cx++) heights[cy * 21 + cx] = MOUNTAIN_CONFIG.peakHeight + 1;
  return new World(new GameMap(20, 20, 1, heights, new Uint8Array(20 * 20).fill(TileType.Rock)));
}

describe('mountain peaks', () => {
  it('are the tiles higher than the peak height', () => {
    const { map } = ridgeWorld();
    expect(isPeak(map, 9, 10)).toBe(true);
    expect(isPeak(map, 8, 10)).toBe(false); // the slope below: two corners up, two down
    expect(isPeak(map, 9, 0)).toBe(false);
    expect(isPeak(map, -1, 0)).toBe(false);
  });

  it('cannot be walked over', () => {
    const world = ridgeWorld();
    expect(world.walkClass(9, 10)).toBe(WalkClass.Blocked);
    expect(world.walkClass(4, 10)).toBe(WalkClass.Ground);
  });

  it('send soldiers the long way round, never across', () => {
    const world = ridgeWorld();
    const id = world.spawnUnit(0, UnitKind.Spearman, 4, 15).id;
    world.apply({ type: 'orderMove', unitIds: [id], tx: 15, ty: 15 });
    let crossedPeak = false;
    for (let i = 0; i < 600; i++) {
      run(world, 1);
      const u = world.unitById(id)!;
      if (isPeak(world.map, u.tx, u.ty)) crossedPeak = true;
    }
    const u = world.unitById(id)!;
    expect(crossedPeak).toBe(false);
    expect([u.tx, u.ty]).toEqual([15, 15]);
  });

  it('cannot be built on, not even with walls', () => {
    const world = ridgeWorld();
    expect(world.canPlace(ObjectKind.Wall, 9, 10)).toEqual({ ok: false, reason: 'BadTerrain' });
    expect(world.canPlace(ObjectKind.Wall, 4, 10).ok).toBe(true);
  });
});
