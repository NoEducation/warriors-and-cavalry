// How much a building adds to its realm's stores: what its kind holds, and for a Keep more with every stage and level.
import { KEEP_CONFIG } from './keep-config';
import { keepStage } from './keep-stage';
import { OBJECT_KINDS, ObjectKind } from './object-kind';
import { type ResourceAmounts, ResourceKind, resources } from './resource-kind';

/** What the storage of a building depends on. */
export interface StorageForm {
  readonly kind: ObjectKind;
  readonly upgraded?: boolean;
  readonly gothic?: boolean;
  readonly level?: number;
}

/** What `building` adds to the capacities while it stands: each stage of a Keep adds its storage again, each level `KEEP_CONFIG.levelStorage`. */
export function storageOf(building: StorageForm): ResourceAmounts {
  const { storage } = OBJECT_KINDS[building.kind];
  if (building.kind !== ObjectKind.Keep) return storage;
  const [parts, level] = [1 + keepStage(building), building.level ?? 0];
  return amounts((kind) => storage[kind] * parts + KEEP_CONFIG.levelStorage[kind] * level);
}

/** How much more `after` stores than `before`, two forms of one building. */
export function moreStorage(before: StorageForm, after: StorageForm): ResourceAmounts {
  const [old, next] = [storageOf(before), storageOf(after)];
  return amounts((kind) => next[kind] - old[kind]);
}

function amounts(of: (kind: ResourceKind) => number): ResourceAmounts {
  const { Wood, Stone, Food, Iron, Swords, Armour } = ResourceKind;
  return resources(of(Wood), of(Stone), of(Food), of(Iron), of(Swords), of(Armour));
}
