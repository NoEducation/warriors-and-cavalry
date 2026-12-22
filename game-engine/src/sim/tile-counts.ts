// Counts of the tiles of some types in any rectangle, answered at once from running sums instead of tile by tile.
import type { TileType } from './tiles';

export class TileCounts {
  private readonly stride: number;
  /** At (x, y): how many counted tiles lie above and left of that corner. */
  private readonly sums: Int32Array;

  /** Counts the tiles of `types` in `tiles`, stored row by row, `width` to a row. Later changes to `tiles` are not seen. */
  public constructor(tiles: Uint8Array, width: number, types: readonly TileType[]) {
    const height = Math.floor(tiles.length / width);
    const counted = new Uint8Array(256);
    for (const type of types) counted[type] = 1;
    this.stride = width + 1;
    this.sums = new Int32Array(this.stride * (height + 1));
    for (let y = 0; y < height; y++) {
      let row = 0;
      for (let x = 0; x < width; x++) {
        row += counted[tiles[y * width + x]];
        this.sums[(y + 1) * this.stride + x + 1] = this.sums[y * this.stride + x + 1] + row;
      }
    }
  }

  /** How many counted tiles lie in the `w` x `h` rectangle whose first tile is (x, y); it must be inside the map. */
  public within(x: number, y: number, w: number, h: number): number {
    const top = y * this.stride + x;
    const bottom = top + h * this.stride;
    return this.sums[bottom + w] - this.sums[bottom] - this.sums[top + w] + this.sums[top];
  }
}
