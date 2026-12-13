// The computer player's mind: one think reads the realm, gathers the advisors' wishes and turns them into commands.
import type { EconomyView } from '../sim/economy';
import type { ObjectKind } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import type { LevelProfile } from './ai-config';
import { ArmyAdvisor } from './army-advisor';
import { type BuildRequest, Builder } from './builder';
import { CastleAdvisor } from './castle-advisor';
import { DropBook } from './drop-book';
import { EconomyAdvisor } from './economy-advisor';
import { LossMemory } from './loss-memory';
import { OpeningAdvisor, type OpeningStep } from './opening-advisor';
import { type RealmSnapshot, readRealm } from './realm-snapshot';
import { SiteFinder } from './site-finder';
import { TowerWatch } from './tower-watch';
import { WarPlanner } from './war-planner';

/** Thinks for one slot: asks the advisors, places through the builder, and retries what it gave up after a while. */
export class ComputerBrain {
  private readonly finder: SiteFinder;
  private readonly builder: Builder;
  private readonly opening: OpeningAdvisor;
  private readonly economy = new EconomyAdvisor();
  private readonly army = new ArmyAdvisor();
  private readonly towers = new TowerWatch();
  private readonly war = new WarPlanner(this.towers.posted);
  private readonly drops: DropBook;
  private readonly losses = new LossMemory();
  private readonly castle = new CastleAdvisor();

  /** The mind of slot `slot` playing `profile`; `seed` (the map seed) varies where it searches for sites. */
  public constructor(
    private readonly slot: number,
    private readonly profile: LevelProfile,
    seed: number,
  ) {
    this.finder = new SiteFinder(slot, seed);
    this.builder = new Builder(this.finder);
    this.opening = new OpeningAdvisor(profile.opening);
    this.drops = new DropBook(profile.opening, this.builder, this.finder);
  }

  /**
   * One think: the commands to submit now, in order. Asks for the opening's next step (while the list has steps
   * left), then, once the opening phase is over, the army advisor's Barracks and the economy advisor's building;
   * places what the builder can pay for, and sets aside steps and kinds the builder gave up on until
   * `AI_CONFIG.dropRetryTicks` have passed; kinds whose ground lies nowhere in reach are given up for good. A kind
   * whose count fell below the most it had is not asked for until `profile.rebuildDelayTicks` passed. The castle
   * advisor plans its wall ring first (the finder keeps sites off it), asks for a Woodcutter hut to clear trees off it
   * when none can, and names its next piece after the placements.
   * Then come the army's `trainUnit` commands (only on a think that placed no building or castle piece, so training
   * never spends what a building was paid with), the tower watch's posting of Archers on own Towers, the home defence
   * (sparing the attack group and the posted Archers) and, last, the war planner's commands. Woodcutter huts with no
   * tree left in reach are demolished first.
   */
  public think(world: World): readonly WorldCommand[] {
    const economy = world.economyOf(this.slot);
    const population = world.populationOf(this.slot);
    if (economy === null || population === null) return [];
    const snapshot = readRealm(world, this.slot);
    this.castle.plan(world, snapshot, this.profile);
    this.finder.newThink(this.castle.reserved());
    this.drops.retryDue(world.tickCount);
    this.losses.look(snapshot);
    const step = this.openingStep(world, snapshot);
    const requests: BuildRequest[] = step === null ? [] : [{ kind: step.kind, reason: 'opening' }];
    if (world.openingOf(this.slot)?.phase !== 'opening') {
      requests.push(...this.laterRequests(world, snapshot, economy, population));
    }
    // Last, so an unaffordable clearing hut never holds back the economy's and army's requests.
    const clearing = this.castle.clearingRequest(world, snapshot);
    if (clearing !== null) requests.push(clearing);
    const commands = this.builder.place(world, snapshot, requests, economy, this.profile);
    this.drops.noteDrops(step, world.tickCount);
    // Finish the economic opening before sending workers on longer trips through a single gate.
    const castle = step !== null ? [] : this.castle.commands(world, snapshot, economy, this.profile, world.tickCount);
    const army = this.armyCommands(world, snapshot, economy, commands.length + castle.length > 0);
    const dry = this.economy.dryHuts(world, snapshot);
    return [...dry, ...commands, ...castle, ...army, ...this.war.plan(world, snapshot, this.profile)];
  }

  /**
   * The opening's next step whose kind can stand somewhere (kinds that cannot are given up) and is not held after a
   * loss (every step of a held kind is passed over this think, so the other steps go on), or null.
   */
  private openingStep(world: World, snapshot: RealmSnapshot): OpeningStep | null {
    const skipped = new Set(this.drops.droppedSteps);
    for (;;) {
      const step = this.opening.next(snapshot, skipped);
      if (step === null) return null;
      if (!this.drops.possible(world, step.kind, snapshot)) {
        for (const index of this.drops.droppedSteps) skipped.add(index);
      } else if (this.held(step.kind, snapshot)) {
        this.profile.opening.forEach((kind, index) => {
          if (kind === step.kind) skipped.add(index);
        });
      } else {
        return step;
      }
    }
  }

  /** After the opening: the army's Barracks and the economy's building, minus dropped, impossible and held kinds. */
  private laterRequests(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    population: PopulationSummary,
  ): BuildRequest[] {
    const out = this.army.buildRequests(snapshot, this.profile).filter(
      (request) =>
        !this.drops.droppedKinds.has(request.kind) &&
        !this.held(request.kind, snapshot) &&
        this.drops.possible(world, request.kind, snapshot),
    );
    const skipped = new Set(this.drops.droppedKinds);
    for (;;) {
      const wanted = this.economy.wants(snapshot, economy, population, this.profile, skipped);
      if (wanted === null) return out;
      if (this.held(wanted, snapshot)) skipped.add(wanted);
      else if (this.drops.possible(world, wanted, snapshot)) return [...out, { kind: wanted, reason: 'economy' }];
      else skipped.add(wanted);
    }
  }

  /** True while `kind` is held after a loss (`profile.rebuildDelayTicks` not yet passed since its count fell). */
  private held(kind: ObjectKind, snapshot: RealmSnapshot): boolean {
    return this.losses.held(kind, snapshot.tick, this.profile.rebuildDelayTicks);
  }

  /** The army's `trainUnit` commands (none when `placed`), the tower watch's posts and the home area's defence. */
  private armyCommands(world: World, snapshot: RealmSnapshot, economy: EconomyView, placed: boolean): WorldCommand[] {
    const out: WorldCommand[] = placed ? [] : [...this.army.train(world, snapshot, economy, this.profile)];
    const area = world.homeAreas.find((home) => home.slot === this.slot);
    out.push(...this.towers.commands(snapshot, this.profile, this.war.group));
    const posted = this.towers.posted;
    const busy = posted.size === 0 ? this.war.group : new Set([...this.war.group, ...posted]);
    if (area !== undefined) out.push(...this.army.defend(snapshot, area, busy));
    return out;
  }
}
