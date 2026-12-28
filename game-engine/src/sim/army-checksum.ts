// The army's part of the world checksum: hit points, units, training queues and the raid schedule.
import { feedInt32, feedTiles } from './checksum-feed';
import { TARGET_TYPES, UNIT_ORDERS, type UnitView } from './unit-view';
import { STANCES } from './stance';
import type { World } from './world';

/**
 * Feeds, as int32s: the id and hit points of each damaged building, and the id and chips of each one struck towards its next hit point, in id order; each unit in id order (see
 * `feedUnit`); each Barracks' id, queue length, next id, queued ids and kinds and progress in id order; the raid wave, the ticks to
 * the next wave (-1 for none), whether the Keep has fallen (1/0); and the next unit id.
 */
export function feedArmy(hash: number, world: World): number {
  for (const object of world.objects()) {
    const hp = world.buildingHitPoints(object.id);
    if (hp && hp.current < hp.max) hash = feedInt32(feedInt32(hash, object.id), hp.current);
    const chips = world.buildingChips(object.id);
    if (chips > 0) hash = feedInt32(feedInt32(hash, object.id), chips);
  }
  for (const rock of world.rocks) {
    for (const value of [rock.launch, rock.targetId, rock.owner, rock.unitId]) hash = feedInt32(hash, value);
  }
  for (const unit of world.units()) hash = feedUnit(hash, unit);
  for (const [id, queue] of world.trainingQueues()) {
    hash = feedInt32(feedInt32(hash, id), queue.entries.length);
    hash = feedInt32(hash, queue.nextId);
    for (const { id, kind } of queue.entries) hash = feedInt32(feedInt32(hash, id), kind);
    hash = feedInt32(hash, queue.progress);
  }
  const { wave, ticksToNextWave, keepFallen } = world.raids;
  hash = feedInt32(feedInt32(feedInt32(hash, wave), ticksToNextWave ?? -1), keepFallen ? 1 : 0);
  return feedInt32(hash, world.nextUnitId);
}

/**
 * Everything a later tick reads of unit `u`: id, owner, kind, hit points, tx, ty, nextTx, nextTy, step progress,
 * step ticks, path index, the tiles still ahead on its path, walk mode, cooldown, order index, target type index
 * (-1 for none) and id, last strike tick, wait ticks, move tile, chase tile, ignored id and ticks, breach id, its level when above 0, its army's skills when it has any, and when they are
 * not the usual ones its stance (index plus 100), the shots a ram has taken towards its next hit point (plus 200) and its attacker's id and ticks.
 */
function feedUnit(hash: number, u: UnitView): number {
  const fields = [u.id, u.owner, u.kind, u.hitPoints, u.tx, u.ty, u.nextTx, u.nextTy, u.stepProgress, u.stepTicks, u.pathIndex];
  for (const value of fields) hash = feedInt32(hash, value);
  hash = feedTiles(hash, u.path, u.pathIndex);
  const target = u.target ? TARGET_TYPES.indexOf(u.target.type) : -1;
  const rest = [u.walkMode, u.cooldown, UNIT_ORDERS.indexOf(u.order), target, u.target?.id ?? 0, u.lastStrikeTick, u.waitTicks];
  for (const value of rest) hash = feedInt32(hash, value);
  for (const value of [u.moveTx, u.moveTy, u.chaseTx, u.chaseTy, u.ignoreId, u.ignoreTicks, u.breachId]) hash = feedInt32(hash, value);
  if (u.level > 0) hash = feedInt32(hash, u.level);
  const { toughness, arms } = u.skills;
  if (toughness + arms > 0) hash = feedInt32(feedInt32(hash, toughness), arms);
  if (u.stance !== 'defensive') hash = feedInt32(hash, 100 + STANCES.indexOf(u.stance));
  if (u.shotsTaken > 0) hash = feedInt32(hash, 200 + u.shotsTaken);
  if (u.attackerId > 0) hash = feedInt32(feedInt32(hash, u.attackerId), u.attackerTicks);
  return hash;
}
