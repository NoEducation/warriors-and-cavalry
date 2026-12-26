// A map as a traveller would sketch it from hearsay: how far each tile is from a roughened coast, and how much of the
// ground around it is mountain. Nothing finer, so the chart of unexplored land gives nothing else away. Pure.
import type { GameMap } from './game-map';
import { TileType } from './tiles';

/** Tuning, in tiles; frozen, tune by editing the source. */
export const SKETCH_CONFIG = Object.freeze({
  /** Coasts are smoothed over this far, twice, which drops islets and small bays. */
  coastBlur: 3,
  /** Mountains are spread over this far, twice. */
  rockBlur: 3,
  /** Distances to the coast are kept up to this far. */
  maxDistance: 12,
});

/** What the sketch knows of each tile, row by row. */
export interface SketchChart {
  readonly width: number;
  readonly height: number;
  /** Tiles to the coast: positive on land, negative at sea, at most `SKETCH_CONFIG.maxDistance` either way. */
  readonly coast: Float32Array;
  /** Share of mountain around the tile, 0 to 1. */
  readonly rock: Float32Array;
}

/** Sketches `map`. Takes milliseconds; call once per map. */
export function sketchChart(map: GameMap): SketchChart {
  const { width, height, tiles } = map;
  const land = new Float32Array(width * height);
  const rock = new Float32Array(width * height);
  for (let i = 0; i < land.length; i++) {
    land[i] = tiles[i] === TileType.Water ? 0 : 1;
    rock[i] = tiles[i] === TileType.Rock ? 1 : 0;
  }
  const c = SKETCH_CONFIG;
  for (let pass = 0; pass < 2; pass++) {
    blur(land, width, height, c.coastBlur);
    blur(rock, width, height, c.rockBlur);
  }
  return { width, height, coast: coastDistance(land, width, height), rock };
}

/** Replaces each value by the mean of the square reaching `radius` around it, in one sweep along each axis. */
function blur(values: Float32Array, width: number, height: number, radius: number): void {
  const line = new Float32Array(Math.max(width, height));
  const sweep = (start: number, step: number, length: number): void => {
    for (let i = 0; i < length; i++) line[i] = values[start + i * step];
    let sum = 0;
    let count = 0;
    for (let i = 0; i < Math.min(radius, length); i++, count++) sum += line[i];
    for (let i = 0; i < length; i++) {
      if (i + radius < length) {
        sum += line[i + radius];
        count++;
      }
      if (i - radius - 1 >= 0) {
        sum -= line[i - radius - 1];
        count--;
      }
      values[start + i * step] = sum / count;
    }
  };
  for (let y = 0; y < height; y++) sweep(y * width, 1, width);
  for (let x = 0; x < width; x++) sweep(x, width, height);
}

/** The signed distance of every tile to where `land` crosses a half. */
function coastDistance(land: Float32Array, width: number, height: number): Float32Array {
  const toLand = new Float32Array(land.length);
  const toSea = new Float32Array(land.length);
  for (let i = 0; i < land.length; i++) {
    const isLand = land[i] >= 0.5;
    toLand[i] = isLand ? 0 : Infinity;
    toSea[i] = isLand ? Infinity : 0;
  }
  spread(toLand, width, height);
  spread(toSea, width, height);
  const max = SKETCH_CONFIG.maxDistance;
  // Half a tile off each side puts the coast itself at 0, between the last land tile and the first at sea.
  return toLand.map((sea, i) => (sea > 0 ? Math.max(-max, 0.5 - sea) : Math.min(max, toSea[i] - 0.5)));
}

/** Turns zeros and infinities into each tile's distance to the nearest zero, by steps along edges and diagonals. */
function spread(d: Float32Array, width: number, height: number): void {
  const diagonal = Math.sqrt(2);
  const visit = (x: number, y: number, side: number): void => {
    const i = y * width + x;
    const row = y + side >= 0 && y + side < height ? i + side * width : -1;
    let best = d[i];
    if (x + side >= 0 && x + side < width) best = Math.min(best, d[i + side] + 1);
    if (row >= 0) {
      best = Math.min(best, d[row] + 1);
      if (x > 0) best = Math.min(best, d[row - 1] + diagonal);
      if (x < width - 1) best = Math.min(best, d[row + 1] + diagonal);
    }
    d[i] = best;
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) visit(x, y, -1);
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) visit(x, y, 1);
}
