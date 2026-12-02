// Test helpers: a flat all-grass 128 x 128 world with two home areas, slot 0 at (30, 30) and slot 1 at (100, 100).
import { Economy } from '../src/sim/Economy';
import { GameMap } from '../src/sim/GameMap';
import { ObjectKind } from '../src/sim/ObjectKind';
import type { MatchSetup } from '../src/sim/MatchSetup';
import { resources } from '../src/sim/ResourceKind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/World';

export const MATCH_SIZE = 128;

/** The two-slot setup the match tests use, with an opening of `openingTicks`. */
export function matchSetup(openingTicks = 1800): MatchSetup {
  return {
    homeAreas: [
      { slot: 0, cx: 30, cy: 30, radius: 24 },
      { slot: 1, cx: 100, cy: 100, radius: 24 },
    ],
    homeSlot: 0,
    openingTicks,
  };
}

/** A flat all-grass map of `MATCH_SIZE` tiles a side. */
export function flatMatchMap(): GameMap {
  const heights = new Float32Array((MATCH_SIZE + 1) * (MATCH_SIZE + 1));
  const tiles = new Uint8Array(MATCH_SIZE * MATCH_SIZE).fill(TileType.Grass);
  return new GameMap(MATCH_SIZE, MATCH_SIZE, 1, heights, tiles);
}

/**
 * A match world past its opening: the Keep at (22, 22), the Granary at (27, 22) and the Stockpile at (22, 27) stand
 * (placed free), so every building may be placed.
 */
export function playingWorld(): World {
  const world = matchWorld();
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 27, ty: 22 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 22, ty: 27 });
  if (world.opening?.phase !== 'playing') throw new Error('opening not ended');
  return world;
}

/** A world on a flat map with full stores (100 of each) and `setup` (null: no match rules). */
export function matchWorld(setup: MatchSetup | null = matchSetup()): World {
  return new World(flatMatchMap(), new Economy(resources(100, 100, 100)), setup);
}
