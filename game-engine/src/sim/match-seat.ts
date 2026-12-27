// Who takes part in a match, chosen before it starts: one seat per player, on one of the map's castle sites.
import { HOME_AREA_CONFIG } from './home-area-config';
import type { Level } from './level';

/** One player of a match. */
export interface MatchSeat {
  /** The castle site they start on, which is their player slot (and so their colour). */
  readonly slot: number;
  /** Their team, 1 to `TEAM_COUNT`; players of one team are allies. */
  readonly team: number;
  /** The level of the computer that plays the seat; null when a person does. */
  readonly computer: Level | null;
}

/** How many teams there are to choose from: enough for everyone to fight alone. */
export const TEAM_COUNT: number = HOME_AREA_CONFIG.maxSlots;

/** Why a match cannot start with some seats: fewer than two players, or everyone on one team. */
export type SeatsProblem = 'tooFewPlayers' | 'oneTeam';

/** What keeps `seats` from being a match, or null when it can start. */
export function seatsProblem(seats: readonly MatchSeat[]): SeatsProblem | null {
  if (seats.length < 2) return 'tooFewPlayers';
  return new Set(seats.map((seat) => seat.team)).size < 2 ? 'oneTeam' : null;
}

/**
 * `seats` on a map with `siteCount` castle sites, ascending by slot: a seat whose site the map lacks, or that an earlier one holds, moves to
 * the lowest free site, and is left out when none is free (computers before people). When only one team
 * is left, everyone fights alone. Call when the map is known: another seed may have fewer sites.
 */
export function fitSeats(seats: readonly MatchSeat[], siteCount: number): MatchSeat[] {
  const placed = new Map<number, MatchSeat>();
  const homeless: MatchSeat[] = [];
  const peopleFirst = [...seats].sort((a, b) => Number(a.computer !== null) - Number(b.computer !== null));
  // People first: with fewer sites than seats, a computer is left out rather than a person.
  for (const seat of peopleFirst.slice(0, siteCount)) {
    if (seat.slot < siteCount && !placed.has(seat.slot)) placed.set(seat.slot, seat);
    else homeless.push(seat);
  }
  for (const seat of homeless) {
    let slot = 0;
    while (placed.has(slot)) slot++;
    placed.set(slot, { ...seat, slot });
  }
  const fitted = [...placed.values()].sort((a, b) => a.slot - b.slot);
  return seatsProblem(fitted) === 'oneTeam' ? fitted.map((seat) => ({ ...seat, team: seat.slot + 1 })) : fitted;
}
