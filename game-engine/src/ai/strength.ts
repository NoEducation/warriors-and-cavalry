// How much fighting a unit is worth: hit points times damage per strike over ticks per strike.
import { UNIT_KINDS } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';

/** The strength of one unit at its current hit points, as a whole number. */
export function unitStrength(unit: UnitView): number {
  const info = UNIT_KINDS[unit.kind];
  return Math.floor((Math.max(0, unit.hitPoints) * info.damage) / info.strikeTicks);
}

/** The summed strength of `units`, floored once at the end. */
export function strengthOf(units: Iterable<UnitView>): number {
  let total = 0;
  for (const unit of units) {
    const info = UNIT_KINDS[unit.kind];
    total += (Math.max(0, unit.hitPoints) * info.damage) / info.strikeTicks;
  }
  return Math.floor(total);
}
