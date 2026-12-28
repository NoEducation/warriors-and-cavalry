// The builder: turns the brain's wanted buildings into placement commands it can pay for, on sites the finder offers.
import type { EconomyView } from '../sim/economy';
import { Footprint } from '../sim/footprint';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { OPENING_KINDS } from '../sim/opening';
import { NO_RESOURCES, RESOURCE_KINDS, type ResourceAmounts, ResourceKind } from '../sim/resource-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import { clearingSite } from './clearing-site';
import { keepsHomeOpen } from './home-access';
import type { RealmSnapshot } from './realm-snapshot';
import type { SiteFinder } from './site-finder';
import { woodReserve } from './wood-reserve';

/**
 * A building the brain wants, in priority order; `reason` only for tests and debugging. With `near`, it is wanted in
 * reach of that tile (a Woodcutter hut to clear a tree off the wall ring, see `clearingSite`); with `inTown`, only on a
 * plot of the castle's town.
 */
export interface BuildRequest {
  readonly kind: ObjectKind;
  readonly reason: 'opening' | 'economy' | 'army' | 'castle' | 'answer';
  readonly near?: TileCoord;
  readonly inTown?: boolean;
}

/** Places wanted buildings it can pay for, and gives up on those that find no site think after think. */
export class Builder {
  /** Failed thinks per request key (`reason:kind`), inserted in the order they first failed. */
  private readonly failures = new Map<string, number>();
  /** The requests given up since the last `takeDropped`, in the order they were given up. */
  private dropped: BuildRequest[] = [];

  /** A builder placing on the sites `finder` offers. */
  public constructor(private readonly finder: SiteFinder) {}

  /**
   * Commands placing `requests` in order, at most `profile.buildsPerThink`, only those the economy can afford now (a
   * request it cannot afford stops the list: no skipping ahead to cheaper ones, but below `profile.minHuts` an
   * affordable Woodcutter hut may still be placed). Each request's search gets an even share of what is left of the
   * finder's think budget, so a long search does not starve the requests after it. An affordable request with no site
   * is passed over; when the finder has tried every ring for its kind, the think counts as failed for its key, and
   * after `AI_CONFIG.giveUpTries` failed thinks the request is reported by `takeDropped`. A search that only ran out of
   * its share is not a failure: it goes on next think. While the slot owns fewer Woodcutter huts than
   * `profile.minHuts`, a hut's wood is kept (`woodReserve`): a request other than a hut that would leave less is passed
   * over. A request with `near` is sited by `clearingSite` and, like one `inTown`, never counted as failed. Call once per think.
   */
  public place(
    world: World,
    snapshot: RealmSnapshot,
    requests: readonly BuildRequest[],
    economy: EconomyView,
    profile: LevelProfile,
  ): readonly WorldCommand[] {
    const commands: WorldCommand[] = [];
    const planned: Footprint[] = [];
    const spent = RESOURCE_KINDS.map(() => 0);
    const opening = world.openingOf(snapshot.slot);
    const reserve = woodReserve(snapshot, profile);
    let stopped = false;
    for (const [index, request] of requests.entries()) {
      if (commands.length >= profile.buildsPerThink) break;
      const hut = request.kind === ObjectKind.WoodcutterHut;
      if (stopped && !(hut && reserve > 0)) break;
      const free = opening?.phase === 'opening' && OPENING_KINDS.includes(request.kind);
      const cost = free ? NO_RESOURCES : OBJECT_KINDS[request.kind].cost;
      if (!this.affordable(economy, spent, cost)) {
        stopped = true;
        continue;
      }
      const wood = cost[ResourceKind.Wood];
      const left = economy.amount(ResourceKind.Wood) - spent[ResourceKind.Wood]! - wood;
      if (!hut && wood > 0 && left < reserve) continue;
      this.finder.share(requests.length - index);
      const near = request.near;
      const site = near === undefined
        ? this.siteFor(world, request, snapshot, planned)
        : clearingSite(world, snapshot, this.finder.reserved, request.kind, near, planned);
      const key = `${request.reason}:${request.kind}`;
      if (site === null) {
        if (near === undefined && !request.inTown && this.finder.exhausted(request.kind)) this.failed(key, request);
        continue;
      }
      this.failures.delete(key);
      if (near === undefined) this.finder.reset(request.kind);
      for (const kind of RESOURCE_KINDS) spent[kind]! += cost[kind];
      planned.push(Footprint.of(request.kind, site.tx, site.ty));
      commands.push({ type: 'placeBuilding', kind: request.kind, tx: site.tx, ty: site.ty });
    }
    return commands;
  }

  /** The requests given up since the last call (no site after `AI_CONFIG.giveUpTries` failed thinks), in order. */
  public takeDropped(): readonly BuildRequest[] {
    const out = this.dropped;
    this.dropped = [];
    return out;
  }

  /** Forgets the failed thinks counted for `request`; call when a dropped request is tried again. */
  public forget(request: BuildRequest): void {
    this.failures.delete(`${request.reason}:${request.kind}`);
  }

  /** True when what is left after `spent` covers `cost`. */
  private affordable(economy: EconomyView, spent: readonly number[], cost: ResourceAmounts): boolean {
    return RESOURCE_KINDS.every((kind) => economy.amount(kind) - spent[kind]! >= cost[kind]);
  }

  /**
   * The finder's next site for the request that overlaps none of this think's planned footprints and keeps the home open
   * (`keepsHomeOpen`, run once per such site), or null.
   */
  private siteFor(
    world: World,
    { kind, inTown = false }: BuildRequest,
    snapshot: RealmSnapshot,
    planned: readonly Footprint[],
  ): TileCoord | null {
    for (;;) {
      const site = this.finder.find(world, kind, snapshot, inTown);
      if (site === null) return null;
      const footprint = Footprint.of(kind, site.tx, site.ty);
      if (planned.some((other) => this.overlaps(footprint, other))) continue;
      if (keepsHomeOpen(world, snapshot, planned, footprint, this.finder.reserved)) return site;
    }
  }

  /** True when the two footprints share a tile. */
  private overlaps(a: Footprint, b: Footprint): boolean {
    return a.tx < b.tx + b.width && b.tx < a.tx + a.width && a.ty < b.ty + b.height && b.ty < a.ty + a.height;
  }

  /** Counts one failed think for `key`; at `AI_CONFIG.giveUpTries` the request is dropped and its count forgotten. */
  private failed(key: string, request: BuildRequest): void {
    const count = (this.failures.get(key) ?? 0) + 1;
    if (count < AI_CONFIG.giveUpTries) {
      this.failures.set(key, count);
      return;
    }
    this.failures.delete(key);
    this.dropped.push(request);
  }
}
