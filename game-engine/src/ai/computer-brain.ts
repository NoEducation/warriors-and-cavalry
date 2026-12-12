// The computer player's mind: one think reads the realm, gathers the advisors' wishes and turns them into commands.
import type { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import type { LevelProfile } from './ai-config';
import { type BuildRequest, Builder } from './builder';
import { EconomyAdvisor } from './economy-advisor';
import { OpeningAdvisor } from './opening-advisor';
import { readRealm } from './realm-snapshot';
import { SiteFinder } from './site-finder';

export class ComputerBrain {
  private readonly finder: SiteFinder;
  private readonly builder: Builder;
  private readonly opening: OpeningAdvisor;
  private readonly economy = new EconomyAdvisor();
  /** Opening steps given up (no site anywhere). */
  private readonly droppedSteps = new Set<number>();
  /** Economy kinds given up (no site anywhere); the economy advisor passes over them. */
  private readonly droppedKinds = new Set<ObjectKind>();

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
   * for, and forgets steps and kinds the builder gave up on.
   */
  public think(world: World): readonly WorldCommand[] {
    const economy = world.economyOf(this.slot);
    const population = world.populationOf(this.slot);
    if (economy === null || population === null) return [];
    this.finder.newThink();
    const snapshot = readRealm(world, this.slot);
    const requests: BuildRequest[] = [];
    const step = this.opening.next(snapshot, this.droppedSteps);
    if (step !== null) requests.push({ kind: step.kind, reason: 'opening' });
    if (world.openingOf(this.slot)?.phase !== 'opening') {
      const wanted = this.economy.wants(snapshot, economy, population, this.profile, this.droppedKinds);
      if (wanted !== null) requests.push({ kind: wanted, reason: 'economy' });
    }
    const commands = this.builder.place(world, snapshot, requests, economy, this.profile);
    for (const dropped of this.builder.takeDropped()) {
      if (dropped.reason === 'opening' && step !== null) this.droppedSteps.add(step.step);
      else if (dropped.reason === 'economy') this.droppedKinds.add(dropped.kind);
    }
    return commands;
  }
}
