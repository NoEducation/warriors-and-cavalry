// How much fighting a unit is worth: hit points times damage per strike over ticks per strike.
import type { TileCoord } from '../sim/tile-coord';
import { unitStats } from '../sim/unit-levels';
import type { UnitView } from '../sim/unit-view';
import { AI_CONFIG } from './ai-config';

/** The strength of one unit at its current hit points, as a whole number. */
export function unitStrength(unit: UnitView): number {
  const info = unitStats(unit.kind, unit.level, unit.skills);
  return Math.floor((Math.max(0, unit.hitPoints) * info.damage) / info.strikeTicks);
}

/** The summed strength of `units`, floored once at the end. */
export function strengthOf(units: Iterable<UnitView>): number {
  let total = 0;
  for (const unit of units) {
    const info = unitStats(unit.kind, unit.level, unit.skills);
    total += (Math.max(0, unit.hitPoints) * info.damage) / info.strikeTicks;
  }
  return Math.floor(total);
}

/**
 * True when `group`'s strength times 10 is below `tenths` times the strength of the `enemies` within
 * `AI_CONFIG.scoutRadius` tiles of any of `centres`.
 */
export function outmatched(
  group: readonly UnitView[],
  enemies: readonly UnitView[],
  centres: readonly TileCoord[],
  tenths: number,
): boolean {
  const scout = AI_CONFIG.scoutRadius * AI_CONFIG.scoutRadius;
  const near = (e: UnitView): boolean => centres.some((c) => (e.tx - c.tx) ** 2 + (e.ty - c.ty) ** 2 <= scout);
  return strengthOf(group) * 10 < strengthOf(enemies.filter(near)) * tenths;
}
