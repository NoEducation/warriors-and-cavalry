// Picks the start spots of the player slots from a map: centres on clear, flat grass with enough land around them,
// slots 0 and 1 in opposite corners, each next slot as far as possible from those chosen.
import type { GameMap } from './game-map';
import { type HomeArea, tileInArea, tileInCore } from './home-area';
import { HOME_AREA_CONFIG } from './home-area-config';
import { hash2 } from './rng';
import { TileCounts } from './tile-counts';
import { TileType } from './tiles';

/** Heights are stored as float32, so a range of exactly the limit can read slightly above it. */
const RANGE_TOLERANCE = 1e-5;

/** A candidate start spot. */
interface Spot {
  readonly cx: number;
  readonly cy: number;
}

export class HomeAreaPicker {
  /**
   * The home areas of `map` in ascending slot order: none when no spot qualifies (tiny maps), else up to
   * `maxSlots`. Pure and deterministic; call while generating a map.
   */
  public pick(map: GameMap): HomeArea[] {
    const c = HOME_AREA_CONFIG;
    const spots = this.flatSpots(map);
    const water = new TileCounts(map.tiles, map.width, [TileType.Water]);
    for (const share of c.landSharesPercent) {
      const qualifying = spots.filter((spot) => this.landPercentAtLeast(water, spot, share));
      if (qualifying.length > 0) return this.choose(map, qualifying);
    }
    return [];
  }

  /**
   * Slots 0 and 1 in opposite corners: the spots nearest the two ends of whichever map diagonal sets them farther
   * apart (a seeded coin says which end is slot 0); then farthest-first while far enough apart. Spots nearer each
   * other than `minSpacing` fall back to slot 0 alone.
   */
  private choose(map: GameMap, spots: readonly Spot[]): HomeArea[] {
    const c = HOME_AREA_CONFIG;
    const { width: w, height: h } = map;
    const diagonals = [
      [this.nearest(spots, 0, 0), this.nearest(spots, w, h)],
      [this.nearest(spots, w, 0), this.nearest(spots, 0, h)],
    ];
    const [one, two] = gap2(diagonals[0][0], diagonals[0][1]) >= gap2(diagonals[1][0], diagonals[1][1]) ? diagonals[0] : diagonals[1];
    const flip = hash2((map.seed ^ c.seedSalt) | 0, one.cx, two.cy) < 0.5;
    const first = flip ? two : one;
    const second = flip ? one : two;
    const chosen: Spot[] = gap2(first, second) >= c.minSpacing * c.minSpacing ? [first, second] : [first];
    while (chosen.length < c.maxSlots) {
      let best: Spot | null = null;
      let bestGap = c.minSpacing * c.minSpacing - 1;
      for (const spot of spots) {
        const gap = Math.min(...chosen.map((o) => (o.cx - spot.cx) ** 2 + (o.cy - spot.cy) ** 2));
        if (gap > bestGap) {
          best = spot;
          bestGap = gap;
        }
      }
      if (!best) break;
      chosen.push(best);
    }
    return chosen.map((spot, slot) => ({ slot, cx: spot.cx, cy: spot.cy, radius: c.radius }));
  }

  /** The first of `spots` (row by row) nearest the point (x, y). */
  private nearest(spots: readonly Spot[], x: number, y: number): Spot {
    let best = spots[0];
    for (const spot of spots) if (gap2(spot, { cx: x, cy: y }) < gap2(best, { cx: x, cy: y })) best = spot;
    return best;
  }

  /** Grid spots, row by row, whose whole circle is in the map and whose core is flat grass. */
  private flatSpots(map: GameMap): Spot[] {
    const { gridStep, radius } = HOME_AREA_CONFIG;
    const spots: Spot[] = [];
    for (let cy = gridStep; cy < map.height; cy += gridStep) {
      for (let cx = gridStep; cx < map.width; cx += gridStep) {
        if (cx - radius < 0 || cy - radius < 0 || cx + radius >= map.width || cy + radius >= map.height) continue;
        if (this.coreIsFlatGrass(map, { cx, cy })) spots.push({ cx, cy });
      }
    }
    return spots;
  }

  private coreIsFlatGrass(map: GameMap, spot: Spot): boolean {
    const area: HomeArea = { slot: 0, cx: spot.cx, cy: spot.cy, radius: HOME_AREA_CONFIG.radius };
    const r = HOME_AREA_CONFIG.coreRadius;
    let min = Infinity;
    let max = -Infinity;
    for (let ty = spot.cy - r; ty <= spot.cy + r; ty++) {
      for (let tx = spot.cx - r; tx <= spot.cx + r; tx++) {
        if (!tileInCore(area, tx, ty)) continue;
        if (map.tileAt(tx, ty) !== TileType.Grass) return false;
        for (let k = 0; k < 4; k++) {
          const h = map.heightAt(tx + (k & 1), ty + (k >> 1));
          min = Math.min(min, h);
          max = Math.max(max, h);
        }
      }
    }
    return max - min <= HOME_AREA_CONFIG.coreMaxRange + RANGE_TOLERANCE;
  }

  /** True when at least `percent` of the circle round `spot` is land, given the map's `water` tiles. */
  private landPercentAtLeast(water: TileCounts, spot: Spot, percent: number): boolean {
    const area: HomeArea = { slot: 0, cx: spot.cx, cy: spot.cy, radius: HOME_AREA_CONFIG.radius };
    let wet = 0;
    let total = 0;
    // Row by row down the circle, each row as wide as the circle is there.
    for (let ty = spot.cy - area.radius; ty <= spot.cy + area.radius; ty++) {
      let half = 0;
      while (tileInArea(area, spot.cx + half + 1, ty)) half++;
      total += 2 * half + 1;
      wet += water.within(spot.cx - half, ty, 2 * half + 1, 1);
    }
    return (total - wet) * 100 >= percent * total;
  }
}

/** Squared distance between two spots. */
function gap2(a: Spot, b: Spot): number {
  return (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2;
}
