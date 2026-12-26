import type { Research } from '../src/sim/research';
import { Technology } from '../src/sim/technology';
import type { World } from '../src/sim/world';

/** Gives slot `slot` of `world` the technologies for every kind of wall, without waiting for them; returns `world`. */
export function knowWalls(world: World, slot = 0): World {
  (world.researchOf(slot) as Research).finished.push(Technology.HighWalls, Technology.GreatWalls);
  return world;
}
