// Raising a standing wall to a better kind when that kind is drawn over it: when it may be done, and for how much.
import type { MapObject } from './map-object';
import { OBJECT_KINDS } from './object-kind';
import type { Owner } from './owner';
import { repairCost } from './repairs';
import { RESOURCE_KINDS, type ResourceAmounts, resources } from './resource-kind';
import type { HitPoints } from './structures';
import { canRaiseWall, type WallKind } from './wall-kind';

/** The wall of `slot` that `object` is, when drawing a wall of `kind` over it raises it; else null. */
export function wallToRaise(object: MapObject | undefined, kind: WallKind, slot: Owner): MapObject | null {
  return object !== undefined && object.owner === slot && canRaiseWall(object.kind, kind) ? object : null;
}

/** What raising a wall of kind `from`, now at `hitPoints`, to `to` costs: the difference in price, and what the old wall had lost. */
export function raisingCost(from: WallKind, to: WallKind, hitPoints: HitPoints | null): ResourceAmounts {
  const [old, next] = [OBJECT_KINDS[from].cost, OBJECT_KINDS[to].cost];
  const lost = hitPoints ? repairCost(from, hitPoints) : null;
  const [wood, stone, food, iron, swords, armour] = RESOURCE_KINDS.map((r) => Math.max(0, next[r] - old[r]) + (lost?.[r] ?? 0));
  return resources(wood, stone, food, iron, swords, armour);
}
