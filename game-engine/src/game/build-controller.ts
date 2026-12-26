// Turns the selected build tool and clicked tile into World commands. No DOM, no three.js.
import { autoFacing, type Facing, isTurnable, turnFacing } from '../sim/facing';
import { Footprint } from '../sim/footprint';
import { OBJECT_KINDS, type ObjectKind } from '../sim/object-kind';
import type { PlacementPreview } from '../sim/placement-preview';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import type { WallLinePreview } from '../sim/wall-builder';
import { isWall, type WallKind } from '../sim/wall-kind';
import type { World } from '../sim/world';
import type { SubmitResult } from '../multiplayer/command-inbox';
import type { CommandSender } from './command-sender';
import type { TextPick } from '../i18n/messages';
import { buildFailureText, cannotBuild, cannotDemolish, demolishFailureText } from './failure-text';
import type { BuildTool } from '../ui/build-tool';
import { WallDrag } from './wall-drag';

export class BuildController {
  private currentTool: BuildTool = null;
  /** The wall drag in progress, or null when none is. */
  private wallDrag: WallDrag | null = null;
  /** The facing the player chose for the selected turnable tool; null: the automatic facing of each tile. */
  private chosenFacing: Facing | null = null;

  /**
   * Holds no world: `preview` and `click` get the world to act on with every call.
   * `onMessage` receives a player-facing text for every rejected click; `send` carries the commands to the world.
   * Nothing is built on ground the current `sight` has not explored.
   */
  public constructor(
    private readonly onMessage: (text: TextPick) => void,
    private readonly send: CommandSender,
    private readonly sight: () => Sight = () => ALL_SEEN,
  ) {}

  /** The selected tool, or null when none is selected. */
  public get tool(): BuildTool {
    return this.currentTool;
  }

  /** True while a wall drag is in progress. */
  public get isWallDragging(): boolean {
    return this.wallDrag !== null;
  }

  /**
   * Selects `tool`; null deselects. Cancels a wall drag and goes back to the automatic facing. Call from the build bar,
   * tool keys, Escape or right-click.
   */
  public selectTool(tool: BuildTool): void {
    this.currentTool = tool;
    this.chosenFacing = null;
    this.cancelWallDrag();
  }

  /** True when the selected tool builds a kind that turns (Gate, Stairs, Tower). */
  public get canTurn(): boolean {
    return this.currentTool?.type === 'build' && isTurnable(this.currentTool.kind);
  }

  /** The facing the player chose, or null while each tile gets its automatic facing. */
  public get facing(): Facing | null {
    return this.chosenFacing;
  }

  /**
   * Turns the facing a quarter `steps` times clockwise (negative: anticlockwise), starting from the automatic facing
   * on `tile` of `world` (or south off the map) while none is chosen. Does nothing unless `canTurn`. Call on R or a
   * turn button.
   */
  public turn(steps: number, world: World, tile: TileCoord | null): void {
    const tool = this.currentTool;
    if (!this.canTurn || tool?.type !== 'build') return;
    const start = this.chosenFacing ?? (tile ? this.autoFacingAt(world, tool.kind, tile) : 'south');
    this.chosenFacing = turnFacing(start, steps);
  }

  /** Goes back to the automatic facing of each tile. Call from the facing panel's Auto button. */
  public useAutoFacing(): void {
    this.chosenFacing = null;
  }

  /** Starts a wall drag at `tile` when a wall tool is selected and `tile` is not null. Call on a left press. */
  public startWallDrag(tile: TileCoord | null): void {
    const kind = this.wallTool();
    if (tile && kind !== null) this.wallDrag = new WallDrag(kind, { tx: tile.tx, ty: tile.ty });
  }

  /**
   * What the wall drag would build if released over `tile`; with `tile` null (cursor off the map), the line to the
   * last tile seen, else just the start piece. Null without a drag. The same object as the previous call while the
   * end tile, the world's objects, stone and tick are unchanged. Call per frame.
   */
  public wallDragPreview(world: World, tile: TileCoord | null): WallLinePreview | null {
    return this.wallDrag?.previewTo(world, tile) ?? null;
  }

  /**
   * Ends the wall drag by building the line from its start to `tile`; with `tile` null, to the last tile
   * `wallDragPreview` saw, else just the start piece. Null when no drag was in progress. Reports failures and a line
   * the stone did not cover through `onMessage`. Call on a left release.
   */
  public finishWallDrag(world: World, tile: TileCoord | null): SubmitResult | null {
    const drag = this.wallDrag;
    if (!drag) return null;
    const { kind, start } = drag;
    const end = tile ?? drag.end;
    this.cancelWallDrag();
    if (!this.sight().explored(end.tx, end.ty) || !this.sight().explored(start.tx, start.ty)) return this.refuseUnexplored();
    const result = this.send(world, { type: 'placeWallLine', kind, fromTx: start.tx, fromTy: start.ty, toTx: end.tx, toTy: end.ty });
    this.reportWallLine(world, kind, result);
    return result;
  }

  /**
   * Drops the wall drag in progress without building; returns whether there was one. Call on Escape, a right press or
   * a lost press; Escape and a right press deselect the tool instead when it returns false.
   */
  public cancelWallDrag(): boolean {
    const cancelled = this.wallDrag !== null;
    this.wallDrag = null;
    return cancelled;
  }

  /**
   * Where the selected building would go on `tile` of `world`; `ok` only when it fits there (a wall tool: or raises or repairs the wall there) and its cost can be paid.
   * Null without a build tool or tile. Call per frame.
   */
  public preview(world: World, tile: TileCoord | null): PlacementPreview | null {
    const tool = this.currentTool;
    if (!tile || tool?.type !== 'build') return null;
    const ok = this.isExplored(tool.kind, tile) && this.fits(world, tool.kind, tile);
    if (!isTurnable(tool.kind)) return { kind: tool.kind, tx: tile.tx, ty: tile.ty, ok };
    const facing = this.chosenFacing ?? this.autoFacingAt(world, tool.kind, tile);
    return { kind: tool.kind, tx: tile.tx, ty: tile.ty, ok, facing };
  }

  /**
   * Applies the selected tool to `tile` of `world`; null when there is no tool or tile, and with a wall tool (its
   * release builds instead). Reports failures through `onMessage`. Call on a left click on the map.
   */
  public click(world: World, tile: TileCoord | null): SubmitResult | null {
    const tool = this.currentTool;
    if (!tile || !tool || this.wallTool() !== null) return null;
    if (tool.type === 'build') {
      if (!this.isExplored(tool.kind, tile)) return this.refuseUnexplored();
      const facing = isTurnable(tool.kind) ? (this.chosenFacing ?? undefined) : undefined;
      const result = this.send(world, { type: 'placeBuilding', kind: tool.kind, tx: tile.tx, ty: tile.ty, facing });
      if (!result.ok) this.onMessage(cannotBuild(buildFailureText(world, tool.kind, result.reason)));
      return result;
    }
    const target = world.objectAt(tile.tx, tile.ty);
    const result: SubmitResult = target
      ? this.send(world, { type: 'demolish', objectId: target.id })
      : { ok: false, reason: 'UnknownObject' };
    if (!result.ok) this.onMessage(cannotDemolish(demolishFailureText(result.reason)));
    return result;
  }

  /** Whether a click would build `kind` on `tile`, or with a wall tool raise or repair the wall there, and can be paid. */
  private fits(world: World, kind: ObjectKind, tile: TileCoord): boolean {
    if (isWall(kind)) return world.previewWallLine(kind, tile, tile).placeable[0] === true;
    return world.canPlace(kind, tile.tx, tile.ty).ok && world.economy.canAfford(OBJECT_KINDS[kind].cost);
  }

  private isExplored(kind: ObjectKind, tile: TileCoord): boolean {
    for (const { tx, ty } of Footprint.of(kind, tile.tx, tile.ty).tiles()) if (!this.sight().explored(tx, ty)) return false;
    return true;
  }

  /** Tells the player that nobody has seen the ground there; nothing is sent. */
  private refuseUnexplored(): null {
    this.onMessage(cannotBuild((m) => m.failures.unexplored));
    return null;
  }

  /** Tells the player why a wall line failed, or how much of it the stone covered when it was not all built. */
  private reportWallLine(world: World, kind: WallKind, result: SubmitResult): void {
    if (!result.ok) {
      this.onMessage(cannotBuild(buildFailureText(world, kind, result.reason)));
    } else if ('unpaid' in result && result.unpaid > 0) {
      const shortfall = buildFailureText(world, kind, 'NotEnoughResources');
      const done = result.placed + result.repaired;
      const total = done + result.unpaid;
      this.onMessage((m) => m.failures.wallPartial(m.names.objects[kind], done, total, shortfall(m)));
    }
  }

  private autoFacingAt(world: World, kind: ObjectKind, tile: TileCoord): Facing {
    return autoFacing(kind, tile.tx, tile.ty, (x, y) => world.objectAt(x, y)?.kind);
  }

  /** The kind of wall the selected tool draws, or null for any other tool. */
  private wallTool(): WallKind | null {
    return this.currentTool?.type === 'build' && isWall(this.currentTool.kind) ? this.currentTool.kind : null;
  }
}
