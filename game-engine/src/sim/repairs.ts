// Repairing damaged buildings: what it costs, when it is allowed, and doing it.
import { enemyNearby } from './enemy-nearby';
import { Footprint } from './footprint';
import type { MapObject } from './map-object';
import { OBJECT_KINDS, type ObjectKind } from './object-kind';
import type { ObjectFollowers } from './object-lifecycle';
import type { Owner } from './owner';
import { RESOURCE_KINDS, type ResourceAmounts, resources } from './resource-kind';
import type { HitPoints } from './structures';
import { isWall } from './wall-kind';
import type { CommandFailure, ObjectCommandResult, RepairCheck } from './world-command';

/** What repairing a building of `kind` from `hitPoints` costs: the lost share of its price, each resource rounded up. */
export function repairCost(kind: ObjectKind, { current, max }: HitPoints): ResourceAmounts {
  const { cost } = OBJECT_KINDS[kind];
  const [wood, stone, food, iron, swords, armour] = RESOURCE_KINDS.map((r) => Math.floor((cost[r] * (max - current) + max - 1) / max));
  return resources(wood, stone, food, iron, swords, armour);
}

export class Repairs {
  /** Repairs of the buildings `parts` follow. Create once per world. */
  public constructor(private readonly parts: Pick<ObjectFollowers, 'index' | 'realms' | 'structures' | 'army' | 'listeners' | 'match'>) {}

  /** Whether `slot` may repair building `objectId` now, and for how much; does not look at its resources. */
  public check(objectId: number, slot: Owner): RepairCheck | CommandFailure {
    const { index, structures, army, match } = this.parts;
    const object = index.objectById(objectId);
    if (!object) return { ok: false, reason: 'UnknownObject' };
    if (object.owner !== slot) return { ok: false, reason: 'NotYours' };
    const hitPoints = structures.hitPoints(objectId);
    if (!hitPoints || hitPoints.current >= hitPoints.max) return { ok: false, reason: 'NotDamaged' };
    if (enemyNearby(army.units(), Footprint.of(object.kind, object.tx, object.ty), slot, match.allied)) return { ok: false, reason: 'EnemyNearby' };
    return { ok: true, cost: repairCost(object.kind, hitPoints) };
  }

  /** Pays for and repairs building `objectId` of `slot`. Call for a `repair` command. */
  public repair(objectId: number, slot: Owner): ObjectCommandResult {
    const { index, realms, structures, listeners } = this.parts;
    const check = this.check(objectId, slot);
    if (!check.ok) return check;
    if (!realms.of(slot)?.economy.spend(check.cost)) return { ok: false, reason: 'NotEnoughResources' };
    const object = index.objectById(objectId)!;
    structures.restore(objectId);
    listeners.notify({ type: 'repaired', object });
    return { ok: true, object };
  }

  /** The hit points of building `id`; null when it is not a standing attackable building. */
  public hitPoints(id: number): HitPoints | null {
    return this.parts.structures.hitPoints(id);
  }

  /** The damaged wall, of any kind, of `slot` on tile (tx, ty), which a wall line repairs; null when there is none. */
  public damagedWallAt(tx: number, ty: number, slot: Owner): MapObject | null {
    const { index, structures } = this.parts;
    const object = index.objectAt(tx, ty);
    if (!object || !isWall(object.kind) || object.owner !== slot) return null;
    const hitPoints = structures.hitPoints(object.id);
    return hitPoints && hitPoints.current < hitPoints.max ? object : null;
  }
}
