import { describe, expect, it } from 'vitest';
import { hash2 } from '../src/sim/rng';
import { TileCounts } from '../src/sim/tile-counts';
import { TileType } from '../src/sim/tiles';

describe('TileCounts', () => {
  const [width, height] = [13, 9];
  const tiles = new Uint8Array(width * height).map((_, i) => Math.floor(4 * hash2(5, i, 0)));

  it('counts like going tile by tile, in every rectangle of the map', () => {
    const counts = new TileCounts(tiles, width, [TileType.Water, TileType.Sand]);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        for (const [w, h] of [[1, 1], [width - x, 1], [1, height - y], [width - x, height - y]]) {
          let expected = 0;
          for (let ty = y; ty < y + h; ty++) {
            for (let tx = x; tx < x + w; tx++) {
              const type = tiles[ty * width + tx];
              if (type === TileType.Water || type === TileType.Sand) expected++;
            }
          }
          expect(counts.within(x, y, w, h)).toBe(expected);
        }
      }
    }
  });
});
