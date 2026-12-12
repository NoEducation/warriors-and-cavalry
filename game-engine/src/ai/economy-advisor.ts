// The economy advisor: after the opening, the storage, housing or gathering building the computer wants next.
import type { EconomyView } from '../sim/economy';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import { RESOURCE_KINDS, ResourceKind } from '../sim/resource-kind';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';
import { TreeTally } from './tree-tally';

/** Buildings that employ a worker (or, for the Barracks, the room it asks of the housing). */
const JOB_KINDS: readonly ObjectKind[] = Object.freeze([
  ObjectKind.WoodcutterHut,
  ObjectKind.WheatFarm,
  ObjectKind.Quarry,
  ObjectKind.IronMine,
  ObjectKind.Barracks,
]);

/** A gathered resource, the building gathering it and the profile cap that limits that building. */
interface Gatherer {
  readonly resource: ResourceKind;
  readonly kind: ObjectKind;
  readonly cap: keyof LevelProfile['gatherers'];
}

/** The gathered resources, each with its gatherer and the profile cap that limits it, in `RESOURCE_KINDS` order. */
const GATHERERS: readonly Gatherer[] = Object.freeze([
  Object.freeze({ resource: ResourceKind.Wood, kind: ObjectKind.WoodcutterHut, cap: 'woodcutters' }),
  Object.freeze({ resource: ResourceKind.Stone, kind: ObjectKind.Quarry, cap: 'quarries' }),
  Object.freeze({ resource: ResourceKind.Food, kind: ObjectKind.WheatFarm, cap: 'farms' }),
] as const);

const NOTHING_SKIPPED: ReadonlySet<ObjectKind> = new Set();

/** Decides which storage, housing or gathering building the economy needs next; holds no state. */
export class EconomyAdvisor {
  /**
   * After the opening: the gathering, housing or storage building wanted now, or null. The first rule that applies:
   * storage when a resource is at `AI_CONFIG.storageFullTenths` of its capacity (a Granary for Food, else a
   * Stockpile) and the slot owns fewer of that storage than `profile.storage` allows; a Hovel when the workers fill
   * the housing and the job buildings outnumber it; a Woodcutter hut below `profile.minHuts`; the gatherer of the
   * scarcest of Wood, Stone and Food (lowest tenths of capacity, ties in `RESOURCE_KINDS` order) below its cap.
   * Kinds in `skipped` (the brain's dropped kinds: no site anywhere) never apply.
   */
  public wants(
    snapshot: RealmSnapshot,
    economy: EconomyView,
    population: PopulationSummary,
    profile: LevelProfile,
    skipped: ReadonlySet<ObjectKind> = NOTHING_SKIPPED,
  ): ObjectKind | null {
    const storage = this.storageWanted(snapshot, economy, profile, skipped);
    if (storage !== null) return storage;
    if (!skipped.has(ObjectKind.Hovel) && this.needsHousing(snapshot, population)) return ObjectKind.Hovel;
    return this.gathererWanted(snapshot, economy, profile, skipped);
  }

  /**
   * `demolish` commands for the own Woodcutter huts with no tree left within their tree radius: they gather nothing,
   * yet fill the woodcutter cap and keep a worker. Call once per think; the gatherer is then built again by the trees.
   */
  public dryHuts(world: World, snapshot: RealmSnapshot): readonly WorldCommand[] {
    const commands: WorldCommand[] = [];
    const info = OBJECT_KINDS[ObjectKind.WoodcutterHut];
    const radius = info.production?.treeRadius ?? 0;
    for (const hut of snapshot.buildings) {
      if (hut.kind !== ObjectKind.WoodcutterHut) continue;
      const reach = TreeTally.reach(hut.tx, hut.ty, info.width, info.height, radius);
      if (new TreeTally(world, reach).count(reach) === 0) commands.push({ type: 'demolish', objectId: hut.id });
    }
    return commands;
  }

  /**
   * The storage building for the first resource (in `RESOURCE_KINDS` order) that is nearly full and whose storage
   * kind is neither skipped nor at its `profile.storage` cap, or null.
   */
  private storageWanted(
    snapshot: RealmSnapshot,
    economy: EconomyView,
    profile: LevelProfile,
    skipped: ReadonlySet<ObjectKind>,
  ): ObjectKind | null {
    for (const kind of RESOURCE_KINDS) {
      if (economy.amount(kind) * 10 < AI_CONFIG.storageFullTenths * economy.capacity(kind)) continue;
      const food = kind === ResourceKind.Food;
      const storage = food ? ObjectKind.Granary : ObjectKind.Stockpile;
      const cap = food ? profile.storage.granaries : profile.storage.stockpiles;
      if (!skipped.has(storage) && (snapshot.counts.get(storage) ?? 0) < cap) return storage;
    }
    return null;
  }

  /** True when every home is full and the job buildings outnumber the housing. */
  private needsHousing(snapshot: RealmSnapshot, population: PopulationSummary): boolean {
    if (population.count < population.housing) return false;
    let jobs = 0;
    for (const kind of JOB_KINDS) jobs += snapshot.counts.get(kind) ?? 0;
    return jobs > population.housing;
  }

  /** A Woodcutter hut below `profile.minHuts`, else the gatherer of the scarcest resource below its cap; not skipped. */
  private gathererWanted(
    snapshot: RealmSnapshot,
    economy: EconomyView,
    profile: LevelProfile,
    skipped: ReadonlySet<ObjectKind>,
  ): ObjectKind | null {
    const huts = snapshot.counts.get(ObjectKind.WoodcutterHut) ?? 0;
    if (!skipped.has(ObjectKind.WoodcutterHut) && huts < profile.minHuts) return ObjectKind.WoodcutterHut;
    const tenths = (resource: ResourceKind): number =>
      Math.floor((economy.amount(resource) * 10) / Math.max(1, economy.capacity(resource)));
    const order = [...GATHERERS].sort((a, b) => tenths(a.resource) - tenths(b.resource)); // stable: ties keep order
    for (const gatherer of order) {
      if (skipped.has(gatherer.kind)) continue;
      if ((snapshot.counts.get(gatherer.kind) ?? 0) < profile.gatherers[gatherer.cap]) return gatherer.kind;
    }
    return null;
  }
}
