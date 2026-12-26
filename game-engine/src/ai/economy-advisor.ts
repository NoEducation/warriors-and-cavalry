// The economy advisor: after the opening, the housing or gathering building the computer wants next.
import type { EconomyView } from '../sim/economy';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import { ResourceKind } from '../sim/resource-kind';
import { type LevelProfile } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';

/** Buildings that employ a worker (or, for the Barracks, the room it asks of the housing). */
const JOB_KINDS = Object.values(ObjectKind).filter((kind) =>
  OBJECT_KINDS[kind].production !== null || kind === ObjectKind.Barracks,
);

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
  Object.freeze({ resource: ResourceKind.Iron, kind: ObjectKind.IronMine, cap: 'ironMines' }),
] as const);

const NOTHING_SKIPPED: ReadonlySet<ObjectKind> = new Set();

/** Decides which housing or gathering building the economy needs next; holds no state. */
export class EconomyAdvisor {
  /**
   * After the opening: the gathering, or housing building wanted now, or null. The first rule that applies:
   * a Hovel when the workers fill
   * the housing and the job buildings outnumber it; a Woodcutter hut below `profile.minHuts`; iron industry on
   * profiles that develop it after the first Barracks; the gatherer of the
   * scarcest of Wood, Stone, Food and Iron (lowest tenths of capacity, ties in `RESOURCE_KINDS` order) below its cap.
   * Kinds in `skipped` (the brain's dropped kinds: no site anywhere) never apply.
   */
  public wants(
    snapshot: RealmSnapshot,
    economy: EconomyView,
    population: PopulationSummary,
    profile: LevelProfile,
    skipped: ReadonlySet<ObjectKind> = NOTHING_SKIPPED,
  ): ObjectKind | null {
    if (!skipped.has(ObjectKind.Hovel) && this.needsHousing(snapshot, population)) return ObjectKind.Hovel;
    return this.gathererWanted(snapshot, economy, profile, skipped);
  }

  /** True when every home is full and the job buildings outnumber the housing: a building stands idle for want of a worker. */
  public needsHousing(snapshot: RealmSnapshot, population: PopulationSummary): boolean {
    if (population.count < population.housing) return false;
    let jobs = 0;
    for (const kind of JOB_KINDS) jobs += snapshot.counts.get(kind) ?? 0;
    return jobs > population.housing;
  }

  /** Build one mine, then the smiths and siege workshop once iron arrives. Missing deposits must leave other work possible. */
  private industryWanted(snapshot: RealmSnapshot, economy: EconomyView, skipped: ReadonlySet<ObjectKind>): ObjectKind | null {
    if (!snapshot.counts.has(ObjectKind.IronMine)) {
      return skipped.has(ObjectKind.IronMine) ? null : ObjectKind.IronMine;
    }
    // Once either shop is running, its worker may take every delivery before the next think.
    const shops = [ObjectKind.Blacksmith, ObjectKind.Armourer, ObjectKind.SiegeWorkshop];
    if (!shops.some((kind) => snapshot.counts.has(kind)) && economy.amount(ResourceKind.Iron) === 0) return null;
    for (const kind of shops) {
      if (snapshot.counts.has(kind) || skipped.has(kind)) continue;
      if (economy.amount(ResourceKind.Stone) >= OBJECT_KINDS[kind].cost[ResourceKind.Stone]) return kind;
    }
    return null;
  }

  /** Secure the minimum huts, develop industry and expand the scarcest resource's gatherer below its cap. */
  private gathererWanted(
    snapshot: RealmSnapshot,
    economy: EconomyView,
    profile: LevelProfile,
    skipped: ReadonlySet<ObjectKind>,
  ): ObjectKind | null {
    const huts = snapshot.counts.get(ObjectKind.WoodcutterHut) ?? 0;
    if (!skipped.has(ObjectKind.WoodcutterHut) && huts < profile.minHuts) return ObjectKind.WoodcutterHut;
    if (profile.gatherers.ironMines > 0 && snapshot.counts.has(ObjectKind.Barracks)) {
      const industry = this.industryWanted(snapshot, economy, skipped);
      if (industry !== null) return industry;
    }
    const tenths = (resource: ResourceKind): number =>
      Math.floor((economy.amount(resource) * 10) / Math.max(1, economy.capacity(resource)));
    const order = [...GATHERERS].sort((a, b) => tenths(a.resource) - tenths(b.resource)); // stable: ties keep order
    for (const gatherer of order) {
      if (skipped.has(gatherer.kind)) continue;
      if (gatherer.kind === ObjectKind.IronMine && !snapshot.counts.has(ObjectKind.IronMine)) continue;
      if ((snapshot.counts.get(gatherer.kind) ?? 0) < profile.gatherers[gatherer.cap]) return gatherer.kind;
    }
    return null;
  }
}
