// Counting the living units of one owner.
import type { Owner } from './Owner';
import type { Unit } from './Unit';

/** How many of `units` are alive and owned by `owner` (a player slot or the raiders). */
export function livingUnitsOf(units: Iterable<Unit>, owner: Owner): number {
  let count = 0;
  for (const unit of units) if (unit.owner === owner && unit.alive) count++;
  return count;
}
