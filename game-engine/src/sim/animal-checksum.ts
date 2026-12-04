// The animals' part of the world checksum: every deer and wolf, in id order.
import type { AnimalView } from './animal-view';
import { feedInt32, feedTiles } from './checksum-feed';
import type { World } from './world';

/** Feeds each animal in id order (see `feedAnimal`), then the next animal id, as int32s. */
export function feedAnimals(hash: number, world: World): number {
  for (const animal of world.animals()) hash = feedAnimal(hash, animal);
  return feedInt32(hash, world.nextAnimalId);
}

/**
 * Everything a later tick reads of animal `a`: id, kind, group id, tx, ty, nextTx, nextTy, step progress, step ticks,
 * rest ticks, failures, calm, goal tx and ty, path index, the tiles still ahead on its path, and walk mode.
 */
function feedAnimal(hash: number, a: AnimalView): number {
  const fields = [a.id, a.kind, a.groupId, a.tx, a.ty, a.nextTx, a.nextTy, a.stepProgress, a.stepTicks, a.restTicks, a.failures, a.calm, a.goalTx, a.goalTy, a.pathIndex];
  for (const value of fields) hash = feedInt32(hash, value);
  return feedInt32(feedTiles(hash, a.path, a.pathIndex), a.walkMode);
}
