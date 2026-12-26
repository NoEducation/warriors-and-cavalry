import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/sim/game-map';
import { isPeak, MOUNTAIN_CONFIG } from '../src/sim/mountain-lift';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { TileType } from '../src/sim/tiles';
import { UnitKind } from '../src/sim/unit-kind';
import { WalkClass } from '../src/sim/walk-rules';
import { World } from '../src/sim/world';
import { run, runUntil } from './combat-world';

/** A 20 x 20 rock world, flat at 6, with a peak ridge (corners x 9..11 at peak height + 1) across all of it but row 0. */
function ridgeWorld(crest = MOUNTAIN_CONFIG.peakHeight + 1): World {
  const heights = new Float32Array(21 * 21).fill(6);
  for (let cy = 2; cy <= 20; cy++) for (let cx = 9; cx <= 11; cx++) heights[cy * 21 + cx] = crest;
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
    expect(world.canPlace(ObjectKind.LowWall, 9, 10)).toEqual({ ok: false, reason: 'BadTerrain' });
    expect(world.canPlace(ObjectKind.LowWall, 4, 10).ok).toBe(true);
  });
});

describe('mountain passes', () => {
  it('takes the pass around a cliff below peak height even with a walkable plateau above it', () => {
    const world = ridgeWorld(9);
    expect(world.isWalkable(9, 10)).toBe(true);
    const soldier = world.spawnUnit(0, UnitKind.Knight, 4, 15);
    world.apply({ type: 'orderMove', unitIds: [soldier.id], tx: 15, ty: 15 });
    runUntil(world, () => soldier.tx === 9, 400);
    expect(soldier.ty).toBe(0);
    runUntil(world, () => soldier.tx === 15 && soldier.ty === 15, 400);
    expect(world.walkClass(8, 10)).toBe(WalkClass.Blocked);
    expect(world.canPlace(ObjectKind.LowWall, 8, 10)).toEqual({ ok: false, reason: 'TooSteep' });
  });

  it('sends raiders to break the wall across the only pass', () => {
    const world = ridgeWorld(9);
    world.spawn(ObjectKind.Keep, 14, 12);
    const wall = world.spawn(ObjectKind.Wall, 9, 0);
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, 4, 15);
    world.tick();
    expect(raider.target).toEqual({ type: 'building', id: wall.id });
    runUntil(world, () => world.buildingHitPoints(wall.id)!.current < 150, 500);
    expect(raider.ty).toBeLessThanOrEqual(1);
  });

  it('keeps ordinary uneven ground, trees and iron bogs open to soldiers', () => {
    const heights = new Float32Array(14);
    heights[3] = 0.55;
    const { Grass, IronOre, Sand, Quarry } = TileType;
    const world = new World(new GameMap(6, 1, 1, heights, new Uint8Array([Grass, IronOre, Grass, Grass, Quarry, Sand])));
    world.spawn(ObjectKind.Tree, 3, 0);
    const soldier = world.spawnUnit(0, UnitKind.Spearman, 0, 0);
    world.apply({ type: 'orderMove', unitIds: [soldier.id], tx: 5, ty: 0 });
    runUntil(world, () => soldier.tx === 5, 100);
    expect(world.canPlace(ObjectKind.LowWall, 1, 0).ok).toBe(false);
    expect(world.canPlace(ObjectKind.LowWall, 3, 0).ok).toBe(false);
  });
});
