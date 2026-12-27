// Per-frame refresh of the status widgets: the HUD clock, the resource and population bar and build bar affordability.
import { gameTimeAt } from '../sim/game-time';
import type { World } from '../sim/world';
import type { Hud } from '../ui/hud';
import type { TextPick } from '../i18n/messages';
import { type RaidLine, raidLineText } from '../ui/raid-text';
import type { OpeningPanel } from '../ui/opening-panel';
import { outcomeBanner } from '../ui/outcome-text';
import type { ResourceBar } from '../ui/resource-bar';
import type { BuildInput } from './build-input';
import type { SimulationRunner } from './simulation-runner';

export class StatusDisplay {
  /** What the clock last showed; the clock is rebuilt only when one of these changes. */
  private shownTicks = -1;
  private shownPaused = false;
  private shownSpeed = 0;

  /** Uses the given widgets and runner; owns none of them. */
  public constructor(
    private readonly hud: Hud,
    private readonly resourceBar: ResourceBar,
    private readonly buildInput: BuildInput,
    private readonly runner: SimulationRunner,
    private readonly openingPanel: OpeningPanel,
  ) {}

  /**
   * Shows the clock, resources, population, soldiers, affordable buildings, the opening and the raids of `world` (in a
   * war match, its victory, defeat or draw banner instead of the raids' defeat). Call once per frame, after ticking.
   */
  public update(world: World): void {
    this.updateClock(world.tickCount);
    // Not skipped with the clock: placing or demolishing changes the economy and housing without a tick, even paused.
    this.resourceBar.update(world.economy, world.population, world.soldiers);
    this.resourceBar.showHappiness(world.happiness);
    this.buildInput.showAffordable(world);
    this.buildInput.showFacing();
    const { raids, opening } = world;
    this.openingPanel.update(opening, world.isWar);
    this.buildInput.showOpening(opening, world.researchOf(world.homeSlot));
    if (world.isWar) {
      const outcome = outcomeBanner(world.outcome, world.homeSlot);
      const fallen = world.outcome.out.includes(world.homeSlot);
      const objective: RaidLine | null = outcome || opening?.phase === 'opening' ? null : { text: fallen ? (m) => m.hud.spectating : (m) => m.hud.objective, active: false };
      return this.hud.setRaid(objective, outcome?.text ?? null, outcome?.kind);
    }
    const banner: TextPick | null =
      opening?.phase === 'lost' ? (m) => m.hud.opening.lost : raids.keepFallen ? (m) => m.hud.keepFallen : null;
    this.hud.setRaid(raidLineText(raids), banner);
  }

  /** Returns early when the tick count, pause and speed are what the clock already shows. */
  private updateClock(ticks: number): void {
    const { paused, speed } = this.runner;
    if (ticks === this.shownTicks && paused === this.shownPaused && speed === this.shownSpeed) return;
    this.hud.setClock(gameTimeAt(ticks), paused, speed);
    this.shownTicks = ticks;
    this.shownPaused = paused;
    this.shownSpeed = speed;
  }
}
