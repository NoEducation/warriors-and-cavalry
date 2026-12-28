// Player input for building: tool keys, Escape, the build bar, and clicks and wall drags on the map drive a
// BuildController.
import type { Pointer } from '../input/pointer';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { ActionMenu } from '../ui/action-menu';
import { BuildBar } from '../ui/build-bar';
import { FacingPanel } from '../ui/facing-panel';
import { BUILD_TOOLS, DEMOLISH_TOOL, type BuildTool } from '../ui/build-tool';
import type { OpeningView } from '../sim/opening';
import type { ResearchView } from '../sim/research';
import { toolAllowed } from '../ui/tool-allowed';
import type { BuildController } from './build-controller';
import type { TextScope } from '../i18n/text-scope';

const LEFT_BUTTON = 0;
const RIGHT_BUTTON = 2;

/** What a left press, release or click on the map acts on: the current world and the tile under the cursor in it. */
export interface MapClickTarget {
  readonly world: World;
  readonly tile: TileCoord | null;
}

export class BuildInput {
  private readonly bar: BuildBar;
  private readonly facingPanel: FacingPanel;

  /**
   * Builds the bar in `barRoot` and listens for keys on `keyTarget` (usually `window`) and presses, releases, clicks
   * and cancels on `pointer`; `clickTarget` returns the world and tile under the cursor; words are bound in `texts`.
   * `actions` shows Demolish and research beside the bar. Create once at setup.
   */
  public constructor(
    private readonly builder: BuildController,
    barRoot: HTMLElement,
    keyTarget: EventTarget,
    pointer: Pointer,
    private readonly clickTarget: () => MapClickTarget,
    texts: TextScope,
    private readonly actions: ActionMenu,
  ) {
    this.bar = new BuildBar(barRoot, texts, (tool) => this.select(tool));
    this.facingPanel = new FacingPanel(
      barRoot.parentElement ?? barRoot,
      texts,
      (steps) => this.turn(steps),
      () => this.builder.useAutoFacing(),
    );
    keyTarget.addEventListener('keydown', this.onKeyDown);
    keyTarget.addEventListener('pointerdown', (e) => this.bar.pressed(e.target));
    pointer.onPress(this.onPress);
    pointer.onRelease(this.onRelease);
    pointer.onClick(this.onClick);
    pointer.onCancel(() => this.builder.cancelWallDrag());
  }

  /** Chooses Demolish, or drops it when it is chosen. Call for the action menu's button. */
  public toggleDemolish(): void {
    this.select(this.builder.tool?.type === 'demolish' ? null : DEMOLISH_TOOL.tool);
  }

  /** Drops the chosen tool. Call when something else takes the clicks on the map over. */
  public dropTool(): void {
    this.select(null);
  }

  /** Drops demolition and any wall drag on a new map. Ordinary building tools stay selected. */
  public resetForNewMap(): void {
    if (this.builder.tool?.type === 'demolish') this.select(null);
    this.builder.cancelWallDrag();
  }

  /** Refreshes costs and how many more may be built, and drops a tool with nothing left to build (the Keep once it stands). Call every frame. */
  public showAffordable(world: World): void {
    this.bar.setAffordable(world.economy);
    this.bar.setRoom(world);
    if (this.bar.isFinished(this.builder.tool)) this.select(null);
  }

  /**
   * Locks the tools the opening's phase does not allow or `research` has not unlocked and drops a selected tool that became locked
   * (null: no match, nothing locked). Cheap; call every frame.
   */
  public showOpening(opening: OpeningView | null, research: ResearchView | null = null): void {
    this.bar.setAllowed(opening, research);
    this.actions.update(opening, research);
    const { tool } = this.builder;
    if (tool && !toolAllowed(tool, opening, research)) this.select(null);
  }

  /**
   * Shows which way the chosen Gate, Stairs or Tower will face on the tile under the cursor; hides the facing panel for
   * other tools. Cheap; call every frame.
   */
  public showFacing(): void {
    if (!this.builder.canTurn) {
      this.facingPanel.update(null);
      return;
    }
    const { world, tile } = this.clickTarget();
    const chosen = this.builder.facing;
    const facing = chosen ?? (tile ? this.builder.preview(world, tile)?.facing : undefined) ?? 'south';
    this.facingPanel.update({ facing, auto: chosen === null });
  }

  /** Turns the facing of the chosen tool `steps` quarters clockwise. */
  private turn(steps: number): void {
    const { world, tile } = this.clickTarget();
    this.builder.turn(steps, world, tile);
  }

  /** Selects `tool` (null deselects) in the controller and shows it as active on the bar or in the action menu. */
  private select(tool: BuildTool): void {
    this.builder.selectTool(tool);
    this.bar.setActive(tool);
    this.actions.setDemolishing(tool?.type === 'demolish');
  }

  /**
   * Tool keys, Escape and R (Shift+R) to turn, without key repeats or Ctrl, Meta or Alt. Escape closes an open popup
   * first, and during a wall drag only cancels the drag.
   */
  private readonly onKeyDown = (e: Event): void => {
    const { code, repeat, ctrlKey, metaKey, altKey, shiftKey } = e as KeyboardEvent;
    if (repeat || ctrlKey || metaKey || altKey) return;
    if (code === 'KeyR') this.turn(shiftKey ? -1 : 1);
    if (code === 'Escape' && this.bar.closePopup()) {
      e.preventDefault();
    } else if (code === 'Escape' && this.builder.tool !== null) {
      e.preventDefault();
      if (!this.builder.cancelWallDrag()) this.select(null);
    }
    const entry = BUILD_TOOLS.find((t) => t.key === code);
    if (entry && !this.bar.isFinished(entry.tool)) this.select(entry.tool);
  };

  /** A left press starts a wall drag with the Wall tool; a right press cancels one, or else deselects the tool. */
  private readonly onPress = (button: number): void => {
    if (button === RIGHT_BUTTON) {
      if (!this.builder.cancelWallDrag()) this.select(null);
    } else if (button === LEFT_BUTTON) {
      this.builder.startWallDrag(this.clickTarget().tile);
    }
  };

  /** A left release builds the wall drag in progress, if any, up to the tile under the cursor or the last one seen. */
  private readonly onRelease = (button: number): void => {
    if (button !== LEFT_BUTTON) return;
    const { world, tile } = this.clickTarget();
    this.builder.finishWallDrag(world, tile);
  };

  /** A left click applies the tool to the tile under the cursor. */
  private readonly onClick = (button: number): void => {
    if (button !== LEFT_BUTTON) return;
    const { world, tile } = this.clickTarget();
    this.builder.click(world, tile);
  };
}
