// The inner ring of the computer's castle: a box of walls round its Keep and stores, a Gate and two Towers on one side.
import { FACINGS, type Facing } from '../sim/facing';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { WALL_LINE_CONFIG } from '../sim/wall-line';
import { WalkClass } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { CastleGround } from './castle-ground';
import { ownPiece, ownTowerAt, placeableInPeace } from './castle-pieces';
import { enemySide } from './enemy-side';
import { gateCorridor, inBox, type TileBox } from './gate-corridor';
import type { RealmSnapshot } from './realm-snapshot';
import { keepsHomeOpen } from './home-access';
import { wallAfterClearing } from './wall-trees';

/** The kinds the ring encloses. */
const ENCLOSED: readonly ObjectKind[] = [ObjectKind.Keep];
/** A wall line of the ring from one corner to the next. */
export interface RingSide {
  readonly from: TileCoord;
  readonly to: TileCoord;
}

/**
 * A planned ring: the inclusive perimeter (x0, y0)–(x1, y1), the enemy-facing `side` with the Gate in its middle, and
 * the footprint corners of the two 2 × 2 Towers at that side's ends (each over its corner tile, otherwise outside).
 */
export class WallRing implements CastleGround {
  /** The tiles outside the Gate kept free of buildings (see `gateCorridor`). */
  public readonly corridor: TileBox;

  /** A ring with the given box, enemy-facing side, Gate tile and Tower footprint corners. */
  public constructor(
    /** The perimeter's west column. */
    public readonly x0: number,
    /** The perimeter's north row. */
    public readonly y0: number,
    /** The perimeter's east column. */
    public readonly x1: number,
    /** The perimeter's south row. */
    public readonly y1: number,
    /** The side facing the enemy Keep, where the Gate and Towers stand. */
    public readonly side: Facing,
    /** The Gate's tile, the middle of `side`. */
    public readonly gate: TileCoord,
    /** The footprint corners (lowest tx, ty) of the two Towers, at the ends of `side`. */
    public readonly towers: readonly TileCoord[],
  ) {
    this.corridor = gateCorridor(gate, side);
  }

  /**
   * The ring round `snapshot`'s Keep: its bounding box grown by the first of
   * `margins` for which every perimeter tile may take a Wall, holds an own castle piece or holds a tree
   * or stump to be cleared (at most `AI_CONFIG.wallTreeTiles` of those), both Towers and the Gate may stand (or
   * stand), the tiles before and behind the Gate are walkable, and every Gate corridor tile is free ground (a tree or
   * stump may stand). Null without a Keep or when no margin fits. Reads the world only.
   */
  public static around(world: World, snapshot: RealmSnapshot, margins: readonly number[] = AI_CONFIG.wallMargins): WallRing | null {
    const keep = snapshot.keep;
    if (keep === null) return null;
    let [bx0, by0, bx1, by1] = [keep.tx, keep.ty, keep.tx, keep.ty];
    for (const building of snapshot.buildings) {
      if (!ENCLOSED.includes(building.kind)) continue;
      const info = OBJECT_KINDS[building.kind];
      bx0 = Math.min(bx0, building.tx);
      by0 = Math.min(by0, building.ty);
      bx1 = Math.max(bx1, building.tx + info.width - 1);
      by1 = Math.max(by1, building.ty + info.height - 1);
    }
    const side = enemySide(world, snapshot);
    for (const m of margins) {
      const ring = WallRing.boxed(bx0 - m, by0 - m, bx1 + m, by1 + m, side);
      if (ring.fits(world, snapshot.slot) && keepsHomeOpen(world, snapshot, [], null, ring)) return ring;
    }
    return null;
  }

  /** The facing the Gate is placed with so it passes through its side: north–south on the north and south sides. */
  public get gateFacing(): Facing {
    return this.side === 'north' || this.side === 'south' ? 'north' : 'east';
  }

  /** Tiles just inside the walls, for stairs up to the wall walk. */
  public *insideEdge(): Iterable<TileCoord> {
    for (let tx = this.x0 + 1; tx < this.x1; tx++) {
      yield { tx, ty: this.y0 + 1 };
      yield { tx, ty: this.y1 - 1 };
    }
    for (let ty = this.y0 + 2; ty < this.y1 - 1; ty++) {
      yield { tx: this.x0 + 1, ty };
      yield { tx: this.x1 - 1, ty };
    }
  }

  /** The perimeter tiles, clockwise from the north-west corner. */
  public tiles(): TileCoord[] {
    const out: TileCoord[] = [];
    for (let tx = this.x0; tx <= this.x1; tx++) out.push({ tx, ty: this.y0 });
    for (let ty = this.y0 + 1; ty <= this.y1; ty++) out.push({ tx: this.x1, ty });
    for (let tx = this.x1 - 1; tx >= this.x0; tx--) out.push({ tx, ty: this.y1 });
    for (let ty = this.y1 - 1; ty > this.y0; ty--) out.push({ tx: this.x0, ty });
    return out;
  }

  /** The four corner-to-corner wall lines, the enemy-facing side first, then clockwise. */
  public sides(): RingSide[] {
    const nw = { tx: this.x0, ty: this.y0 };
    const ne = { tx: this.x1, ty: this.y0 };
    const se = { tx: this.x1, ty: this.y1 };
    const sw = { tx: this.x0, ty: this.y1 };
    const all = [{ from: nw, to: ne }, { from: ne, to: se }, { from: se, to: sw }, { from: sw, to: nw }];
    const first = FACINGS.indexOf(this.side);
    return [...all.slice(first), ...all.slice(0, first)];
  }

  /** True when no building may cover tile (tx, ty): in the box (walls included), under a Tower, in the corridor. */
  public keepsClear(tx: number, ty: number): boolean {
    return inBox(this, tx, ty) || this.holds(tx, ty) || inBox(this.corridor, tx, ty);
  }

  /** True when tile (tx, ty) is on the perimeter or under one of the Towers. */
  public holds(tx: number, ty: number): boolean {
    const onEdge = tx === this.x0 || tx === this.x1 || ty === this.y0 || ty === this.y1;
    if (onEdge && inBox(this, tx, ty)) return true;
    return this.towers.some((t) => tx >= t.tx && tx <= t.tx + 1 && ty >= t.ty && ty <= t.ty + 1);
  }

  /** True when tile (tx, ty) is the Gate's. */
  public passes(tx: number, ty: number): boolean {
    return tx === this.gate.tx && ty === this.gate.ty;
  }

  /** The ring on box (x0, y0)–(x1, y1) with its Gate and Towers on `side`. */
  private static boxed(x0: number, y0: number, x1: number, y1: number, side: Facing): WallRing {
    const mx = Math.floor((x0 + x1) / 2);
    const my = Math.floor((y0 + y1) / 2);
    const gates: Record<Facing, TileCoord> = {
      north: { tx: mx, ty: y0 }, east: { tx: x1, ty: my }, south: { tx: mx, ty: y1 }, west: { tx: x0, ty: my },
    };
    const corners: Record<Facing, readonly [number, number][]> = {
      north: [[x0, y0], [x1, y0]], east: [[x1, y0], [x1, y1]], south: [[x0, y1], [x1, y1]], west: [[x0, y0], [x0, y1]],
    };
    const towers = corners[side].map(([cx, cy]) => ({ tx: cx === x0 ? x0 - 1 : x1, ty: cy === y0 ? y0 - 1 : y1 }));
    return new WallRing(x0, y0, x1, y1, side, gates[side], towers);
  }

  /** True when the ring may be built for `slot` (see `around`). */
  private fits(world: World, slot: number): boolean {
    const longest = Math.max(this.x1 - this.x0, this.y1 - this.y0) + 1;
    if (longest > WALL_LINE_CONFIG.maxTiles) return false;
    let trees = 0;
    for (const t of this.tiles()) {
      if (placeableInPeace(world, ObjectKind.LowWall, t.tx, t.ty, slot) || ownPiece(world, slot, t.tx, t.ty)) continue;
      if (!wallAfterClearing(world, slot, t.tx, t.ty) || ++trees > AI_CONFIG.wallTreeTiles) return false;
    }
    for (const t of this.towers) {
      if (!ownTowerAt(world, slot, t.tx, t.ty) && !placeableInPeace(world, ObjectKind.Tower, t.tx, t.ty, slot)) return false;
    }
    const [dx, dy] = this.gateFacing === 'north' ? [0, 1] : [1, 0];
    const { tx, ty } = this.gate;
    if (!ownPiece(world, slot, tx, ty) && !placeableInPeace(world, ObjectKind.Gate, tx, ty, slot)) return false;
    if (!world.isWalkable(tx - dx, ty - dy) || !world.isWalkable(tx + dx, ty + dy)) return false;
    const { x0, y0, x1, y1 } = this.corridor;
    const free = (x: number, y: number): boolean => world.walkClass(x, y) === WalkClass.Ground;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!free(x, y)) return false;
    return true;
  }
}

