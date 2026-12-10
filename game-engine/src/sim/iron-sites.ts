// Iron ore sites: rare patches of flat coastal lowland, just inland of the beach, big enough to spot.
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
  maxRingRise: 0.5,
  /** Wide enough to cover the grown edge (growth 2) and the ground just past it. */
  ringWidth: 4,
  /** A 5 x 5 core, so a site is easy to find on the map; a 2 x 2 iron mine fits anywhere on it. */
  coreSize: 5,
  /** Lowland cores are nearly level: flattening a steeper block would cut a rocky bank into the slope above it. */
  maxRange: 0.45,
  minRockTiles: 4,
  /** Rarer than quarry ground: fewer sites, further apart. */
  minSpacing: 48,
  maxSites: 6,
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
