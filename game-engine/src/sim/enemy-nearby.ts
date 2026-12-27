// Whether an enemy stands too near a footprint to build or repair there.
import { COMBAT_CONFIG } from './combat-config';
import type { Footprint } from './footprint';
import type { Allied, Owner } from './owner';
import type { UnitView } from './unit-view';

/** True when a living unit of `units` that is no ally of `slot` (as `allied` says) is within `COMBAT_CONFIG.enemyNearbyRange` tiles of `footprint`. */
export function enemyNearby(units: Iterable<UnitView>, footprint: Footprint, slot: Owner, allied: Allied): boolean {
  const range = COMBAT_CONFIG.enemyNearbyRange;
  const { tx, ty, width, height } = footprint;
  for (const unit of units) {
    if (allied(unit.owner, slot) || unit.hitPoints <= 0) continue;
    const dx = Math.max(tx - unit.tx, 0, unit.tx - (tx + width - 1));
    const dy = Math.max(ty - unit.ty, 0, unit.ty - (ty + height - 1));
    if (Math.max(dx, dy) <= range) return true;
  }
  return false;
}
