// Sends idle soldiers off a plot of the castle's town the computer wants to build on.
import type { WorldCommand } from '../sim/world-command';
import type { CastlePlan } from './castle-ground';
import type { RealmSnapshot } from './realm-snapshot';
import type { Plot } from './town-plan';

/**
 * The order that takes the idle soldiers of `snapshot` standing on `plots` out through the castle's front Gate, or none.
 * `busy` soldiers (the attack group, posted Archers) are left alone. Call after the builder, with the plots it was offered.
 */
export function clearPlots(
  snapshot: RealmSnapshot,
  castle: CastlePlan,
  plots: ReadonlySet<Plot>,
  busy: ReadonlySet<number>,
): WorldCommand[] {
  if (plots.size === 0) return [];
  const unitIds = snapshot.soldiers
    .filter(({ id, order, tx, ty }) => order === 'idle' && !busy.has(id) && [...plots].some(({ ground }) => ground.covers(tx, ty)))
    .map(({ id }) => id);
  return unitIds.length === 0 ? [] : [{ type: 'orderMove', unitIds, ...castle.outside }];
}
