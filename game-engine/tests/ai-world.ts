// Test helper: a war world with trees, quarry ground and iron ore near slot 1's home, only slot 0's opening done.
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { MATCH_SIZE, openSlotZero, warSetup } from './match-world';

/**
 * A war match on a flat map. Near slot 1's home (100, 100, radius 24): trees on every other tile of tx 84..90,
 * ty 112..118; quarry ground at tx 112..117, ty 84..89; iron ore at tx 80..83, ty 80..83. Slot 0's opening is done,
 * slot 1's is not.
 */
export function aiWorld(): World {
  const tiles = new Uint8Array(MATCH_SIZE * MATCH_SIZE).fill(TileType.Grass);
  const paint = (x0: number, x1: number, y0: number, y1: number, type: TileType): void => {
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) tiles[ty * MATCH_SIZE + tx] = type;
  };
  paint(112, 117, 84, 89, TileType.Quarry);
  paint(80, 83, 80, 83, TileType.IronOre);
  const heights = new Float32Array((MATCH_SIZE + 1) * (MATCH_SIZE + 1));
  const map = new GameMap(MATCH_SIZE, MATCH_SIZE, 1, heights, tiles);
  const world = new World(map, new Economy(resources(100, 100, 100)), warSetup());
  for (let ty = 112; ty <= 118; ty++) {
    for (let tx = 84; tx <= 90; tx++) if ((tx + ty) % 2 === 0) world.spawn(ObjectKind.Tree, tx, ty);
  }
  return openSlotZero(world);
}
