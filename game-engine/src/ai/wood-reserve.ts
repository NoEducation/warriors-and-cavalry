// The wood a computer keeps back for a Woodcutter hut while it has fewer huts than its profile's minimum.
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { ResourceKind } from '../sim/resource-kind';
import type { LevelProfile } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';

/** A Woodcutter hut's wood while the slot owns fewer huts than `profile.minHuts`; else 0. */
export function woodReserve(snapshot: RealmSnapshot, profile: LevelProfile): number {
  const owned = snapshot.counts.get(ObjectKind.WoodcutterHut) ?? 0;
  return owned < profile.minHuts ? OBJECT_KINDS[ObjectKind.WoodcutterHut].cost[ResourceKind.Wood] : 0;
}
