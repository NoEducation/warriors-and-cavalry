// The wall line command: which tiles of a dragged line get a wall piece, a better wall or a repair, what they cost, and the work.
import type { Facing } from './facing';
import type { MapObject } from './map-object';
import { OBJECT_KINDS, type ObjectKind } from './object-kind';
import type { Owner } from './owner';
import type { Realms } from './realms';
import type { Repairs } from './repairs';
import { NO_RESOURCES, RESOURCE_KINDS, type ResourceAmounts, resources } from './resource-kind';
import type { TileCoord } from './tile-coord';
import { isWall, type WallKind } from './wall-kind';
import { wallLineTiles } from './wall-line';
import { raisingCost, wallToRaise } from './wall-raising';
import {
  type CommandFailure,
  type PlaceWallLineCommand,
  type PlacementCheck,
  type WallLineSuccess,
} from './world-command';

/** What a wall line from one tile to another would build right now, without building it. */
export interface WallLinePreview {
  /** The wall it is made of. */
  readonly kind: WallKind;
  /** The line's tiles in order from its start, cut to `WALL_LINE_CONFIG.maxTiles`. */
  readonly tiles: readonly TileCoord[];
  /** Per tile of `tiles`: true only when the command would place, raise or repair a piece there now. */
  readonly placeable: readonly boolean[];
  /** How many pieces the command would place, or raise from a lower wall. */
  readonly placedCount: number;
  /** How many damaged own walls it would repair. */
  readonly repairedCount: number;
  /** What all of that costs together. */
  readonly cost: ResourceAmounts;
}

type FailureReason = CommandFailure['reason'];

/** What a line does on one tile: repairs or raises `wall`, or places a new piece when it is null; and for how much. */
interface TileWork {
  readonly type: 'place' | 'raise' | 'repair';
  readonly wall: MapObject | null;
  readonly cost: ResourceAmounts;
}

/** The walk over a line's tiles that both the preview and the command use. */
interface WallLinePlan extends WallLinePreview {
  /** Per tile of `tiles`: the work to do there, or null. */
  readonly work: readonly (TileWork | null)[];
  readonly skipped: number;
  readonly unpaid: number;
  /** The first tile's rule failure, or null when the first tile is valid. */
  readonly firstFailure: FailureReason | null;
}

/** The world the builder works on; `ObjectLifecycle` is one. */
export interface WallSite {
  /** Whether `slot` may place a building of `kind` at (tx, ty), as `World.canPlace`. */
  canPlace(kind: ObjectKind, tx: number, ty: number, slot: Owner): PlacementCheck;
  /** The object on tile (tx, ty), if any. */
  objectAt(tx: number, ty: number): MapObject | undefined;
  /** Whether `slot` may raise its standing `wall` to `kind` now, cost aside. */
  canRaiseWall(wall: MapObject, kind: WallKind, slot: Owner): PlacementCheck;
  /** Turns the standing `wall` into a whole one of `kind`; checks and pays nothing. */
  raiseWall(wall: MapObject, kind: WallKind): void;
  /**
   * Adds an object and tells the listeners. Skips the building rules and the cost on purpose: `plan()` already
   * checked every piece with `canPlace`, and `build` pays for each piece itself.
   */
  add(kind: ObjectKind, tx: number, ty: number, facing: Facing | undefined, owner: Owner): MapObject;
}

export class WallBuilder {
  /** Builds wall lines on `site` and repairs with `repairs`, paying from the acting slot's economy in `realms`. */
  public constructor(private readonly site: WallSite, private readonly realms: Realms, private readonly repairs: Repairs) {}

  /** What a line of `kind` from `from` to `to` would build now for `slot`; changes nothing. Call per frame for the drag ghost. */
  public preview(kind: WallKind, from: TileCoord, to: TileCoord, slot: Owner): WallLinePreview {
    const { tiles, placeable, placedCount, repairedCount, cost } = this.plan(kind, from, to, slot);
    return { kind, tiles, placeable, placedCount, repairedCount, cost };
  }

  /**
   * Places, raises or repairs and pays for the pieces `preview` marks placeable, one `added`, `upgraded` or `repaired` change each in tile order. When none is
   * placeable, fails with `NotEnoughResources` if a tile was valid, else with the first tile's rule failure. A failure
   * changes nothing. Call from `World.apply` for a well-formed `placeWallLine` command; the rules are checked as slot `owner`, the pieces belong to it and
   * it pays for them.
   */
  public build(command: PlaceWallLineCommand, owner: Owner): WallLineSuccess | CommandFailure {
    const plan = this.plan(command.kind, { tx: command.fromTx, ty: command.fromTy }, { tx: command.toTx, ty: command.toTy }, owner);
    if (plan.placedCount + plan.repairedCount === 0) {
      return { ok: false, reason: plan.unpaid > 0 ? 'NotEnoughResources' : (plan.firstFailure ?? 'NotBuildable') };
    }
    // Paying always succeeds: the plan counted only affordable work.
    plan.tiles.forEach((tile, i) => {
      const work = plan.work[i];
      if (!work) return;
      if (work.wall && work.type === 'repair') {
        this.repairs.repair(work.wall.id, owner);
        return;
      }
      this.realms.of(owner)?.economy.spend(work.cost);
      if (work.wall) this.site.raiseWall(work.wall, command.kind);
      else this.site.add(command.kind, tile.tx, tile.ty, undefined, owner);
    });
    return { ok: true, placed: plan.placedCount, repaired: plan.repairedCount, skipped: plan.skipped, unpaid: plan.unpaid };
  }

  /**
   * Walks the tiles from `from`: a lower own wall is to be raised, another damaged own wall repaired, a tile failing a placement rule is skipped,
   * any other gets a new piece. Work is done while the stone lasts; from the first valid tile it does not cover on,
   * valid tiles are unpaid. Pieces are one tile each, so work on one never changes whether another tile of the line is
   * valid. The rules are checked as `slot`.
   */
  private plan(kind: WallKind, from: TileCoord, to: TileCoord, slot: Owner): WallLinePlan {
    const tiles = wallLineTiles(from, to);
    const economy = this.realms.of(slot)?.economy;
    const work: (TileWork | null)[] = [];
    let cost: ResourceAmounts = NO_RESOURCES;
    let [placedCount, repairedCount, skipped, unpaid] = [0, 0, 0, 0];
    // True from the first valid tile the stone does not cover: no work is done after it.
    let stopped = false;
    let firstFailure: FailureReason | null = null;
    for (const tile of tiles) {
      const next = this.workOn(kind, tile, slot);
      if ('reason' in next) {
        // Skip: the tile fails a rule. Skipped tiles are counted only up to where work stopped.
        if (work.length === 0) firstFailure = next.reason;
        if (!stopped) skipped++;
        work.push(null);
        continue;
      }
      const total = sum(cost, next.cost);
      stopped ||= !economy?.canAfford(total);
      if (stopped) {
        unpaid++;
        work.push(null);
        continue;
      }
      cost = total;
      if (next.type === 'repair') repairedCount++;
      else placedCount++;
      work.push(next);
    }
    return { kind, tiles, placeable: work.map((w) => w !== null), work, placedCount, repairedCount, cost, skipped, unpaid, firstFailure };
  }

  /** What the line does on `tile` for `slot`, cost aside: raise or repair the own wall there or place a new piece; else why not. */
  private workOn(kind: WallKind, tile: TileCoord, slot: Owner): TileWork | CommandFailure {
    const lower = wallToRaise(this.site.objectAt(tile.tx, tile.ty), kind, slot);
    if (lower && isWall(lower.kind)) {
      const check = this.site.canRaiseWall(lower, kind, slot);
      return check.ok ? { type: 'raise', wall: lower, cost: raisingCost(lower.kind, kind, this.repairs.hitPoints(lower.id)) } : check;
    }
    const wall = this.repairs.damagedWallAt(tile.tx, tile.ty, slot);
    if (wall) {
      const check = this.repairs.check(wall.id, slot);
      return check.ok ? { type: 'repair', wall, cost: check.cost } : check;
    }
    const check = this.site.canPlace(kind, tile.tx, tile.ty, slot);
    return check.ok ? { type: 'place', wall: null, cost: OBJECT_KINDS[kind].cost } : check;
  }
}

/** Both costs together. */
function sum(a: ResourceAmounts, b: ResourceAmounts): ResourceAmounts {
  const [wood, stone, food, iron, swords, armour] = RESOURCE_KINDS.map((kind) => a[kind] + b[kind]);
  return resources(wood, stone, food, iron, swords, armour);
}
