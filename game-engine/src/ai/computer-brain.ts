// The computer player's mind: one think reads the realm, gathers the advisors' wishes and turns them into commands.
import type { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import { type BuildRequest, Builder } from './builder';
import { EconomyAdvisor } from './economy-advisor';
import { OpeningAdvisor } from './opening-advisor';
import { readRealm } from './realm-snapshot';
import { SiteFinder } from './site-finder';

/** A drop waiting to be retried: what was given up and when. */
interface Drop {
  readonly request: BuildRequest;
  /** The opening step dropped, or null for an economy kind. */
  readonly step: number | null;
  readonly tick: number;
}

/** Thinks for one slot: asks the advisors, places through the builder, and retries what it gave up after a while. */
export class ComputerBrain {
  private readonly finder: SiteFinder;
  private readonly builder: Builder;
  private readonly opening: OpeningAdvisor;
  private readonly economy = new EconomyAdvisor();
  /** Opening steps given up (no site anywhere). */
  private readonly droppedSteps = new Set<number>();
  /** Economy kinds given up (no site anywhere); the economy advisor passes over them. */
  private readonly droppedKinds = new Set<ObjectKind>();
  /** Every drop not yet retried, in the order it was dropped. */
  private drops: Drop[] = [];

  /** The mind of slot `slot` playing `profile`; `seed` (the map seed) varies where it searches for sites. */
  public constructor(
    private readonly slot: number,
    private readonly profile: LevelProfile,
    seed: number,
  ) {
    this.finder = new SiteFinder(slot, seed);
    this.builder = new Builder(this.finder);
    this.opening = new OpeningAdvisor(profile.opening);
  }

  /**
   * One think: the commands to submit now, in order. Asks for the opening's next step (while the list has steps
   * left), then, once the opening phase is over, the economy advisor's building; places what the builder can pay
   * for, and sets aside steps and kinds the builder gave up on until `AI_CONFIG.dropRetryTicks` have passed.
   */
  public think(world: World): readonly WorldCommand[] {
    const economy = world.economyOf(this.slot);
    const population = world.populationOf(this.slot);
    if (economy === null || population === null) return [];
    this.finder.newThink();
    this.retryDue(world.tickCount);
    const snapshot = readRealm(world, this.slot);
    const requests: BuildRequest[] = [];
    const step = this.opening.next(snapshot, this.droppedSteps);
    if (step !== null) requests.push({ kind: step.kind, reason: 'opening' });
    if (world.openingOf(this.slot)?.phase !== 'opening') {
      const wanted = this.economy.wants(snapshot, economy, population, this.profile, this.droppedKinds);
      if (wanted !== null) requests.push({ kind: wanted, reason: 'economy' });
    }
    const commands = this.builder.place(world, snapshot, requests, economy, this.profile);
    for (const request of this.builder.takeDropped()) {
      if (request.reason === 'opening' && step !== null) {
        this.droppedSteps.add(step.step);
        this.drops.push({ request, step: step.step, tick: world.tickCount });
      } else if (request.reason === 'economy') {
        this.droppedKinds.add(request.kind);
        this.drops.push({ request, step: null, tick: world.tickCount });
      }
    }
    return commands;
  }

  /**
   * Takes back every drop at least `AI_CONFIG.dropRetryTicks` old: the step or kind is wanted again, its failed
   * thinks are forgotten and the finder searches for its kind from the start.
   */
  private retryDue(tick: number): void {
    const due = this.drops.filter((drop) => tick - drop.tick >= AI_CONFIG.dropRetryTicks);
    if (due.length === 0) return;
    this.drops = this.drops.filter((drop) => tick - drop.tick < AI_CONFIG.dropRetryTicks);
    for (const drop of due) {
      if (drop.step !== null) this.droppedSteps.delete(drop.step);
      else this.droppedKinds.delete(drop.request.kind);
      this.builder.forget(drop.request);
      this.finder.reset(drop.request.kind);
    }
  }
}
