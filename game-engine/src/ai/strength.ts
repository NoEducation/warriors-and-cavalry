// How much fighting a unit is worth: hit points times damage per strike over ticks per strike, and how its strikes
// suit the enemy it faces.
import { matchupPercent } from '../sim/matchups';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitKind } from '../sim/unit-kind';
import { unitStats } from '../sim/unit-levels';
import type { UnitView } from '../sim/unit-view';
import { AI_CONFIG } from './ai-config';

/** The strength of one unit at its current hit points, as a whole number. */
export function unitStrength(unit: UnitView): number {
  const info = unitStats(unit.kind, unit.level, unit.skills);
  return Math.floor((Math.max(0, unit.hitPoints) * info.damage) / info.strikeTicks);
}

/**
 * The summed strength of `units`, floored once at the end. Facing `foes`, each unit's strikes count for what they do to
 * the foes on average; with none, for their own damage.
 */
export function strengthOf(units: Iterable<UnitView>, foes: readonly UnitView[] = []): number {
  const counts = new Map<UnitKind, number>();
  for (const { kind } of foes) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  let total = 0;
  for (const unit of units) {
    const info = unitStats(unit.kind, unit.level, unit.skills);
    total += (Math.max(0, unit.hitPoints) * info.damage * suits(unit.kind, counts, foes.length)) / info.strikeTicks;
  }
  return Math.floor(total);
}

/** What a strike of `kind` does on average to `total` foes, counted by kind, as a share of its own damage. */
function suits(kind: UnitKind, foes: ReadonlyMap<UnitKind, number>, total: number): number {
  if (total === 0) return 1;
  let percent = 0;
  for (const [foe, count] of foes) percent += matchupPercent(kind, foe) * count;
  return percent / (100 * total);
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
  const foes = enemies.filter(near);
  return strengthOf(group, foes) * 10 < strengthOf(foes, group) * tenths;
}
