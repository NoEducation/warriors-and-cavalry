// The match's part of the world checksum: the opening stage and the home areas.
import { feedInt32 } from './checksum-feed';
import { LEVELS } from './level';
import { OPENING_PHASES } from './opening';
import type { World } from './world';

/**
 * Feeds -1 for a world without a match; else, for each playing slot in order, the slot, its opening phase's index in
 * `OPENING_PHASES`, the ticks left and each placed flag as 0 or 1; then the free building ids (count, then each) and
 * each home area's slot, cx, cy and radius; a raider level other than medium, then its index in `LEVELS`; in a war
 * match only, then the outcome's phase (playing 0, ended 1), the first winner (-1 for none), the count of slots out and
 * each, and with allies every slot's team.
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
  if (world.raidLevel !== 'medium') hash = feedInt32(hash, LEVELS.indexOf(world.raidLevel));
  if (!world.isWar) return hash;
  const { phase, winners, out } = world.outcome;
  hash = feedInt32(feedInt32(hash, phase === 'ended' ? 1 : 0), winners[0] ?? -1);
  hash = feedInt32(hash, out.length);
  for (const slot of out) hash = feedInt32(hash, slot);
  if (world.players.every((a) => world.players.every((b) => a === b || !world.allied(a, b)))) return hash;
  for (const slot of world.players) hash = feedInt32(hash, world.teamOf(slot) ?? -1);
  return hash;
}
