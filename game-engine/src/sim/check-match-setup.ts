// The checks a match setup must pass before a world is made from it.
import type { MatchSetup } from './match-setup';
import { isPlayerSlot } from './owner';

/**
 * Throws a RangeError unless `setup` is sound: at least one player, the players strictly ascending player slots, the
 * home slot among them, every player with a home area and, when there are teams, one for each player.
 */
export function checkMatchSetup(setup: MatchSetup): void {
  const { players, teams, homeSlot, homeAreas } = setup;
  if (players.length === 0) throw new RangeError('a match needs at least one player');
  players.forEach((slot, i) => {
    if (!isPlayerSlot(slot)) throw new RangeError(`player ${slot} is not a player slot`);
    if (i > 0 && slot <= players[i - 1]) throw new RangeError('players must be strictly ascending');
    if (!homeAreas.some((area) => area.slot === slot)) throw new RangeError(`player ${slot} has no home area`);
  });
  if (teams && teams.length !== players.length) throw new RangeError('every player needs a team');
  if (!players.includes(homeSlot)) throw new RangeError(`home slot ${homeSlot} is not playing`);
}
