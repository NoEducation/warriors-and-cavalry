import { describe, expect, it } from 'vitest';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { tileInArea } from '../src/sim/home-area';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { RAIDERS } from '../src/sim/owner';
import { World } from '../src/sim/world';

const SIZE = 220;
const AREA = { slot: 0, cx: 110, cy: 110, radius: 48 };

/** A flat grass match world of seed `seed` whose opening ended with the Keep at the east edge of the home area. */
function edgeKeepWorld(seed: number): World {
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  const map = new GameMap(SIZE, SIZE, seed, new Float32Array((SIZE + 1) * (SIZE + 1)), tiles);
  const setup = { homeAreas: [AREA], homeSlot: 0, openingTicks: 1800, players: [0], raids: true };
  const world = new World(map, new Economy(resources(100, 100, 100)), setup);
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 150, ty: 108 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 144, ty: 108 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 144, ty: 113 });
  if (world.opening?.phase !== 'playing') throw new Error('opening not ended');
  return world;
}

describe('raider waves in a match', () => {
  for (let seed = 1; seed <= 12; seed++) {
    it(`map seed ${seed}: the first wave appears outside the home area, even with the Keep at its edge`, () => {
      const world = edgeKeepWorld(seed);
      for (let i = 0; i < 3000; i++) world.tick();
      const raiders = Array.from(world.units()).filter((u) => u.owner === RAIDERS);
      expect(raiders.length).toBeGreaterThan(0);
      for (const raider of raiders) expect(tileInArea(AREA, raider.tx, raider.ty)).toBe(false);
    });
  }
});
