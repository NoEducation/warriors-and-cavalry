// Picks the start spots of the player slots from a map: centres on clear, flat grass with enough land around them,
// slot 0 near the island's middle, each next slot as far as possible from those chosen.
import type { GameMap } from './game-map';
import { type HomeArea, tileInArea, tileInCore } from './home-area';
import { HOME_AREA_CONFIG } from './home-area-config';
import { hash2 } from './rng';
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
    for (const share of c.landSharesPercent) {
      const qualifying = spots.filter((spot) => this.landPercentAtLeast(map, spot, share));
      if (qualifying.length > 0) return this.choose(map, qualifying);
    }
    return [];
  }

  /** Slot 0 nearest the map centre (with seeded jitter), then farthest-first while far enough apart. */
  private choose(map: GameMap, spots: readonly Spot[]): HomeArea[] {
    const c = HOME_AREA_CONFIG;
    const seed = (map.seed ^ c.seedSalt) | 0;
    const mx = Math.floor(map.width / 2);
    const my = Math.floor(map.height / 2);
    let first = spots[0];
    let firstKey = Infinity;
    for (const spot of spots) {
      const dx = spot.cx - mx;
      const dy = spot.cy - my;
      const key = dx * dx + dy * dy + Math.floor(hash2(seed, spot.cx, spot.cy) * c.centreJitter * c.centreJitter);
      if (key < firstKey) {
        first = spot;
        firstKey = key;
      }
    }
    const chosen: Spot[] = [first];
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

  private landPercentAtLeast(map: GameMap, spot: Spot, percent: number): boolean {
    const area: HomeArea = { slot: 0, cx: spot.cx, cy: spot.cy, radius: HOME_AREA_CONFIG.radius };
    const r = area.radius;
    let land = 0;
    let total = 0;
    for (let ty = spot.cy - r; ty <= spot.cy + r; ty++) {
      for (let tx = spot.cx - r; tx <= spot.cx + r; tx++) {
        if (!tileInArea(area, tx, ty)) continue;
        total++;
        if (map.tileAt(tx, ty) !== TileType.Water) land++;
      }
    }
    return land * 100 >= percent * total;
  }
}
