// What one think of the computer player knows: its own realm and its enemies, read once from the world.
import type { MapObject } from '../sim/map-object';
import { ObjectKind } from '../sim/object-kind';
import { RAIDERS } from '../sim/owner';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { enemiesOf } from './enemies-of';

/** A read-only picture of one slot's realm at one tick. */
export interface RealmSnapshot {
  readonly slot: number;
  readonly tick: number;
  /** Own lowest-id Keep. */
  readonly keep: MapObject | null;
  /** Own standing buildings per kind. */
  readonly counts: ReadonlyMap<ObjectKind, number>;
  /** Own buildings, ascending id. */
  readonly buildings: readonly MapObject[];
  /** Own living soldiers, ascending id. */
  readonly soldiers: readonly UnitView[];
  /** Living units of the enemies, plus raiders, ascending id. */
  readonly enemyUnits: readonly UnitView[];
  /** Buildings of the enemies, ascending id. */
  readonly enemyBuildings: readonly MapObject[];
  /** Lowest-id Keep of the first enemy that has one. */
  readonly enemyKeep: MapObject | null;
}

/** Reads `slot`'s realm from `world`; keep the result for this think only. */
export function readRealm(world: World, slot: number): RealmSnapshot {
  const enemies = enemiesOf(world, slot);
  const counts = new Map<ObjectKind, number>();
  const buildings: MapObject[] = [];
  const enemyBuildings: MapObject[] = [];
  let keep: MapObject | null = null;
  const enemyKeeps = new Map<number, MapObject>();
  for (const object of world.objects()) {
    if (object.owner === undefined) continue;
    if (object.owner === slot) {
      buildings.push(object);
      counts.set(object.kind, (counts.get(object.kind) ?? 0) + 1);
      if (object.kind === ObjectKind.Keep && keep === null) keep = object;
    } else if (enemies.includes(object.owner)) {
      enemyBuildings.push(object);
      if (object.kind === ObjectKind.Keep && !enemyKeeps.has(object.owner)) enemyKeeps.set(object.owner, object);
    }
  }
  const soldiers: UnitView[] = [];
  const enemyUnits: UnitView[] = [];
  for (const unit of world.units()) {
    if (unit.hitPoints <= 0) continue;
    if (unit.owner === slot) soldiers.push(unit);
    else if (unit.owner === RAIDERS || enemies.includes(unit.owner)) enemyUnits.push(unit);
  }
  let enemyKeep: MapObject | null = null;
  for (const enemy of enemies) {
    const found = enemyKeeps.get(enemy);
    if (found !== undefined) {
      enemyKeep = found;
      break;
    }
  }
  return { slot, tick: world.tickCount, keep, counts, buildings, soldiers, enemyUnits, enemyBuildings, enemyKeep };
}
