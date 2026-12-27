// What one think of the computer player knows: its own realm and its enemies, read once from the world.
import type { MapObject } from '../sim/map-object';
import { ObjectKind } from '../sim/object-kind';
import { RAIDERS } from '../sim/owner';
import type { TileCoord } from '../sim/tile-coord';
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
  /** The living units of the enemy it marches on, `enemyKeep`'s owner, plus raiders; all of `enemyUnits` without one. */
  readonly rivalUnits: readonly UnitView[];
  /** The enemy Keep nearest its own home (the lowest slot on a tie): the one it marches on. */
  readonly enemyKeep: MapObject | null;
}

/** Reads `slot`'s realm from `world`; keep the result for this think only. */
export function readRealm(world: World, slot: number): RealmSnapshot {
  const enemies = enemiesOf(world, slot);
  const counts = new Map<ObjectKind, number>();
  const buildings: MapObject[] = [];
  const enemyBuildings: MapObject[] = [];
  let keep: MapObject | null = null;
  const enemyKeeps: MapObject[] = [];
  for (const object of world.objects()) {
    if (object.owner === undefined) continue;
    if (object.owner === slot) {
      buildings.push(object);
      counts.set(object.kind, (counts.get(object.kind) ?? 0) + 1);
      if (object.kind === ObjectKind.Keep && keep === null) keep = object;
    } else if (enemies.includes(object.owner)) {
      enemyBuildings.push(object);
      if (object.kind === ObjectKind.Keep) enemyKeeps.push(object);
    }
  }
  const soldiers: UnitView[] = [];
  const enemyUnits: UnitView[] = [];
  for (const unit of world.units()) {
    if (unit.hitPoints <= 0) continue;
    if (unit.owner === slot) soldiers.push(unit);
    else if (unit.owner === RAIDERS || enemies.includes(unit.owner)) enemyUnits.push(unit);
  }
  const area = world.homeAreas.find((home) => home.slot === slot);
  const home = area ? { tx: area.cx, ty: area.cy } : (keep ?? { tx: 0, ty: 0 });
  const enemyKeep = nearestKeep(enemyKeeps, home);
  const rivalUnits = enemyKeep && enemies.length > 1 ? enemyUnits.filter(({ owner }) => owner === enemyKeep.owner || owner === RAIDERS) : enemyUnits;
  return { slot, tick: world.tickCount, keep, counts, buildings, soldiers, enemyUnits, rivalUnits, enemyBuildings, enemyKeep };
}

/** The Keep of `keeps` (one per slot) nearest `home`, the lowest slot on a tie; null for none. */
function nearestKeep(keeps: readonly MapObject[], home: TileCoord): MapObject | null {
  const gap = (keep: MapObject): number => (keep.tx - home.tx) ** 2 + (keep.ty - home.ty) ** 2;
  let best: MapObject | null = null;
  for (const keep of keeps) {
    const lead = best === null ? -1 : gap(keep) - gap(best) || keep.owner! - best.owner!;
    if (lead < 0) best = keep;
  }
  return best;
}
