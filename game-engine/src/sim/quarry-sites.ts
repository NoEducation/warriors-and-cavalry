// Mine ground: irregular, nearly flat patches. Quarry ground lies on shelves at the foot of mountains and is the only
// place quarries may stand; iron ore (the same search in lowland mode with a smaller, rarer config, see
// `iron-sites.ts`) lies on flat coastal lowland and is the only place iron mines may.
import { QUARRY_GROWTH_CONFIG, QuarrySiteGrower, type HeightGrid, type QuarryCore, type SiteGrowthConfig } from './quarry-site-grower';
import { hash2 } from './rng';
import { TileCounts } from './tile-counts';
import { TileType } from './tiles';

export type { HeightGrid } from './quarry-site-grower';

/** Where sites go and how many; see `QUARRY_CONFIG` for what each value means. */
export interface SiteConfig {
  /** The tile type the site's tiles are marked with. */
  readonly ground: TileType;
  /** Where cores go: on shelves at the foot of mountains, or on flat low ground just inland of the beach. */
  readonly place: 'foothill' | 'lowland';
  /** Lowland only: the lowest and highest mean corner height a core may have. */
  readonly minLowlandHeight: number;
  readonly maxLowlandHeight: number;
  /** Lowland only: the fewest Sand or Water tiles the ring around a core must hold. */
  readonly minShoreTiles: number;
  /** Lowland only: how far above the core's mean height a ring tile may stand, so no slope rises right beside it. */
  readonly maxRingRise: number;
  readonly coreSize: number;
  readonly stride: number;
  readonly maxRange: number;
  readonly ringWidth: number;
  readonly minRockTiles: number;
  readonly mountainRise: number;
  readonly minSpacing: number;
  readonly maxSites: number;
  /** Least distance in tiles between this site's core and a core passed in `avoid` (along the larger axis). */
  readonly avoidSpacing: number;
  readonly keepTilt: number;
  readonly maxTiltRange: number;
  readonly seedSalt: number;
}

/** Quarry site tuning. Frozen so maps stay reproducible; tune by editing these values here. */
export const QUARRY_CONFIG: SiteConfig = Object.freeze({
  ground: TileType.Quarry,
  place: 'foothill',
  minLowlandHeight: 0,
  maxLowlandHeight: 0,
  minShoreTiles: 0,
  maxRingRise: 0,
  /** Side in tiles of a site's flat core; a 3 x 3 quarry fits anywhere on it. The site grows out from there. */
  coreSize: 4,
  /** Candidate cores are tested every this many tiles along each axis. */
  stride: 2,
  /** Largest corner height range under a candidate core; steeper ground would need a cliff cut to flatten. */
  maxRange: 2.2,
  /** How many tiles around the core are searched for mountain rock, and how many such rock tiles it needs. */
  ringWidth: 2,
  minRockTiles: 5,
  /** How far above the core's mean height a rock tile must stand to count as mountain. */
  mountainRise: 1.2,
  /** Least distance in tiles between the top-left corners of two cores (along the larger axis), and the most sites. */
  minSpacing: 34,
  maxSites: 14,
  avoidSpacing: 0,
  /** Share of the core's original tilt kept after flattening, and the largest height range it may keep. */
  keepTilt: 0.3,
  maxTiltRange: 0.5,
  /** Mixed into the map seed for the order in which candidates are taken. */
  seedSalt: 0x9a1e,
});

/** A quarry site: its core's top-left tile and every tile it covers, as tile indices (ty * width + tx). */
export interface QuarrySite {
  readonly tx: number;
  readonly ty: number;
  readonly tiles: readonly number[];
}

export class QuarrySites {
  private readonly grower: QuarrySiteGrower;

  /** Sites placed as `config` says and grown as `growth` says (quarry ground when left out). */
  public constructor(
    private readonly config: SiteConfig = QUARRY_CONFIG,
    growth: SiteGrowthConfig = QUARRY_GROWTH_CONFIG,
  ) {
    this.grower = new QuarrySiteGrower(growth);
  }

  /**
   * Picks sites (at the foot of mountains, or on coastal lowland, as the config's `place` says), flattens their cores and grows their outlines, changing the corner
   * heights in `grid`. `classify` gives the type a tile would have from the current heights; no core comes within
   * `avoidSpacing` of a site in `avoid`. Call once while generating, before classifying tiles, then pass the result
   * to `mark`.
   */
  public carve(
    grid: HeightGrid,
    seed: number,
    classify: (tx: number, ty: number) => TileType,
    avoid: readonly QuarrySite[] = [],
  ): QuarrySite[] {
    const c = this.config;
    const apart = (s: QuarrySite, tx: number, ty: number, d: number): boolean =>
      Math.max(Math.abs(s.tx - tx), Math.abs(s.ty - ty)) >= d;
    // The search changes no heights, so every tile's type is worked out once. Few spots have enough rock (or shore) round
    // them, so that count comes first.
    const types = new Uint8Array(grid.width * grid.height);
    for (let i = 0; i < types.length; i++) types[i] = classify(i % grid.width, Math.floor(i / grid.width));
    const typeAt = (tx: number, ty: number): TileType => types[ty * grid.width + tx] as TileType;
    const lowland = c.place === 'lowland';
    const near = new TileCounts(types, grid.width, lowland ? [TileType.Sand, TileType.Water] : [TileType.Rock]);
    const least = lowland ? c.minShoreTiles : c.minRockTiles;
    const side = c.coreSize + 2 * c.ringWidth;
    const candidates: { tx: number; ty: number; order: number }[] = [];
    for (let ty = c.ringWidth; ty + c.coreSize + c.ringWidth <= grid.height; ty += c.stride) {
      for (let tx = c.ringWidth; tx + c.coreSize + c.ringWidth <= grid.width; tx += c.stride) {
        if (near.within(tx - c.ringWidth, ty - c.ringWidth, side, side) < least) continue;
        const fits = lowland ? this.isLowland(grid, tx, ty, typeAt) : this.isFoothill(grid, tx, ty, typeAt);
        if (fits) candidates.push({ tx, ty, order: hash2((seed ^ c.seedSalt) | 0, tx, ty) });
      }
    }
    // Ties in the hash are broken by position, so the order never depends on the sort's stability.
    candidates.sort((a, b) => a.order - b.order || a.ty - b.ty || a.tx - b.tx);
    const sites: QuarrySite[] = [];
    for (const { tx, ty } of candidates) {
      if (sites.length >= c.maxSites) break;
      if (!sites.every((s) => apart(s, tx, ty, c.minSpacing))) continue;
      if (!avoid.every((s) => apart(s, tx, ty, c.avoidSpacing))) continue;
      const core: QuarryCore = { tx, ty, size: c.coreSize, plane: this.flatten(grid, tx, ty) };
      sites.push({ tx, ty, tiles: this.grower.grow(grid, core, seed, classify) });
    }
    return sites;
  }

  /** Sets every tile of each site in `tiles` to this config's ground. Call after classifying tiles. */
  public mark(tiles: Uint8Array, sites: readonly QuarrySite[]): void {
    for (const site of sites) for (const i of site.tiles) tiles[i] = this.config.ground;
  }

  /** All-grass block, gentle enough to flatten, with enough mountain rock in the ring around it. */
  private isFoothill(grid: HeightGrid, tx: number, ty: number, classify: (tx: number, ty: number) => TileType): boolean {
    const c = this.config;
    for (let y = ty; y < ty + c.coreSize; y++) {
      for (let x = tx; x < tx + c.coreSize; x++) if (classify(x, y) !== TileType.Grass) return false;
    }
    const { min, max, mean } = this.blockStats(grid, tx, ty);
    if (max - min > c.maxRange) return false;
    let rock = 0;
    for (let y = ty - c.ringWidth; y < ty + c.coreSize + c.ringWidth; y++) {
      for (let x = tx - c.ringWidth; x < tx + c.coreSize + c.ringWidth; x++) {
        if (classify(x, y) === TileType.Rock && this.tileMean(grid, x, y) >= mean + c.mountainRise) rock++;
      }
    }
    return rock >= c.minRockTiles;
  }

  /** All-grass block, gentle enough to flatten and low enough, with shore and no rock in the ring around it. */
  private isLowland(grid: HeightGrid, tx: number, ty: number, classify: (tx: number, ty: number) => TileType): boolean {
    const c = this.config;
    for (let y = ty; y < ty + c.coreSize; y++) {
      for (let x = tx; x < tx + c.coreSize; x++) if (classify(x, y) !== TileType.Grass) return false;
    }
    const { min, max, mean } = this.blockStats(grid, tx, ty);
    if (max - min > c.maxRange || mean < c.minLowlandHeight || mean > c.maxLowlandHeight) return false;
    let shore = 0;
    for (let y = ty - c.ringWidth; y < ty + c.coreSize + c.ringWidth; y++) {
      for (let x = tx - c.ringWidth; x < tx + c.coreSize + c.ringWidth; x++) {
        const type = classify(x, y);
        if (type === TileType.Rock || this.tileMean(grid, x, y) > mean + c.maxRingRise) return false;
        if (type === TileType.Sand || type === TileType.Water) shore++;
      }
    }
    return shore >= c.minShoreTiles;
  }

  /** Levels the core's corners to their mean height, keeping a little of their tilt; returns that plane. */
  private flatten(grid: HeightGrid, tx: number, ty: number): (cx: number, cy: number) => number {
    const c = this.config;
    const n = c.coreSize;
    const stride = grid.width + 1;
    const at = (x: number, y: number): number => grid.heights[(ty + y) * stride + tx + x];
    const { mean } = this.blockStats(grid, tx, ty);
    let gx = 0;
    let gy = 0;
    for (let i = 0; i <= n; i++) {
      gx += (at(n, i) - at(0, i)) / n;
      gy += (at(i, n) - at(i, 0)) / n;
    }
    gx = (gx / (n + 1)) * c.keepTilt;
    gy = (gy / (n + 1)) * c.keepTilt;
    // Limit the kept tilt so a quarry anywhere on the core stays well within the slope limit.
    const range = (Math.abs(gx) + Math.abs(gy)) * n;
    const scale = range > c.maxTiltRange ? c.maxTiltRange / range : 1;
    const plane = (cx: number, cy: number): number =>
      mean + scale * (gx * (cx - tx - n / 2) + gy * (cy - ty - n / 2));
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) grid.heights[(ty + y) * stride + tx + x] = plane(tx + x, ty + y);
    return plane;
  }

  /** Mean height of tile (x, y)'s four corners. */
  private tileMean(grid: HeightGrid, x: number, y: number): number {
    const s = grid.width + 1;
    const h = grid.heights;
    return (h[y * s + x] + h[y * s + x + 1] + h[(y + 1) * s + x] + h[(y + 1) * s + x + 1]) / 4;
  }

  private blockStats(grid: HeightGrid, tx: number, ty: number): { min: number; max: number; mean: number } {
    const n = this.config.coreSize;
    const stride = grid.width + 1;
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    for (let y = ty; y <= ty + n; y++) {
      for (let x = tx; x <= tx + n; x++) {
        const h = grid.heights[y * stride + x];
        min = Math.min(min, h);
        max = Math.max(max, h);
        sum += h;
      }
    }
    return { min, max, mean: sum / ((n + 1) * (n + 1)) };
  }
}
