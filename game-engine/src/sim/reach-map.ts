// Every tile a walker can get to from where it stands, found by one flood over the walk rules. For showing the player
// where an order can go; the simulation itself plans each walk with the path-finder.
import type { TileCoord } from './tile-coord';
import { canStep, WalkClass, type WalkClassOf, type WalkMode } from './walk-rules';

const UNREAD = 255;

export class ReachMap {
  private readonly reached: Uint8Array;

  /** Floods a `width` x `height` map from `start` over `classes` in `mode`. Costs milliseconds on a big map: keep the result. */
  public constructor(private readonly width: number, private readonly height: number, start: TileCoord, classes: WalkClassOf, mode: WalkMode) {
    this.reached = new Uint8Array(width * height);
    const read = new Uint8Array(width * height).fill(UNREAD);
    const classAt = (x: number, y: number): WalkClass => {
      if (x < 0 || y < 0 || x >= width || y >= height) return WalkClass.Blocked;
      const i = y * width + x;
      if (read[i] === UNREAD) read[i] = classes(x, y);
      return read[i] as WalkClass;
    };
    const queue = new Int32Array(width * height);
    let end = 0;
    this.reached[(queue[end++] = start.ty * width + start.tx)] = 1;
    for (let next = 0; next < end; next++) {
      const x = queue[next] % width;
      const y = (queue[next] - x) / width;
      const from = classAt(x, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = x + dx;
          const ty = y + dy;
          const i = ty * width + tx;
          // Most neighbours are reached already: asked first, that keeps the flood quick.
          if (tx < 0 || ty < 0 || tx >= width || ty >= height || this.reached[i] === 1) continue;
          const to = classAt(tx, ty);
          if (to === WalkClass.Blocked || !canStep(from, to, dx !== 0 && dy !== 0, classAt(tx, y), classAt(x, ty), mode)) continue;
          this.reached[i] = 1;
          queue[end++] = i;
        }
      }
    }
  }

  /** True when the walker can get to tile (tx, ty). */
  public has(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height && this.reached[ty * this.width + tx] === 1;
  }
}
