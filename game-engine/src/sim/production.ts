// Production buildings: per-building cycle progress, whether each can work, and the batches finished every tick.
import type { Economy } from './economy';
import type { GameMap } from './game-map';
import type { MapObject } from './map-object';
import { OBJECT_KINDS, ObjectKind, type ProductionInfo } from './object-kind';
import type { Load } from './peasant-view';
import type { ResourceKind } from './resource-kind';

/**
 * Why a production building is or is not advancing. `Production` itself reports only `working`, `noTrees` and
 * `storageFull`; the worker statuses come from the building's job (see `Jobs.status`).
 */
export type ProductionStatus =
  | 'working'
  | 'noTrees'
  | 'noInput'
  | 'workerFetching'
  | 'storageFull'
  | 'noWorker'
  | 'workerOnTheWay'
  | 'workerDelivering'
  | 'workerCannotReach';

/** A batch finished by a production building this tick, to be carried to storage by its worker. */
export interface ProductionOutput {
  readonly buildingId: number;
  readonly resource: ResourceKind;
  readonly amount: number;
}

/** What a production building is doing: its status and how many of `cycleTicks` it has done in this cycle. */
export interface ProductionState {
  readonly status: ProductionStatus;
  readonly progress: number;
  readonly cycleTicks: number;
  /** For a building that takes an input: whether it holds one now. Absent for the others. */
  readonly holdsInput?: boolean;
}

/** One producing building and its mutable progress. */
interface Producer {
  readonly object: MapObject;
  readonly info: ProductionInfo;
  readonly width: number;
  readonly height: number;
  progress: number;
  /** Cached tree check for buildings that need trees; null when it must be recomputed. */
  treesNearby: boolean | null;
  /** True while it holds the input of its next cycle (buildings without an input never do). */
  holds: boolean;
}

/** One worker per producer. These limits belong to the base keep. */
const KEEP_LIMITS: Readonly<Partial<Record<ObjectKind, number>>> = Object.freeze({
  [ObjectKind.WoodcutterHut]: 10,
  [ObjectKind.Quarry]: 5,
  [ObjectKind.IronMine]: 3,
});

export class Production {
  /** Whether this realm already has every workplace allowed for this kind. */
  public atLimit(kind: ObjectKind): boolean {
    const limit = KEEP_LIMITS[kind];
    if (limit === undefined) return false;
    let count = 0;
    for (const { object } of this.producers.values()) {
      if (object.kind === kind && ++count >= limit) return true;
    }
    return false;
  }

  /** Producers by object id; ids only increase, so insertion order is ascending id order. */
  private readonly producers = new Map<number, Producer>();

  /** Works on `economy`; `isTreeAt` says whether a tree stands on an in-bounds tile of `map`. */
  public constructor(
    private readonly map: GameMap,
    private readonly economy: Economy,
    private readonly isTreeAt: (tx: number, ty: number) => boolean,
  ) {}

  /** Call for every object added to the world: starts a producer at progress 0, or updates the tree checks. */
  public added(object: MapObject): void {
    if (object.kind === ObjectKind.Tree) {
      for (const p of this.producers.values()) {
        if (p.treesNearby === false && this.inTreeRange(p, object)) p.treesNearby = true;
      }
      return;
    }
    const { production, width, height } = OBJECT_KINDS[object.kind];
    if (!production) return;
    this.producers.set(object.id, { object, info: production, width, height, progress: 0, treesNearby: null, holds: false });
  }

  /** Call for every object removed from the world: forgets a producer, or invalidates tree checks near a tree. */
  public removed(object: MapObject): void {
    if (object.kind !== ObjectKind.Tree) {
      this.producers.delete(object.id);
      return;
    }
    for (const p of this.producers.values()) {
      if (p.treesNearby === true && this.inTreeRange(p, object)) p.treesNearby = null;
    }
  }

  /**
   * Advances by one tick, in ascending id order, every producer whose worker is present (`workerPresent(id)`) and
   * that can work. Returns the batches of the cycles that completed; they are not added to the economy here.
   */
  public tick(workerPresent: (buildingId: number) => boolean): ProductionOutput[] {
    const outputs: ProductionOutput[] = [];
    for (const p of this.producers.values()) {
      if (!workerPresent(p.object.id) || this.status(p) !== 'working') continue;
      p.progress++;
      if (p.progress < p.info.cycleTicks) continue;
      outputs.push({ buildingId: p.object.id, resource: p.info.resource, amount: p.info.yield });
      p.progress = 0;
      p.holds = false;
    }
    return outputs;
  }

  /** The state of the producer with `objectId`, or null when that object does not exist or does not produce. */
  public state(objectId: number): ProductionState | null {
    const p = this.producers.get(objectId);
    if (!p) return null;
    const state = { status: this.status(p), progress: p.progress, cycleTicks: p.info.cycleTicks };
    return p.info.input ? { ...state, holdsInput: p.holds } : state;
  }

  /**
   * The input building `buildingId` waits for: null when it takes none, already holds it, or its output is full (so
   * no iron is fetched that could not be forged). Its worker fetches this from storage.
   */
  public inputNeeded(buildingId: number): Load | null {
    const p = this.producers.get(buildingId);
    return p && !this.isFull(p) ? this.inputWanted(buildingId) : null;
  }

  /**
   * The input building `buildingId` takes now, full output or not: null when it takes none or already holds it. A
   * worker already on its way hands over what it carries whenever this is not null, so no fetched iron is lost.
   */
  public inputWanted(buildingId: number): Load | null {
    const p = this.producers.get(buildingId);
    return p?.info.input && !p.holds ? p.info.input : null;
  }

  /** True when building `buildingId` makes its goods from an input its worker fetches. */
  public takesInput(buildingId: number): boolean {
    return this.producers.get(buildingId)?.info.input !== undefined;
  }

  /** Hands building `buildingId` the input it asked for; its worker calls this on returning with it. */
  public giveInput(buildingId: number): void {
    const p = this.producers.get(buildingId);
    if (!p?.info.input || p.holds) throw new Error(`building ${buildingId} takes no input now`);
    p.holds = true;
  }

  /** Ticks done in the current cycle of the producer with `objectId`; null when it does not exist or produce. */
  public progress(objectId: number): number | null {
    return this.producers.get(objectId)?.progress ?? null;
  }

  private status(p: Producer): ProductionStatus {
    if (p.info.treeRadius !== null && !this.hasTreesNearby(p)) return 'noTrees';
    if (this.isFull(p)) return 'storageFull';
    if (p.info.input && !p.holds) return 'noInput';
    return 'working';
  }

  private isFull(p: Producer): boolean {
    const { resource } = p.info;
    return this.economy.amount(resource) >= this.economy.capacity(resource);
  }

  private hasTreesNearby(p: Producer): boolean {
    if (p.treesNearby === null) p.treesNearby = this.scanForTrees(p);
    return p.treesNearby;
  }

  /** Looks at every in-bounds tile within the producer's tree radius of its footprint. */
  private scanForTrees(p: Producer): boolean {
    const r = p.info.treeRadius ?? 0;
    const { tx, ty } = p.object;
    const x0 = Math.max(0, tx - r);
    const y0 = Math.max(0, ty - r);
    const x1 = Math.min(this.map.width - 1, tx + p.width - 1 + r);
    const y1 = Math.min(this.map.height - 1, ty + p.height - 1 + r);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) if (this.isTreeAt(x, y)) return true;
    }
    return false;
  }

  /** True when `tree` stands within the producer's tree radius (Chebyshev distance from the footprint). */
  private inTreeRange(p: Producer, tree: MapObject): boolean {
    if (p.info.treeRadius === null) return false;
    const { tx, ty } = p.object;
    const dx = Math.max(tx - tree.tx, 0, tree.tx - (tx + p.width - 1));
    const dy = Math.max(ty - tree.ty, 0, tree.ty - (ty + p.height - 1));
    return Math.max(dx, dy) <= p.info.treeRadius;
  }
}
