// Light the terrain keeps from itself, computed once per map: how much of the low sun reaches a point past the mountains
// between them, and how much open sky it sees. Render-only and pure.
import type { GameMap } from '../sim/game-map';
import { groundAt } from './ground-height-at';
import { SCENE_LOOK_CONFIG } from './scene-look';

/** Baked light tuning, in world units. Tune by editing these values. */
export const TERRAIN_LIGHT_CONFIG = Object.freeze({
  /** Sunlight left in full shadow: light scattered by the haze. */
  shadowFloor: 0.34,
  /** First step towards the sun, and how much longer each next step is. */
  firstStep: 0.8,
  stepGrowth: 1.13,
  /** Half the width of a shadow's soft edge close to what casts it, and how much it widens per tile of distance. */
  edge: 0.35,
  edgeGrowth: 0.09,
  /** Directions and distances at which the skyline is looked up, and how much of the sky light a closed skyline takes. */
  skyDirections: 8,
  skyDistances: [1, 2.5, 5, 9],
  skyWeight: 0.8,
  /** Ground deeper than this under the sea is not shaded: nobody sees it. */
  seaFloor: -0.8,
});

const SUN = SCENE_LOOK_CONFIG.sunDirection;
const SUN_REACH = Math.hypot(SUN.x, SUN.z);

export class TerrainLight {
  private readonly highest: number;
  private readonly directions: readonly (readonly [number, number])[];

  /** Prepares the light of `map`. Call once per map. */
  public constructor(private readonly map: GameMap) {
    let highest = -Infinity;
    for (const h of map.heights) if (h > highest) highest = h;
    this.highest = highest;
    const n = TERRAIN_LIGHT_CONFIG.skyDirections;
    this.directions = Array.from({ length: n }, (_, i) => [Math.cos((i * 2 * Math.PI) / n), Math.sin((i * 2 * Math.PI) / n)] as const);
  }

  /** The share of sunlight that reaches the ground point (x, z) at height `h`: 1 in the open, `shadowFloor` in full shadow. */
  public sun(x: number, z: number, h: number): number {
    const c = TERRAIN_LIGHT_CONFIG;
    if (h < c.seaFloor) return 1;
    const rise = SUN.y / SUN_REACH;
    let cover = -1;
    let step = c.firstStep;
    for (let d = step; h + d * rise < this.highest + 1; d += step) {
      const over = groundAt(this.map, x + (SUN.x / SUN_REACH) * d, z + (SUN.z / SUN_REACH) * d) - (h + d * rise);
      cover = Math.max(cover, over / (c.edge + c.edgeGrowth * d));
      if (cover >= 1) break;
      step *= c.stepGrowth;
    }
    const t = Math.min(1, Math.max(0, (cover + 1) / 2));
    return 1 - (1 - c.shadowFloor) * t * t * (3 - 2 * t);
  }

  /** The share of sky light at the ground point (x, z) at height `h`: 1 on open ground and summits, less in hollows and gorges. */
  public sky(x: number, z: number, h: number): number {
    const c = TERRAIN_LIGHT_CONFIG;
    if (h < c.seaFloor) return 1;
    let closed = 0;
    for (const [dx, dz] of this.directions) {
      let slope = 0;
      for (const d of c.skyDistances) slope = Math.max(slope, (groundAt(this.map, x + dx * d, z + dz * d) - h) / d);
      closed += slope / Math.sqrt(1 + slope * slope);
    }
    return 1 - (c.skyWeight * closed) / this.directions.length;
  }
}
