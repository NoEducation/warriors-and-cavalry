// The rectangle of tiles an object covers, and the questions every footprint user asks about it.
import type { GameMap } from './game-map';
import { OBJECT_KINDS, type ObjectKind } from './object-kind';
import type { TileCoord } from './tile-coord';

/** Lowest and highest corner height in an area. */
export interface HeightRange {
  readonly min: number;
  readonly max: number;
}

export class Footprint {
  /** `width` x `height` tiles starting at tile (tx, ty). */
  public constructor(
    public readonly tx: number,
    public readonly ty: number,
    public readonly width: number,
    public readonly height: number,
  ) {}

  /** The footprint of an object of `kind` anchored at tile (tx, ty). Throws a RangeError for an unknown kind. */
  public static of(kind: ObjectKind, tx: number, ty: number): Footprint {
    const info = OBJECT_KINDS[kind];
    if (!info) throw new RangeError(`unknown object kind ${kind}`);
    return new Footprint(tx, ty, info.width, info.height);
  }

  /** True when the anchor is an integer tile and every tile lies inside `map`. Check before indexing tiles. */
  public inBounds(map: GameMap): boolean {
    return map.inBounds(this.tx, this.ty) && map.inBounds(this.tx + this.width - 1, this.ty + this.height - 1);
  }

  /** Every tile of the footprint, row by row. */
  /** True when tile (tx, ty) is one of the footprint's tiles. */
  public covers(tx: number, ty: number): boolean {
    return tx >= this.tx && ty >= this.ty && tx < this.tx + this.width && ty < this.ty + this.height;
  }

  public *tiles(): Iterable<TileCoord> {
    for (let ty = this.ty; ty < this.ty + this.height; ty++) {
      for (let tx = this.tx; tx < this.tx + this.width; tx++) yield { tx, ty };
    }
  }

  /**
   * The tiles outside the footprint that share an edge with it (not the four diagonal corner tiles), row by row.
   * May lie outside the map; check before indexing.
   */
  public *edgeNeighbours(): Iterable<TileCoord> {
    const right = this.tx + this.width;
    const bottom = this.ty + this.height;
    for (let tx = this.tx; tx < right; tx++) yield { tx, ty: this.ty - 1 };
    for (let ty = this.ty; ty < bottom; ty++) {
      yield { tx: this.tx - 1, ty };
      yield { tx: right, ty };
    }
    for (let tx = this.tx; tx < right; tx++) yield { tx, ty: bottom };
  }

  /** Lowest and highest height among the footprint's corners inside `map`; null when no corner is inside. */
  public cornerHeightRange(map: GameMap): HeightRange | null {
    let min = Infinity;
    let max = -Infinity;
    for (let cy = this.ty; cy <= this.ty + this.height; cy++) {
      for (let cx = this.tx; cx <= this.tx + this.width; cx++) {
        if (!Footprint.cornerInMap(map, cx, cy)) continue;
        const h = map.heightAt(cx, cy);
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
    }
    return min <= max ? { min, max } : null;
  }

  private static cornerInMap(map: GameMap, cx: number, cy: number): boolean {
    return Number.isInteger(cx) && Number.isInteger(cy) && cx >= 0 && cy >= 0 && cx <= map.width && cy <= map.height;
  }
}
