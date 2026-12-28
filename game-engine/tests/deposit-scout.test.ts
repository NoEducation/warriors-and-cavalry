import { describe, expect, it } from 'vitest';
import { depositsOf } from '../src/ai/deposit';
import { DepositScout } from '../src/ai/deposit-scout';
import { readRealm } from '../src/ai/realm-snapshot';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { MATCH_SIZE, openSlot, openSlotZero, warSetup } from './match-world';

/** Tiles x0..x1, y0..y1 of one type. */
type Patch = readonly [x0: number, x1: number, y0: number, y1: number, type: TileType];

/** A flat grass war world with `patches`, both Keeps standing: slot 0's home round (30, 30), slot 1's round (100, 100). */
function worldWith(...patches: readonly Patch[]): World {
  const tiles = new Uint8Array(MATCH_SIZE * MATCH_SIZE).fill(TileType.Grass);
  for (const [x0, x1, y0, y1, type] of patches) {
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) tiles[ty * MATCH_SIZE + tx] = type;
  }
  const map = new GameMap(MATCH_SIZE, MATCH_SIZE, 1, new Float32Array((MATCH_SIZE + 1) ** 2), tiles);
  const world = openSlotZero(new World(map, new Economy(), warSetup()));
  openSlot(world, 1);
  return world;
}

const { Quarry, Water } = TileType;

describe('depositsOf', () => {
  it('joins tiles that touch by an edge or a corner and keeps other patches apart', () => {
    const world = worldWith([10, 12, 10, 12, Quarry], [13, 14, 13, 14, Quarry], [20, 21, 10, 11, Quarry]);
    expect(depositsOf(world.map, Quarry).map(({ tiles }) => tiles.length)).toEqual([13, 4]);
    expect(depositsOf(world.map, TileType.IronOre)).toEqual([]);
  });
});

describe('DepositScout', () => {
  it('ranks patches on its own side by distance and puts those nearer an enemy home last', () => {
    // From (100, 100): the first lies 72 off but 34 from slot 0, the second 75 off, the third 20 off.
    const world = worldWith([60, 63, 40, 43, Quarry], [120, 123, 24, 27, Quarry], [112, 115, 84, 87, Quarry]);
    const best = new DepositScout(1).best(world, Quarry, readRealm(world, 1));
    expect(best.map(({ tiles }) => Math.floor(tiles[0]!.tx / 10))).toEqual([11, 12, 6]);
  });

  it('knows ground lies nowhere when every patch is in another home area', () => {
    const inside = worldWith([34, 37, 34, 37, Quarry]);
    expect(new DepositScout(1).nowhere(inside, Quarry)).toBe(true);
    expect(new DepositScout(0).nowhere(inside, Quarry)).toBe(false);
  });

  it('finds a patch behind water out of reach, and one on the same land in reach', () => {
    const world = worldWith([112, 115, 84, 87, Quarry], [105, 125, 10, 30, Water], [112, 115, 18, 21, Quarry]);
    const scout = new DepositScout(1);
    const snapshot = readRealm(world, 1);
    const reach = scout.best(world, Quarry, snapshot).map((deposit) => scout.reachable(world, deposit, snapshot));
    expect(reach).toEqual([true, false]);
  });
});
