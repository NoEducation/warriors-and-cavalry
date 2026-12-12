// The shape of the computer's castle: a box of walls round its Keep and stores, a Gate and two Towers on one side.
import type { Facing } from '../sim/facing';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { WALL_LINE_CONFIG } from '../sim/wall-line';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

/** The kinds a ring is built of. */
const CASTLE_KINDS: readonly ObjectKind[] = [ObjectKind.Wall, ObjectKind.Gate, ObjectKind.Tower];
/** The kinds the ring encloses. */
const ENCLOSED: readonly ObjectKind[] = [ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile];
/** The four sides with their outward direction, in the order ties are broken. */
const SIDES: ReadonlyArray<readonly [Facing, number, number]> = [
  ['north', 0, -1],
  ['east', 1, 0],
  ['south', 0, 1],
  ['west', -1, 0],
];

/** A wall line of the ring from one corner to the next. */
export interface RingSide {
  readonly from: TileCoord;
  readonly to: TileCoord;
}

/**
 * A planned ring: the inclusive perimeter (x0, y0)–(x1, y1), the enemy-facing `side` with the Gate in its middle, and
 * the footprint corners of the two 2 × 2 Towers at that side's ends (each over its corner tile, otherwise outside).
 */
export class WallRing {
  /** A ring with the given box, enemy-facing side, Gate tile and Tower footprint corners. */
  public constructor(
    public readonly x0: number,
    public readonly y0: number,
    public readonly x1: number,
    public readonly y1: number,
    public readonly side: Facing,
    public readonly gate: TileCoord,
    public readonly towers: readonly TileCoord[],
  ) {}

  /**
   * The ring round `snapshot`'s Keep, Granaries and Stockpiles: their bounding box grown by the first of
   * `AI_CONFIG.wallMargins` for which every perimeter tile may take a Wall (or holds an own castle piece), both Towers
   * may stand (or stand), and the tiles before and behind the Gate are walkable. Null without a Keep or when no margin
   * fits. Reads the world only; the same world gives the same ring.
   */
  public static around(world: World, snapshot: RealmSnapshot): WallRing | null {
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
    const side = WallRing.facingSide(snapshot);
    for (const m of AI_CONFIG.wallMargins) {
      const ring = WallRing.boxed(bx0 - m, by0 - m, bx1 + m, by1 + m, side);
      if (ring.fits(world, snapshot.slot)) return ring;
    }
    return null;
  }

  /** True when tile (tx, ty) holds a Wall, Gate or Tower of `slot`. */
  public static ownPiece(world: World, slot: number, tx: number, ty: number): boolean {
    const object = world.objectAt(tx, ty);
    return object !== undefined && object.owner === slot && CASTLE_KINDS.includes(object.kind);
  }

  /** The facing the Gate is placed with so it passes through its side: north–south on the north and south sides. */
  public get gateFacing(): Facing {
    return this.side === 'north' || this.side === 'south' ? 'north' : 'east';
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
    const first = SIDES.findIndex(([facing]) => facing === this.side);
    return [...all.slice(first), ...all.slice(0, first)];
  }

  /** True when tile (tx, ty) is on the perimeter or under one of the Towers. */
  public holds(tx: number, ty: number): boolean {
    const inBox = tx >= this.x0 && tx <= this.x1 && ty >= this.y0 && ty <= this.y1;
    const onEdge = tx === this.x0 || tx === this.x1 || ty === this.y0 || ty === this.y1;
    if (inBox && onEdge) return true;
    return this.towers.some((t) => tx >= t.tx && tx <= t.tx + 1 && ty >= t.ty && ty <= t.ty + 1);
  }

  /** The side whose outward direction best matches the way from the own Keep to the enemy Keep (north without one). */
  private static facingSide(snapshot: RealmSnapshot): Facing {
    if (snapshot.keep === null || snapshot.enemyKeep === null) return 'north';
    const from = centreOf(snapshot.keep);
    const to = centreOf(snapshot.enemyKeep);
    let best: Facing = 'north';
    let bestScore = -Infinity;
    for (const [facing, dx, dy] of SIDES) {
      const score = dx * (to.tx - from.tx) + dy * (to.ty - from.ty);
      if (score > bestScore) [best, bestScore] = [facing, score];
    }
    return best;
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
    for (const t of this.tiles()) {
      const free = world.canPlace(ObjectKind.Wall, t.tx, t.ty, slot).ok;
      if (!free && !WallRing.ownPiece(world, slot, t.tx, t.ty)) return false;
    }
    for (const t of this.towers) {
      const tower = world.objectAt(t.tx, t.ty);
      const built = tower?.kind === ObjectKind.Tower && tower.owner === slot && tower.tx === t.tx && tower.ty === t.ty;
      if (!built && !world.canPlace(ObjectKind.Tower, t.tx, t.ty, slot).ok) return false;
    }
    const [dx, dy] = this.gateFacing === 'north' ? [0, 1] : [1, 0];
    const { tx, ty } = this.gate;
    return world.isWalkable(tx - dx, ty - dy) && world.isWalkable(tx + dx, ty + dy);
  }
}

