// Counts the player's whole army by kind for the army summary.
import { UNIT_KIND_LIST, type UnitKind } from '../sim/unit-kind';
import { unitStats } from '../sim/unit-levels';
import type { World } from '../sim/world';
import type { ArmyLine } from '../ui/army-summary';

/**
 * The home slot's living and queued soldiers in `world`: one line for each kind there is any of, in display order.
 */
export function armyTally(world: World): ArmyLine[] {
  const lines = new Map<UnitKind, { count: number; training: number; hitPoints: number; maxHitPoints: number }>();
  for (const kind of UNIT_KIND_LIST) lines.set(kind, { count: 0, training: 0, hitPoints: 0, maxHitPoints: 0 });
  for (const unit of world.units()) {
    const line = lines.get(unit.kind);
    if (!line || unit.owner !== world.homeSlot || unit.hitPoints <= 0) continue;
    line.count++;
    line.hitPoints += unit.hitPoints;
    line.maxHitPoints += unitStats(unit.kind, unit.level, unit.skills).hitPoints;
  }
  for (const [id, queue] of world.trainingQueues()) {
    if ((world.objectById(id)?.owner ?? 0) !== world.homeSlot) continue;
    for (const { kind } of queue.entries) lines.get(kind)!.training++;
  }
  return [...lines].filter(([, line]) => line.count + line.training > 0).map(([kind, line]) => ({ kind, ...line }));
}
