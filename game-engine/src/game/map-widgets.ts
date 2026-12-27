// The widgets that show the map round the player: the minimap, the list of players and the raid warning. Refreshed every frame.
import type { TextScope } from '../i18n/text-scope';
import type { CameraRig } from '../render/camera-rig';
import type { PlayerSight } from '../sim/player-sight';
import type { World } from '../sim/world';
import { Minimap } from '../ui/minimap';
import { MatchRoster } from '../ui/match-roster';
import { RaidWarning } from '../ui/raid-warning';
import { GAME_CONFIG } from './game-config';
import { RaidAlert } from './raid-alert';
import type { LoadedWorld } from './world-assembler';

/** How many tiles across the view is, per world unit of camera distance; sizes the minimap's view frame. */
const VIEW_SPAN_PER_DISTANCE = 1.4;

export class MapWidgets {
  private readonly minimap: Minimap;
  private readonly roster: MatchRoster;
  private readonly raidAlert: RaidAlert;
  /** The `performance.now()` time of the last minimap redraw; -Infinity forces one. */
  private lastDraw = -Infinity;

  /**
   * Builds the minimap and the raid warning inside `parent`, its words bound in `texts`; a click on the minimap moves
   * `rig` there. Create once.
   */
  public constructor(
    parent: HTMLElement,
    private readonly rig: CameraRig,
    texts: TextScope,
  ) {
    this.minimap = new Minimap(parent, texts, (x, z) => {
      rig.focusOn(x, z);
      this.lastDraw = -Infinity;
    });
    this.roster = new MatchRoster(parent, texts);
    this.raidAlert = new RaidAlert(new RaidWarning(parent, texts), GAME_CONFIG.raidWarningSeconds);
  }

  /** Shows the new map of `loaded`, whose computers and people have their names in the list: repaints the minimap's ground, lists the players and forgets the old raids. Call when a world is shown. */
  public showWorld({ world, computers, names }: LoadedWorld): void {
    this.minimap.showWorld(world);
    this.roster.showWorld(world, (slot) => {
      const level = computers.find((seat) => seat.slot === slot)?.level;
      return level ? (m) => m.hud.computerAt(m.menu.setup.levels[level]) : (m) => names?.get(slot) ?? m.lobby.defaultPlayer;
    });
    this.raidAlert.reset();
    this.lastDraw = -Infinity;
  }

  /** Updates the raid warning and, a few times a second, the minimap as `sight` has it; `now` is a `performance.now()` reading. */
  public update(world: World, sight: PlayerSight, now: number): void {
    const { rig } = this;
    this.raidAlert.update(world, rig.heading, now);
    if (now - this.lastDraw < GAME_CONFIG.minimapRefreshMs) return;
    this.lastDraw = now;
    this.roster.update(world);
    const { x, z } = rig.focusPoint;
    this.minimap.draw(world, sight, { x, z, heading: rig.heading, span: rig.viewDistance * VIEW_SPAN_PER_DISTANCE });
  }
}
