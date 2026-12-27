// The seats of an online match, as the server's `MatchStarting` (and a match log) lists its people and computers.
import type { MatchSeat } from '../sim/match-seat';
import type { MatchStart } from './protocol';

/** Every player of `match`, people and computers, ascending by slot: the same on every client. */
export function matchSeats({ players, computers }: Pick<MatchStart, 'players' | 'computers'>): readonly MatchSeat[] {
  const people = players.map(({ slot, team }): MatchSeat => ({ slot, team, computer: null }));
  const played = computers.map(({ slot, team, level }): MatchSeat => ({ slot, team, computer: level }));
  return [...people, ...played].sort((a, b) => a.slot - b.slot);
}
