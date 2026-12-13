// Iron ore sites: patches of flat coastal lowland, just inland of the beach.
import type { SiteGrowthConfig } from './quarry-site-grower';
import { QUARRY_GROWTH_CONFIG } from './quarry-site-grower';
import { QUARRY_CONFIG, type SiteConfig } from './quarry-sites';
import { TileType } from './tiles';

/** Iron site tuning. Frozen so maps stay reproducible; tune by editing these values here. */
export const IRON_SITE_CONFIG: SiteConfig = Object.freeze({
  ...QUARRY_CONFIG,
  ground: TileType.IronOre,
  place: 'lowland',
  /** The strip just inland of the beach: low cores with shore close by. */
  /** Above the sand band (sea level 0 + sand band 0.5, see `MAPGEN_CONFIG`) with a margin, so flattened ore never sits at beach height. */
  minLowlandHeight: 0.6,
  maxLowlandHeight: 1.6,
  minShoreTiles: 3,
  /** No rock within reach of the furthest grown tile (growth radius 2 plus a 2-tile margin). */
  ringWidth: 4,
  /** A 4 x 4 core: room for two 2 x 2 iron mines. */
  coreSize: 4,
  /** Lowland cores are nearly level: flattening a steeper block would cut a rocky bank into the slope above it. */
  maxRange: 0.45,
  minRockTiles: 4,
  /** Rarer than quarry ground: fewer sites, further apart. */
  minSpacing: 38,
  maxSites: 10,
  /** Cores keep this far from quarry cores, so iron ore never touches quarry ground. */
  avoidSpacing: 14,
  maxTiltRange: 0.4,
  seedSalt: 0x1e05,
});

/** Iron sites grow at most two tiles out from their core. */
export const IRON_GROWTH_CONFIG: SiteGrowthConfig = Object.freeze({
  ...QUARRY_GROWTH_CONFIG,
  growRadius: 2,
  /** Lowland ore grows only over nearly level ground, so carving never cuts a bank into a slope. */
  maxDrop: 0.4,
  maxRise: 0.25,
  seedSalt: 0x7f3c,
});
