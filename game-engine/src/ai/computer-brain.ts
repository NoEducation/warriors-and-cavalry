// The computer player's mind: one think reads the realm, gathers the advisors' wishes and turns them into commands.
import type { EconomyView } from '../sim/economy';
import type { ObjectKind } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import { ArmyAdvisor } from './army-advisor';
import { type BuildRequest, Builder } from './builder';
import { EconomyAdvisor } from './economy-advisor';
import { OpeningAdvisor, type OpeningStep } from './opening-advisor';
import { type RealmSnapshot, readRealm } from './realm-snapshot';
import { SiteFinder } from './site-finder';
import { WarPlanner } from './war-planner';

/** A drop waiting to be retried: what was given up and when. */
interface Drop {
  readonly request: BuildRequest;
  /** The opening step dropped, or null for an economy or army kind. */
  readonly step: number | null;
  readonly tick: number;
}

/** Thinks for one slot: asks the advisors, places through the builder, and retries what it gave up after a while. */
export class ComputerBrain {
  private readonly finder: SiteFinder;
  private readonly builder: Builder;
  private readonly opening: OpeningAdvisor;
  private readonly economy = new EconomyAdvisor();
  private readonly army = new ArmyAdvisor();
  private readonly war = new WarPlanner();
  /** Opening steps given up (no site anywhere). */
  private readonly droppedSteps = new Set<number>();
  /** Economy and army kinds given up (no site anywhere); the advisors' requests for them are passed over. */
  private readonly droppedKinds = new Set<ObjectKind>();
  /** Every drop not yet retried, in the order it was dropped. */
  private drops: Drop[] = [];
  /** Kinds whose ground the finder never met: given up for good, every opening step of them included. */
  private readonly impossible = new Set<ObjectKind>();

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
   * left), then, once the opening phase is over, the army advisor's Barracks and the economy advisor's building;
   * places what the builder can pay for, and sets aside steps and kinds the builder gave up on until
   * `AI_CONFIG.dropRetryTicks` have passed; kinds whose ground lies nowhere in reach are given up for good. After the
   * placements come the army's `trainUnit` commands (only on a think that placed nothing, so training never spends
   * what a building was paid with), its home defence (sparing the attack group) and, last, the war planner's
   * commands. Woodcutter huts with no tree left in reach are demolished first.
   */
  public think(world: World): readonly WorldCommand[] {
    const economy = world.economyOf(this.slot);
    const population = world.populationOf(this.slot);
    if (economy === null || population === null) return [];
    this.finder.newThink();
    this.retryDue(world.tickCount);
    const snapshot = readRealm(world, this.slot);
    const step = this.openingStep(world, snapshot);
    const requests: BuildRequest[] = step === null ? [] : [{ kind: step.kind, reason: 'opening' }];
    if (world.openingOf(this.slot)?.phase !== 'opening') {
      requests.push(...this.laterRequests(world, snapshot, economy, population));
    }
    const commands = this.builder.place(world, snapshot, requests, economy, this.profile);
    this.noteDrops(step, world.tickCount);
    const army = this.armyCommands(world, snapshot, economy, commands.length > 0);
    const dry = this.economy.dryHuts(world, snapshot);
    return [...dry, ...commands, ...army, ...this.war.plan(world, snapshot, this.profile)];
  }

  /** The opening's next step whose kind can stand somewhere (kinds that cannot are given up), or null. */
  private openingStep(world: World, snapshot: RealmSnapshot): OpeningStep | null {
    for (;;) {
      const step = this.opening.next(snapshot, this.droppedSteps);
      if (step === null || this.possible(world, step.kind, snapshot)) return step;
    }
  }

  /** After the opening: the army's Barracks and the economy's building, passing over dropped and impossible kinds. */
  private laterRequests(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    population: PopulationSummary,
  ): BuildRequest[] {
    const out = this.army.buildRequests(snapshot, this.profile).filter(
      (request) => !this.droppedKinds.has(request.kind) && this.possible(world, request.kind, snapshot),
    );
    for (;;) {
      const wanted = this.economy.wants(snapshot, economy, population, this.profile, this.droppedKinds);
      if (wanted === null) return out;
      if (this.possible(world, wanted, snapshot)) return [...out, { kind: wanted, reason: 'economy' }];
    }
  }

  /** Sets aside what the builder gave up this think (`step`: this think's opening step), to retry from `tick` on. */
  private noteDrops(step: OpeningStep | null, tick: number): void {
    for (const request of this.builder.takeDropped()) {
      if (request.reason === 'opening' && step !== null) {
        this.droppedSteps.add(step.step);
        this.drops.push({ request, step: step.step, tick });
      } else if (request.reason !== 'opening') {
        this.droppedKinds.add(request.kind);
        this.drops.push({ request, step: null, tick });
      }
    }
  }

  /** The army's `trainUnit` commands (none when `placed`) and its `orderAttack` commands defending the home area. */
  private armyCommands(world: World, snapshot: RealmSnapshot, economy: EconomyView, placed: boolean): WorldCommand[] {
    const out: WorldCommand[] = placed ? [] : [...this.army.train(world, snapshot, economy, this.profile)];
    const area = world.homeAreas.find((home) => home.slot === this.slot);
    if (area !== undefined) out.push(...this.army.defend(snapshot, area, this.war.group));
    return out;
  }

  /**
   * False, and `kind` given up for good, when the finder says no site for it can ever exist: then it is dropped as an
   * economy or army kind and as every opening step asking for it, and never retried.
   */
  private possible(world: World, kind: ObjectKind, snapshot: RealmSnapshot): boolean {
    if (!this.finder.impossible(world, kind, snapshot)) return true;
    this.impossible.add(kind);
    this.droppedKinds.add(kind);
    this.profile.opening.forEach((stepKind, index) => {
      if (stepKind === kind) this.droppedSteps.add(index);
    });
    return false;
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
      if (this.impossible.has(drop.request.kind)) continue;
      if (drop.step !== null) this.droppedSteps.delete(drop.step);
      else this.droppedKinds.delete(drop.request.kind);
      this.builder.forget(drop.request);
      this.finder.reset(drop.request.kind);
    }
  }
}
