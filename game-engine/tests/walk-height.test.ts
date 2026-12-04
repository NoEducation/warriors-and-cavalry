import { describe, expect, it } from 'vitest';
import { WALL_SIZES } from '../src/render/buildings/castle-parts';
import { keepRoofAt } from '../src/render/buildings/keep-shape';
import { TOWER_TOP } from '../src/render/buildings/tower-shape';
import { floorHeight } from '../src/render/floor-height';
import { onRoof, walkHeight } from '../src/render/walk-height';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

/** A 16 x 16 grass world whose ground rises 0.1 per tile toward +x. */
function slopedWorld(): World {
  const heights = new Float32Array(17 * 17);
  for (let cy = 0; cy <= 16; cy++) for (let cx = 0; cx <= 16; cx++) heights[cy * 17 + cx] = cx * 0.1;
  return new World(new GameMap(16, 16, 1, heights, new Uint8Array(16 * 16).fill(TileType.Grass)));
}

describe('walkHeight', () => {
  it('is the ground on open tiles and stairs, the wall walk on a wall, the parapet on a tower', () => {
    const world = slopedWorld();
    world.spawn(ObjectKind.Wall, 5, 5);
    world.spawn(ObjectKind.Stairs, 4, 5);
    world.spawn(ObjectKind.Tower, 8, 8);
    expect(walkHeight(world, 2, 2)).toBeCloseTo(world.map.tileHeight(2, 2));
    expect(walkHeight(world, 4, 5)).toBeCloseTo(world.map.tileHeight(4, 5));
    expect(walkHeight(world, 5, 5)).toBeCloseTo(floorHeight(world.map, ObjectKind.Wall, 5, 5) + WALL_SIZES.walkHeight);
    expect(walkHeight(world, 9, 9)).toBeCloseTo(floorHeight(world.map, ObjectKind.Tower, 8, 8) + TOWER_TOP);
  });

  it('is the corner tower top on the corner tiles of a keep and the hall roof on the rest, above the ground', () => {
    const world = slopedWorld();
    world.spawn(ObjectKind.Keep, 4, 4);
    const floor = floorHeight(world.map, ObjectKind.Keep, 4, 4);
    expect(walkHeight(world, 5, 5)).toBeCloseTo(floor + keepRoofAt(1, 1).height);
    expect(walkHeight(world, 7, 7)).toBeCloseTo(floor + keepRoofAt(3, 3).height);
    expect(keepRoofAt(0, 0).height).toBeGreaterThan(keepRoofAt(2, 2).height);
    expect(keepRoofAt(2, 2).height).toBeGreaterThan(WALL_SIZES.walkHeight);
  });

  it('pulls a walker on a keep tile onto the roof, and leaves other tiles alone', () => {
    const world = slopedWorld();
    world.spawn(ObjectKind.Keep, 4, 4);
    const roof = keepRoofAt(3, 3);
    expect(onRoof(world, 7, 7, { x: 7.5, z: 7.5 })).toEqual({ x: 4 + roof.x1, z: 4 + roof.z1 });
    expect(onRoof(world, 2, 2, { x: 2.5, z: 2.5 })).toEqual({ x: 2.5, z: 2.5 });
  });
});
