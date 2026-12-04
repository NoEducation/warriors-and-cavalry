// The minimap's picture of the ground: one pixel per tile, coloured by tile type and shaded by height. Made once per map.
import type { GameMap } from '../sim/game-map';
import { MINIMAP_TERRAIN } from './minimap-colors';

/** How much the highest ground is lightened and the lowest darkened. */
const RELIEF = 0.35;

export class MinimapTerrain {
  /** The picture, `map.width` x `map.height` pixels; draw it scaled onto the minimap. */
  public readonly image: HTMLCanvasElement;

  /** Paints `map`'s tiles. Call once when a map is shown. */
  public constructor(map: GameMap) {
    const { width, height } = map;
    this.image = document.createElement('canvas');
    this.image.width = width;
    this.image.height = height;
    const context = this.image.getContext('2d');
    if (!context) return;
    const pixels = context.createImageData(width, height);
    let low = Infinity;
    let high = -Infinity;
    for (let ty = 0; ty < height; ty++) {
      for (let tx = 0; tx < width; tx++) {
        const h = map.tileHeight(tx, ty);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
    const span = high > low ? high - low : 1;
    for (let ty = 0; ty < height; ty++) {
      for (let tx = 0; tx < width; tx++) {
        const [r, g, b] = MINIMAP_TERRAIN[map.tiles[ty * width + tx] as keyof typeof MINIMAP_TERRAIN] ?? [0, 0, 0];
        const shade = 1 + RELIEF * (((map.tileHeight(tx, ty) - low) / span) * 2 - 1);
        const i = (ty * width + tx) * 4;
        pixels.data[i] = r * shade;
        pixels.data[i + 1] = g * shade;
        pixels.data[i + 2] = b * shade;
        pixels.data[i + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
  }
}
