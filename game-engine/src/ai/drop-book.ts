// The computer player's drop book: the opening steps and kinds it gave up on, when to try them again, and the kinds
// it gave up on for good.
import type { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { BuildRequest, Builder } from './builder';
import type { OpeningStep } from './opening-advisor';
import type { RealmSnapshot } from './realm-snapshot';
import type { SiteFinder } from './site-finder';

/** A drop waiting to be retried: what was given up and when. */
interface Drop {
  readonly request: BuildRequest;
  /** The opening step dropped, or null for an economy or army kind. */
  readonly step: number | null;
  readonly tick: number;
}

/** Keeps what the builder gave up (no site anywhere) and takes it back after `AI_CONFIG.dropRetryTicks`. */
export class DropBook {
  /** Opening steps given up (no site anywhere). */
  private readonly steps = new Set<number>();
  /** Economy and army kinds given up (no site anywhere); the advisors' requests for them are passed over. */
  private readonly kinds = new Set<ObjectKind>();
  /** Every drop not yet retried, in the order it was dropped. */
  private drops: Drop[] = [];
  /** Kinds whose ground the finder never met: given up for good, every opening step of them included. */
  private readonly impossible = new Set<ObjectKind>();

  /** The drops of a brain with opening list `opening`, placing through `builder` on the sites `finder` offers. */
  public constructor(
    private readonly opening: readonly ObjectKind[],
    private readonly builder: Builder,
    private readonly finder: SiteFinder,
  ) {}

  /** The opening steps given up for now or for good. */
  public get droppedSteps(): ReadonlySet<number> {
    return this.steps;
  }

  /** The economy and army kinds given up for now or for good. */
  public get droppedKinds(): ReadonlySet<ObjectKind> {
    return this.kinds;
  }

  /** Sets aside what the builder gave up this think (`step`: this think's opening step), to retry from `tick` on. */
  public noteDrops(step: OpeningStep | null, tick: number): void {
    for (const request of this.builder.takeDropped()) {
      if (request.reason === 'opening' && step !== null) {
        this.steps.add(step.step);
        this.drops.push({ request, step: step.step, tick });
      } else if (request.reason !== 'opening') {
        this.kinds.add(request.kind);
        this.drops.push({ request, step: null, tick });
      }
    }
  }

  /**
   * False, and `kind` given up for good, when the finder says no site for it can ever exist: then it is dropped as an
   * economy or army kind and as every opening step asking for it, and never retried.
   */
  public possible(world: World, kind: ObjectKind, snapshot: RealmSnapshot): boolean {
    if (!this.finder.impossible(world, kind, snapshot)) return true;
    this.impossible.add(kind);
    this.kinds.add(kind);
    this.opening.forEach((stepKind, index) => {
      if (stepKind === kind) this.steps.add(index);
    });
    return false;
  }

  /**
   * Takes back every drop at least `AI_CONFIG.dropRetryTicks` old: the step or kind is wanted again, its failed
   * thinks are forgotten and the finder searches for its kind from the start. Call once per think, before asking.
   */
  public retryDue(tick: number): void {
    const due = this.drops.filter((drop) => tick - drop.tick >= AI_CONFIG.dropRetryTicks);
    if (due.length === 0) return;
    this.drops = this.drops.filter((drop) => tick - drop.tick < AI_CONFIG.dropRetryTicks);
    for (const drop of due) {
      if (this.impossible.has(drop.request.kind)) continue;
      if (drop.step !== null) this.steps.delete(drop.step);
      else this.kinds.delete(drop.request.kind);
      this.builder.forget(drop.request);
      this.finder.reset(drop.request.kind);
    }
  }
}
