// Test helpers: a flat all-grass 128 x 128 world with two home areas, slot 0 at (30, 30) and slot 1 at (100, 100).
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import type { MatchSetup } from '../src/sim/match-setup';
import { resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

export const MATCH_SIZE = 128;

/** The two-slot setup the match tests use (both playing, with raids), with an opening of `openingTicks`. */
export function matchSetup(openingTicks = 1800): MatchSetup {
  return {
    homeAreas: [
      { slot: 0, cx: 30, cy: 30, radius: 24 },
      { slot: 1, cx: 100, cy: 100, radius: 24 },
    ],
    homeSlot: 0,
    openingTicks,
    players: [0, 1],
    raids: true,
    startAmounts: resources(100, 100, 100),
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
  return openSlotZero(matchWorld());
}

/** The war setup: `matchSetup(openingTicks)` without raids, so the two slots fight each other. */
export function warSetup(openingTicks = 1800): MatchSetup {
  return { ...matchSetup(openingTicks), raids: false };
}

/** A war match with both openings done: slot 0's buildings as in `playingWorld`, slot 1's as `openSlot` places them. */
export function warWorld(): World {
  const world = openSlotZero(matchWorld(warSetup()));
  openSlot(world, 1);
  return world;
}

/** Ends slot 0's opening in `world` with the Keep, Granary and Stockpile `playingWorld` describes, and returns it. */
export function openSlotZero(world: World): World {
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 27, ty: 22 });
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 22, ty: 27 });
  if (world.opening?.phase !== 'playing') throw new Error('opening not ended');
  return world;
}

/**
 * Ends slot 1's opening in `world`: places its Keep at (92, 92), Granary at (97, 92) and Stockpile at (92, 97) as
 * slot 1. Throws unless slot 1 is then playing.
 */
export function openSlot(world: World, slot: 1): void {
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 92, ty: 92 }, slot);
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 97, ty: 92 }, slot);
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 92, ty: 97 }, slot);
  if (world.openingOf(slot)?.phase !== 'playing') throw new Error(`slot ${slot} opening not ended`);
}

/** A world on a flat map with full stores (100 of each) and `setup` (null: no match rules). */
export function matchWorld(setup: MatchSetup | null = matchSetup()): World {
  return new World(flatMatchMap(), new Economy(resources(100, 100, 100)), setup);
}
