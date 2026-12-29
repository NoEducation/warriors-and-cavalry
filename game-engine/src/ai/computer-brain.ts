// The computer player's mind: one think reads the realm, gathers the advisors' wishes and turns them into commands.
import type { EconomyView } from '../sim/economy';
import { tileInArea } from '../sim/home-area';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import { NO_RESOURCES, ResourceKind } from '../sim/resource-kind';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import { AnswerAdvisor, type AnswerPlan } from './answer-advisor';
import { ArmyAdvisor } from './army-advisor';
import { type BuildRequest, Builder } from './builder';
import { CastleAdvisor } from './castle-advisor';
import { DropBook } from './drop-book';
import { EconomyAdvisor } from './economy-advisor';
import { LossMemory } from './loss-memory';
import { OpeningAdvisor, type OpeningStep } from './opening-advisor';
import { OutpostWatch } from './outpost-watch';
import { clearPlots } from './plot-clearing';
import { type RealmSnapshot, readRealm } from './realm-snapshot';
import { SiteFinder } from './site-finder';
import { TowerWatch } from './tower-watch';
import { WarPlanner } from './war-planner';

/** What the economy still gets while the computer saves up for its answer to the enemy: homes, and its fewest huts. */
const NEEDED: readonly ObjectKind[] = [ObjectKind.Hovel, ObjectKind.WoodcutterHut];

/** Thinks for one slot: asks the advisors, places through the builder, and retries what it gave up after a while. */
export class ComputerBrain {
  private readonly finder: SiteFinder;
  private readonly builder: Builder;
  private readonly opening: OpeningAdvisor;
  private readonly economy = new EconomyAdvisor();
  private readonly army = new ArmyAdvisor();
  private readonly answers = new AnswerAdvisor();
  private readonly towers = new TowerWatch();
  private readonly outposts = new OutpostWatch();
  private readonly war = new WarPlanner(this.towers.posted, this.outposts);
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
   * `AI_CONFIG.dropRetryTicks` have passed; kinds whose ground lies nowhere on the island are given up for good. A kind
   * whose count fell below the most it had is not asked for until `profile.rebuildDelayTicks` passed. The castle
   * advisor plans its castle first (the finder keeps sites off it), asks for a Woodcutter hut to clear trees off it
   * when none can, and names its next piece after the placements.
   * The answer advisor's step (`AnswerAdvisor`) goes first among the later buildings; while it saves up, the castle
   * waits when it needs stone, and training leaves its savings.
   * Then come the army's `trainUnit` commands (only on a think that paid for nothing else, so training
   * never spends what a building was paid with), the tower watch's posting of Archers on own Towers, the outpost watch's guards at the mines, the home defence
   * (sparing the attack group and the posted Archers) and, last, the war planner's commands.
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
    const plan = this.answerPlan(world, snapshot, economy, population);
    if (world.openingOf(this.slot)?.phase !== 'opening') {
      requests.push(...this.laterRequests(world, snapshot, economy, population, plan));
      if (step === null && plan === null) requests.push(...this.townRequests(world, snapshot, economy));
    }
    const mine = step !== null && OBJECT_KINDS[step.kind].ground !== null;
    // A mine costs almost as much wood as a Barracks: without soldiers first, it would stand there undefended.
    if (mine && !snapshot.counts.has(ObjectKind.Barracks)) {
      requests.sort((a, b) => Number(b.kind === ObjectKind.Barracks) - Number(a.kind === ObjectKind.Barracks));
    }
    // Last, so an unaffordable clearing hut never holds back the economy's and army's requests.
    const clearing = this.castle.clearingRequest(world, snapshot);
    if (clearing !== null) requests.push(clearing);
    const commands = this.builder.place(world, snapshot, requests, economy, this.profile);
    this.drops.noteDrops(step, world.tickCount);
    // Finish the economic opening before sending workers on longer trips through a single gate.
    const castle = step !== null || (plan !== null && plan.savings[ResourceKind.Stone] > 0) ? [] : this.castle.commands(world, snapshot, economy, this.profile, world.tickCount);
    const study = commands.length === 0 && castle.length === 0 && plan?.command ? [plan.command] : [];
    const placed = commands.length + castle.length + study.length > 0;
    const army = this.armyCommands(world, snapshot, economy, placed, plan, mine ? OBJECT_KINDS[step.kind].cost[ResourceKind.Wood] : 0);
    return [...commands, ...castle, ...study, ...army, ...this.war.plan(world, snapshot, this.profile, this.castle.reserved())];
  }

  /** The next step toward soldiers that answer the enemy's army; null without one, or when its ground lies nowhere. */
  private answerPlan(world: World, snapshot: RealmSnapshot, economy: EconomyView, population: PopulationSummary): AnswerPlan | null {
    const research = world.researchOf(this.slot);
    if (research === null) return null;
    const plan = this.answers.plan(snapshot, research, economy, this.profile, this.drops.droppedKinds, this.economy.needsHousing(snapshot, population));
    return plan?.build && !this.drops.possible(world, plan.build) ? null : plan;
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
      if (!this.drops.possible(world, step.kind)) {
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

  /**
   * After the opening: the building of `plan`, then the army's Barracks and the economy's building, minus dropped,
   * impossible and held kinds. While `plan` saves up, only its building and what the economy cannot do without.
   */
  private laterRequests(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    population: PopulationSummary,
    plan: AnswerPlan | null,
  ): BuildRequest[] {
    if (plan?.command) return []; // it is paid this think
    const saving = plan !== null && plan.savings !== NO_RESOURCES;
    const out: BuildRequest[] = plan?.build ? [{ kind: plan.build, reason: 'answer' }] : [];
    const barracks = this.army.buildRequests(snapshot, this.war.armyProfile(this.profile, snapshot.keep?.upgraded)).filter(
      (request) =>
        !this.drops.droppedKinds.has(request.kind) &&
        !this.held(request.kind, snapshot) &&
        this.drops.possible(world, request.kind),
    );
    if (!saving) out.push(...barracks);
    const skipped = new Set(this.drops.droppedKinds);
    for (;;) {
      const wanted = this.economy.wants(snapshot, economy, population, this.profile, skipped);
      if (wanted === null) return out;
      if (this.held(wanted, snapshot) || wanted === plan?.build || (saving && !NEEDED.includes(wanted))) skipped.add(wanted);
      else if (this.drops.possible(world, wanted)) return [...out, { kind: wanted, reason: 'economy' }];
      else skipped.add(wanted);
    }
  }

  /** With wood to spare, the farm or home of the castle's town that is still missing, the nearest to the Keep first. */
  private townRequests(world: World, snapshot: RealmSnapshot, economy: EconomyView): BuildRequest[] {
    const wood = ResourceKind.Wood;
    if (economy.amount(wood) * 10 < economy.capacity(wood) * AI_CONFIG.townFillTenths) return [];
    const kinds = [ObjectKind.WheatFarm, ObjectKind.Hovel].filter((kind) => !this.held(kind, snapshot));
    const plot = this.castle.reserved()?.town.next(world, kinds);
    return plot ? [{ kind: plot.kind, reason: 'castle', inTown: true }] : [];
  }

  /** True while `kind` is held after a loss (`profile.rebuildDelayTicks` not yet passed since its count fell). */
  private held(kind: ObjectKind, snapshot: RealmSnapshot): boolean {
    return this.losses.held(kind, snapshot.tick, this.profile.rebuildDelayTicks);
  }

  /** The army's `trainUnit` commands (none when `placed`, sparing `mineWood`), the tower watch's posts, the outposts' guards and the home area's defence. */
  private armyCommands(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    placed: boolean,
    plan: AnswerPlan | null,
    mineWood: number,
  ): WorldCommand[] {
    const profile = this.war.armyProfile(this.profile, snapshot.keep?.upgraded);
    const out: WorldCommand[] = placed ? [] : [...this.army.train(world, snapshot, economy, profile, plan, mineWood)];
    const area = world.homeAreas.find((home) => home.slot === this.slot);
    const castle = this.castle.reserved();
    out.push(...this.towers.commands(snapshot, this.profile, new Set([...this.war.group, ...this.outposts.guards]), this.castle.watchTowers()));
    const posted = this.towers.posted;
    const busy = posted.size === 0 ? this.war.group : new Set([...this.war.group, ...posted]);
    if (castle !== null) out.push(...clearPlots(snapshot, castle, this.finder.offeredPlots, busy));
    const intruded = area !== undefined && snapshot.enemyUnits.some(({ tx, ty }) => tileInArea(area, tx, ty));
    out.push(...this.outposts.commands(world, snapshot, this.profile, castle, this.war.group, posted, intruded));
    if (area !== undefined) out.push(...this.army.defend(snapshot, area, busy));
    return out;
  }
}
