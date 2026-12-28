// Connects the cursor to the tile under it: placement or wall-line ghost, footprint highlight and HUD lines.
import type * as THREE from 'three';
import type { Pointer } from '../input/pointer';
import type { PlacementGhost } from '../render/placement-ghost';
import type { TileHighlight } from '../render/tile-highlight';
import type { TilePicker } from '../render/tile-picker';
import type { WallLineGhost } from '../render/wall-line-ghost';
import { Footprint } from '../sim/footprint';
import type { GameMap } from '../sim/game-map';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS } from '../sim/object-kind';
import type { PlacementPreview } from '../sim/placement-preview';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import type { WallLinePreview } from '../sim/wall-builder';
import type { World } from '../sim/world';
import { wallLineText } from '../ui/cost-text';
import type { Hud } from '../ui/hud';
import { productionStatusText } from '../ui/status-text';
import type { BuildController } from './build-controller';
import type { TextPick } from '../i18n/messages';

export class TileHover {
  /** The wall line the ghost and the message line show now; an identical preview needs no redraw. */
  private shownWallLine: WallLinePreview | null = null;
  private hoveredTile: TileCoord | null = null;

  /** Uses the given pointer, picker, highlight, ghosts, HUD and build controller; owns none of them. Tells only what the current `sight` knows. */
  public constructor(
    private readonly pointer: Pointer,
    private readonly picker: TilePicker,
    private readonly highlight: TileHighlight,
    private readonly ghost: PlacementGhost,
    private readonly wallGhost: WallLineGhost,
    private readonly hud: Hud,
    private readonly builder: BuildController,
    private readonly sight: () => Sight = () => ALL_SEEN,
  ) {}

  /** The tile the last `update` found under the cursor, or null. */
  public get hovered(): TileCoord | null {
    return this.hoveredTile;
  }

  /** The tile under the cursor right now, or null. Call when handling a click. */
  public tileUnderCursor(camera: THREE.Camera, map: GameMap): TileCoord | null {
    const cursor = this.pointer.ndc;
    return cursor ? this.picker.pick(cursor, camera, map) : null;
  }

  /**
   * Finds the tile hovered in `world` and updates the ghosts, the highlight, the HUD tile line and, while a wall is
   * dragged, its cost on the message line. Call once per frame.
   */
  public update(camera: THREE.Camera, world: World): void {
    const tile = this.tileUnderCursor(camera, world.map);
    this.hoveredTile = tile;
    this.highlight.follow(camera);
    if (this.builder.isWallDragging) this.updateWallDrag(world, tile);
    else this.updatePlacement(world, tile);
    this.updateHudLine(world, tile);
  }

  /** While a wall is dragged: its line ghost and cost; no building ghost, and the hovered tile or object outlined. */
  private updateWallDrag(world: World, tile: TileCoord | null): void {
    this.ghost.hide();
    this.showWallLine(world, this.builder.wallDragPreview(world, tile));
    this.updateHighlight(world, tile, null);
  }

  /** Otherwise: the ghost of the building about to be placed, if any, and its footprint outlined. */
  private updatePlacement(world: World, tile: TileCoord | null): void {
    const preview = this.builder.preview(world, tile);
    if (preview) this.ghost.show(world, preview);
    else this.ghost.hide();
    this.showWallLine(world, null);
    this.updateHighlight(world, tile, preview);
  }

  /** Draws the wall line's ghost and cost, or hides them for null; skipped while the preview is the one shown. */
  private showWallLine(world: World, wallLine: WallLinePreview | null): void {
    if (wallLine === this.shownWallLine) return;
    this.shownWallLine = wallLine;
    if (wallLine) this.wallGhost.show(world, wallLine);
    else this.wallGhost.hide();
    this.hud.setLiveMessage(wallLine ? wallLineText(wallLine) : null);
  }

  /** Outlines the placement footprint, else the hovered object's footprint, else the hovered tile. */
  private updateHighlight(world: World, tile: TileCoord | null, preview: PlacementPreview | null): void {
    if (!tile) {
      this.highlight.hide();
      return;
    }
    this.highlight.showFootprint(world.map, this.highlightedFootprint(world, tile, preview));
  }

  private highlightedFootprint(world: World, tile: TileCoord, preview: PlacementPreview | null): Footprint {
    if (preview) return Footprint.of(preview.kind, preview.tx, preview.ty);
    const object = this.knownObjectAt(world, tile);
    if (object) return Footprint.of(object.kind, object.tx, object.ty);
    return new Footprint(tile.tx, tile.ty, 1, 1);
  }

  /** What stands on `tile`, unless it is a building the player does not know of. */
  private knownObjectAt(world: World, tile: TileCoord): MapObject | undefined {
    const object = world.objectAt(tile.tx, tile.ty);
    return object && (object.owner === undefined || this.sight().knows(object)) ? object : undefined;
  }

  /** Shows the hovered tile's position, terrain, height, object and its production state on the HUD, or a dash. */
  private updateHudLine(world: World, tile: TileCoord | null): void {
    if (!tile || !this.sight().explored(tile.tx, tile.ty)) {
      this.hud.setTile(null);
      return;
    }
    const { map } = world;
    const object = this.knownObjectAt(world, tile);
    const type = map.tileAt(tile.tx, tile.ty);
    const name: TextPick = type === undefined ? () => '?' : (m) => m.names.terrain[type];
    const kind = object?.kind;
    const objectName: TextPick | undefined = kind === undefined ? undefined : (m) => m.names.objects[kind];
    const production = object ? world.productionState(object.id) : null;
    const objectState = production ? productionStatusText(production.status) : undefined;
    this.hud.setTile({ ...tile, name, height: map.tileHeight(tile.tx, tile.ty), objectName, objectState });
  }
}
