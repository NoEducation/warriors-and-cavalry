// A smith's worker's walk to storage for its building's input (iron) and back: the iron leaves the stock when the
// worker picks it up at the store, and goes into the building when it returns.
import type { Economy } from './economy';
import type { Peasant } from './peasant';
import type { Load } from './peasant-view';
import type { PopulationHost } from './population-host';
import { targetAtWalkEnd, targetTiles } from './path-targets';
import { resources, ResourceKind } from './resource-kind';
import type { StepWalker } from './step-walker';
import type { StoragePlaces } from './storage-places';

/** The buildings' side of fetching: what a building waits for, and taking it. `Production` is one. */
export interface InputHolder {
  /** True when building `buildingId` makes its goods from an input its worker fetches. */
  takesInput(buildingId: number): boolean;
  /** The input a worker should set out for now: null when the building needs none or its output is full. */
  inputNeeded(buildingId: number): Load | null;
  /** The input building `buildingId` takes now, full output or not; null when it takes none or holds it. */
  inputWanted(buildingId: number): Load | null;
  /** Hands building `buildingId` the input it asked for. */
  giveInput(buildingId: number): void;
}

/** The stock that `load` takes, as an amount of every resource. */
function costOf(load: Load): ReturnType<typeof resources> {
  const amount = (kind: ResourceKind): number => (load.resource === kind ? load.amount : 0);
  const { Wood, Stone, Food, Iron, Swords, Armour } = ResourceKind;
  return resources(amount(Wood), amount(Stone), amount(Food), amount(Iron), amount(Swords), amount(Armour));
}

export class FetchTrips {
  /** Fetches in `world` from the storage places `stores`, paid from `economy`, for the buildings `inputs` describes. */
  public constructor(
    private readonly world: PopulationHost,
    private readonly stores: StoragePlaces,
    private readonly economy: Economy,
    private readonly inputs: InputHolder,
    private readonly walker: StepWalker,
  ) {}

  /** True when `p` works at a building that takes an input: its standing at work is this class's part. */
  public handles(p: Peasant): boolean {
    return this.inputs.takesInput(p.workplaceId);
  }

  /**
   * One tick of `p` standing at work: waits out a failed search, then sets out for storage once its building waits
   * for an input the stock holds. With no storage place in reach it waits at work and looks again later.
   */
  public tickWorking(p: Peasant): void {
    if (p.waitTicks > 0) {
      p.countDownWait();
      return;
    }
    const input = this.inputs.inputNeeded(p.workplaceId);
    if (input === null || this.economy.amount(input.resource) < input.amount) return;
    if (this.planFetch(p)) p.headToFetch();
    else p.waitToRetry();
  }

  /**
   * One tick of a fetch walk: waits out a failed search, re-routes when its store is gone or the way is blocked, and
   * at the store takes the input from the stock (lower ids first, as peasants tick in id order). When the stock has
   * run short it walks back empty-handed.
   */
  public tick(p: Peasant): void {
    if (p.waitTicks > 0) {
      if (!p.countDownWait()) return;
      if (!this.atTarget(p) && !this.planFetch(p)) return p.waitToRetry();
    } else if (!this.stores.has(p.targetId) || this.walker.isNextStepBlocked(p)) {
      if (!this.planFetch(p)) return p.waitToRetry();
    }
    this.walker.tick(p);
    if (p.stepTicks !== 0 || p.pathIndex < p.path.length || p.waitTicks > 0) return;
    if (!this.atTarget(p)) {
      if (!this.planFetch(p)) p.waitToRetry();
      return;
    }
    this.takeInput(p);
  }

  /**
   * Call when `p` reaches its workplace: hands any input it carries to the building and returns true, else false.
   * The building takes it even while its output is full, and forges it once there is room.
   */
  public arriveWithInput(p: Peasant): boolean {
    if (!p.load) return false;
    p.handInput();
    if (this.inputs.inputWanted(p.workplaceId) !== null) this.inputs.giveInput(p.workplaceId);
    return true;
  }

  /** At the store: pays the input from the stock and carries it back, or (the stock ran short) walks back empty. */
  private takeInput(p: Peasant): void {
    const input = this.inputs.inputWanted(p.workplaceId);
    if (input && this.economy.spend(costOf(input))) p.carryInput(input);
    else p.returnEmpty();
    if (!this.walker.walkTo(p, this.world.accessTiles(p.workplaceId))) p.waitToRetry();
  }

  /** Plans one walk toward every storage place for the input; false when none is in reach. */
  private planFetch(p: Peasant): boolean {
    const input = this.inputs.inputWanted(p.workplaceId);
    const candidates = input ? this.stores.candidatesFor(input.resource) : [];
    p.setTarget(null);
    if (!this.walker.walkTo(p, targetTiles(candidates))) return false;
    p.setTarget(targetAtWalkEnd(p, candidates)?.id ?? null);
    return true;
  }

  /** True when `p` stands on an access tile of its target store. */
  private atTarget(p: Peasant): boolean {
    const id = p.targetId;
    return id !== null && this.world.accessTiles(id).some((t) => t.tx === p.tx && t.ty === p.ty);
  }
}
