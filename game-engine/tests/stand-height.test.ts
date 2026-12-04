import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { STAND_HEIGHTS, standHeight } from '../src/sim/stand-height';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

/** A 16 x 16 grass world whose corner (cx, cy) stands `lift(cx, cy)` high. */
function hillyWorld(lift: (cx: number, cy: number) => number): World {
  const heights = new Float32Array(17 * 17);
  for (let cy = 0; cy <= 16; cy++) for (let cx = 0; cx <= 16; cx++) heights[cy * 17 + cx] = lift(cx, cy);
  return new World(new GameMap(16, 16, 1, heights, new Uint8Array(16 * 16).fill(TileType.Grass)));
}

describe('standHeight', () => {
  it('is the tile height on the ground', () => {
    const world = hillyWorld((cx) => cx * 0.5);
    expect(standHeight(world, 3, 3)).toBeCloseTo(1.75);
  });

  it('is the floor plus the walk on a wall, the top on a tower, a roof on the keep', () => {
    const world = hillyWorld(() => 1);
    world.spawn(ObjectKind.Wall, 2, 2);
    world.spawn(ObjectKind.Tower, 4, 4);
    world.spawn(ObjectKind.Keep, 8, 8);
    expect(standHeight(world, 2, 2)).toBeCloseTo(1 + STAND_HEIGHTS.wallWalk);
    expect(standHeight(world, 5, 5)).toBeCloseTo(1 + STAND_HEIGHTS.towerTop);
    expect(standHeight(world, 9, 9)).toBeCloseTo(1 + STAND_HEIGHTS.keepTowerRoof);
    expect(standHeight(world, 11, 11)).toBeCloseTo(1 + STAND_HEIGHTS.keepHallRoof);
  });

  it('stands a building on the highest corner under it', () => {
    const world = hillyWorld((cx) => (cx === 5 ? 2 : 0));
    world.spawn(ObjectKind.Wall, 4, 4);
    expect(standHeight(world, 4, 4)).toBeCloseTo(2 + STAND_HEIGHTS.wallWalk);
  });
});
