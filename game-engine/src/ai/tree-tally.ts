// Counts the trees in a stretch of the map once, then answers how many stand in any rectangle inside it at once.
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';

/** The rectangle of tiles from (x0, y0) to (x1, y1), both corners included. */
export interface TileRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** A summed count of the trees in one stretch of the world, read when it is made; keep it for one think. */
export class TreeTally {
  /** Trees in the stretch's tiles above and left of each corner, `(width + 1) * (height + 1)` of them. */
  private readonly sums: Int32Array;
  private readonly width: number;
  private readonly height: number;

  /** Counts the trees of `world` in `bounds`. */
  public constructor(world: World, private readonly bounds: TileRect) {
    this.width = Math.max(0, bounds.x1 - bounds.x0 + 1);
    this.height = Math.max(0, bounds.y1 - bounds.y0 + 1);
    const stride = this.width + 1;
    this.sums = new Int32Array(stride * (this.height + 1));
    for (let y = 0; y < this.height; y++) {
      let row = 0;
      for (let x = 0; x < this.width; x++) {
        if (world.objectAt(bounds.x0 + x, bounds.y0 + y)?.kind === ObjectKind.Tree) row++;
        this.sums[(y + 1) * stride + x + 1] = this.sums[y * stride + x + 1]! + row;
      }
    }
  }

  /** The trees standing in `rect`; tiles outside `bounds` count as treeless. */
  public count(rect: TileRect): number {
    const x0 = Math.max(rect.x0, this.bounds.x0) - this.bounds.x0;
    const y0 = Math.max(rect.y0, this.bounds.y0) - this.bounds.y0;
    const x1 = Math.min(rect.x1, this.bounds.x1) - this.bounds.x0 + 1;
    const y1 = Math.min(rect.y1, this.bounds.y1) - this.bounds.y0 + 1;
    if (x1 <= x0 || y1 <= y0) return 0;
    const stride = this.width + 1;
    const s = this.sums;
    return s[y1 * stride + x1]! - s[y0 * stride + x1]! - s[y1 * stride + x0]! + s[y0 * stride + x0]!;
  }
}

/** The tiles a woodcutter fells trees in for a `width` by `height` hut at (tx, ty): its footprint grown by `radius`. */
export function treeReach(tx: number, ty: number, width: number, height: number, radius: number): TileRect {
  return { x0: tx - radius, y0: ty - radius, x1: tx + width - 1 + radius, y1: ty + height - 1 + radius };
}
