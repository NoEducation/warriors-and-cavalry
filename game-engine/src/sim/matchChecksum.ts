// The match's part of the world checksum: the opening stage and the home areas.
import { feedInt32 } from './checksumFeed';
import { OPENING_PHASES } from './Opening';
import type { World } from './World';

/**
 * Feeds -1 for a world without a match; else, for each playing slot in order, the slot, its opening phase's index in
 * `OPENING_PHASES`, the ticks left and each placed flag as 0 or 1; then the free building ids (count, then each) and
 * each home area's slot, cx, cy and radius.
 */
export function feedMatch(hash: number, world: World): number {
  if (!world.opening) return feedInt32(hash, -1);
  for (const slot of world.players) {
    const opening = world.openingOf(slot);
    if (!opening) continue;
    hash = feedInt32(feedInt32(hash, slot), OPENING_PHASES.indexOf(opening.phase));
    hash = feedInt32(hash, opening.ticksLeft);
    for (const placed of opening.placed) hash = feedInt32(hash, placed ? 1 : 0);
  }
  const free = world.openingFreeIds();
  hash = feedInt32(hash, free.length);
  for (const id of free) hash = feedInt32(hash, id);
  for (const area of world.homeAreas) {
    hash = feedInt32(feedInt32(hash, area.slot), area.cx);
    hash = feedInt32(feedInt32(hash, area.cy), area.radius);
  }
  return hash;
}
