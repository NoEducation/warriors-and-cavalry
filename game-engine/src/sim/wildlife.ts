// Every wild animal: herds and packs that rest, pick a goal near their leader or home, walk there, and retry when blocked.
import { Animal } from './animal';
import { AnimalGoals, REST_DRAW } from './animal-goals';
import { type AnimalKind, ANIMAL_KIND_LIST, ANIMAL_KINDS } from './animal-kind';
import type { AnimalView } from './animal-view';
import { StepWalker } from './step-walker';
import { WalkMode } from './walk-rules';
import { WILDLIFE_CONFIG } from './wildlife-config';
import type { World } from './world';

/** Doublings of the retry wait after which it is surely at `retryMaxTicks`; keeps the shift from overflowing. */
const MAX_RETRY_SHIFT = 20;

export class Wildlife {
  /** Animals in ascending id order; ids start at 1 and are contiguous, so animal `id` is `animals[id - 1]`. */
  private readonly animalList: Animal[] = [];
  private readonly goals: AnimalGoals;
  /** One walker per kind, each stepping at that kind's pace. */
  private readonly walkers = new Map<AnimalKind, StepWalker>();

  /** The wildlife of `world`, with no animals yet. */
  public constructor(private readonly world: World) {
    this.goals = new AnimalGoals(world);
    const { width, height } = world.map;
    for (const kind of ANIMAL_KIND_LIST) {
      this.walkers.set(kind, new StepWalker(width, height, this.goals.walkClass, ANIMAL_KINDS[kind].pace));
    }
  }

  /** All animals in ascending id order. */
  public animals(): Iterable<AnimalView> {
    return this.animalList;
  }

  /** The id the next animal will get. */
  public get nextId(): number {
    return this.animalList.length + 1;
  }

  /**
   * Adds an animal of `kind` on tile (tx, ty) in the group led by `groupId`, or leading its own group when omitted.
   * For the map generator and tests only; throws a RangeError when `groupId` names no leader.
   */
  public spawn(kind: AnimalKind, tx: number, ty: number, groupId?: number): Animal {
    const id = this.nextId;
    const group = groupId ?? id;
    if (group !== id && !this.animalList[group - 1]?.isLeader) throw new RangeError(`no group leader ${group}`);
    const animal = new Animal(id, kind, group, tx, ty);
    this.animalList.push(animal);
    return animal;
  }

  /** Advances every animal by one tick, in id order: walking, resting, or deciding where to go next. */
  public tick(): void {
    for (const a of this.animalList) {
      if (!a.walkDone) this.walk(a);
      else this.rest(a);
    }
  }

  /** One tick of a walk: search again when the way ahead is blocked, else step, and start resting at the end. */
  private walk(a: Animal): void {
    const walker = this.walkers.get(a.kind)!;
    if (walker.isNextStepBlocked(a, this.goals.walkClass)) {
      this.decide(a);
      return;
    }
    walker.tick(a, this.goals.walkClass);
    if (a.walkDone) a.restTicks = this.restLength(a);
  }

  /**
   * One tick of rest: flee a building nearby (checked now and then, unless it settled near one for want of a clear
   * spot), count the rest down, or pick a new goal.
   */
  private rest(a: Animal): void {
    const alarmCheck = a.failures === 0 && a.calm === 0 && (this.world.tickCount + a.id) % WILDLIFE_CONFIG.alarmCheckTicks === 0;
    if (alarmCheck && this.goals.nearBuilding(a.tx, a.ty, ANIMAL_KINDS[a.kind].shyness)) this.decide(a);
    else if (a.restTicks > 0) a.restTicks--;
    else this.decide(a);
  }

  /** Picks a goal and walks there; when none is found, stops walking, counts a failure and waits longer after each one in a row. */
  private decide(a: Animal): void {
    const leader = this.animalList[a.groupId - 1];
    const goal = this.goals.pick(a, leader, this.world.tickCount);
    const walker = this.walkers.get(a.kind)!;
    if (goal !== null && walker.walkTo(a, [goal], WILDLIFE_CONFIG.maxExpanded, WalkMode.Ground, this.goals.walkClass)) {
      a.failures = 0;
      a.goalTx = goal.tx;
      a.goalTy = goal.ty;
      a.calm = goal.calm;
      return;
    }
    a.startWalk([]); // drop a blocked path, so the animal rests through its back-off instead of deciding every tick
    a.failures++;
    const shift = Math.min(a.failures - 1, MAX_RETRY_SHIFT);
    a.restTicks = Math.min(WILDLIFE_CONFIG.retryBaseTicks << shift, WILDLIFE_CONFIG.retryMaxTicks);
  }

  /** A rest length for `a` starting now, from `minRest` to `maxRest` ticks. */
  private restLength(a: Animal): number {
    const { minRest, maxRest } = ANIMAL_KINDS[a.kind];
    return minRest + Math.floor(this.goals.draw(a.id, this.world.tickCount, REST_DRAW) * (maxRest - minRest + 1));
  }
}
