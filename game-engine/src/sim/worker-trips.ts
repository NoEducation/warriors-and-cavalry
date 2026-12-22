// Workers return gathered goods to their own workplace.
import type { Economy } from './economy';
import type { FetchTrips } from './fetch-trips';
import type { Jobs } from './jobs';
import type { Peasant } from './peasant';
import type { StepWalker } from './step-walker';
import type { Load } from './peasant-view';
import type { PopulationHost } from './population-host';
import type { WoodcutterTrips } from './woodcutter-trips';

export class WorkerTrips {
  /**
   * Coordinates gathering, input collection and local delivery.
   */
  public constructor(
    private readonly world: PopulationHost,
    private readonly economy: Economy,
    private readonly jobs: Jobs,
    private readonly walker: StepWalker,
    private readonly woodcutters: WoodcutterTrips,
    private readonly fetches: FetchTrips,
  ) {}

  /** Sends the new worker `p` from where it stands to its workplace; false when there is no way there. */
  public startWork(p: Peasant): boolean {
    return this.planWorkWalk(p);
  }

  /**
   * Credits on-site production immediately. Woodcutters must first return to their huts. Returns
   * the tree a chopping woodcutter has just felled (for the caller to remove), else null.
   */
  public carry(p: Peasant, load: Load): number | null {
    const felled = p.state === 'chopping' ? p.treeId : null;
    if (felled === null) {
      this.economy.deposit(p.workplaceId, load.resource, load.amount);
      return null;
    }
    this.woodcutters.release(p);
    p.pickUp(load);
    this.planDelivery(p);
    return felled;
  }

  /**
   * Frees the tree `p` has claimed and its job, for the caller to remove it (its load is lost). Fine when its
   * workplace is already gone.
   */
  public dismiss(p: Peasant): void {
    this.woodcutters.release(p);
    this.jobs.release(p);
  }

  /** True while waiting for a blocked route to work, an input or a tree. */
  public isStranded(p: Peasant): boolean {
    if (p.waitTicks === 0) return false;
    if (p.state === 'toWork' || p.state === 'toWorkBack') return true;
    if (p.state === 'toFetch' || p.state === 'toStore') return true;
    return this.woodcutters.isCutOff(p);
  }

  /**
   * Advances the worker `p` by one tick of what its state has it do. Call once per tick per peasant, in ascending id
   * order.
   */
  public tick(p: Peasant): void {
    switch (p.state) {
      case 'chopping': // production hands it the wood when the tree falls (see `carry`)
        break;
      case 'working': // stands at work (production hands it each batch); a smith's worker may set out for iron
        if (this.fetches.handles(p)) this.fetches.tickWorking(p);
        else this.woodcutters.tick(p);
        break;
      case 'toTree': // a woodcutter walks to its tree or waits for a free one
        this.woodcutters.tick(p);
        break;
      case 'toFetch':
        this.fetches.tick(p);
        break;
      case 'toWork':
      case 'toWorkBack':
        this.tickToWork(p);
        break;
      case 'toStore':
        this.tickToStore(p);
        break;
    }
  }

  /**
   * Walking to work (first or after a delivery): re-routes when blocked, starts working on arrival. With no way
   * there it waits where it stands and searches again, keeping its job.
   */
  private tickToWork(p: Peasant): void {
    if (p.waitTicks > 0) {
      if (!p.countDownWait()) return;
      if (!this.planWorkWalk(p)) return p.waitToRetry();
    } else if (this.walker.isNextStepBlocked(p) && !this.planWorkWalk(p)) {
      return p.waitToRetry();
    }
    this.walker.tick(p);
    if (!this.isWalkDone(p)) return;
    if (this.isAt(p, p.workplaceId)) {
      this.fetches.arriveWithInput(p);
      this.woodcutters.arriveAtWork(p);
    }
    else if (!this.planWorkWalk(p)) p.waitToRetry();
  }

  /** Carrying a load: waits out a failed search, re-routes when needed, delivers on arrival. */
  private tickToStore(p: Peasant): void {
    if (p.waitTicks > 0) {
      if (!p.countDownWait()) return;
      this.planDelivery(p);
    } else if (this.walker.isNextStepBlocked(p)) {
      this.planDelivery(p);
    }
    this.walker.tick(p);
    if (!this.isWalkDone(p)) return;
    if (this.isAt(p, p.targetId)) this.deliverLoad(p);
    else this.planDelivery(p);
  }

  /** Stores `p`'s load (what does not fit is lost) and sends it back to work, or has it wait when it cannot. */
  private deliverLoad(p: Peasant): void {
    const load = p.deliver();
    if (load) this.economy.deposit(p.workplaceId, load.resource, load.amount);
    this.woodcutters.arriveAtWork(p);
  }

  /** True when `p` stands at the end of its walk (no step under way, no tile left) and is not waiting to search. */
  private isWalkDone(p: Peasant): boolean {
    return p.stepTicks === 0 && p.pathIndex >= p.path.length && p.waitTicks === 0;
  }

  /** Searches from where `p` stands toward its workplace's access tiles; false when there is no way there. */
  private planWorkWalk(p: Peasant): boolean {
    return this.walker.walkTo(p, this.world.accessTiles(p.workplaceId));
  }

  /** Return to any accessible entrance of the assigned workplace. */
  private planDelivery(p: Peasant): void {
    p.setTarget(p.workplaceId);
    // A woodcutter can now be anywhere on the map, including on the far side of a long detour.
    const { width, height } = this.world.map;
    if (!this.walker.walkTo(p, this.world.accessTiles(p.workplaceId), width * height)) p.waitToRetry();
  }

  /** True when `p` stands on an access tile of the building `objectId`. */
  private isAt(p: Peasant, objectId: number | null): boolean {
    if (objectId === null) return false;
    return this.world.accessTiles(objectId).some((t) => t.tx === p.tx && t.ty === p.ty);
  }
}
