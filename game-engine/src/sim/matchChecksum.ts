// The match's part of the world checksum: the opening stage and the home areas.
import { feedInt32 } from './checksumFeed';
import { OPENING_PHASES } from './Opening';
import type { World } from './World';

/**
 * Feeds -1 for a world without a match; else the opening phase's index in `OPENING_PHASES`, the ticks left, each
 * placed flag as 0 or 1, the free building ids (count, then each), then each home area's slot, cx, cy and radius.
 */
export function feedMatch(hash: number, world: World): number {
  const { opening } = world;
  if (!opening) return feedInt32(hash, -1);
  hash = feedInt32(hash, OPENING_PHASES.indexOf(opening.phase));
  hash = feedInt32(hash, opening.ticksLeft);
  for (const placed of opening.placed) hash = feedInt32(hash, placed ? 1 : 0);
  const free = world.openingFreeIds();
  hash = feedInt32(hash, free.length);
  for (const id of free) hash = feedInt32(hash, id);
  for (const area of world.homeAreas) {
    hash = feedInt32(feedInt32(hash, area.slot), area.cx);
    hash = feedInt32(feedInt32(hash, area.cy), area.radius);
  }
  return hash;
}
