// Iron ore sites: the same foothill shelves as quarry ground, but smaller, fewer and further apart.
import type { SiteGrowthConfig } from './quarry-site-grower';
import { QUARRY_GROWTH_CONFIG } from './quarry-site-grower';
import { QUARRY_CONFIG, type SiteConfig } from './quarry-sites';
import { TileType } from './tiles';

/** Iron site tuning. Frozen so maps stay reproducible; tune by editing these values here. */
export const IRON_SITE_CONFIG: SiteConfig = Object.freeze({
  ...QUARRY_CONFIG,
  ground: TileType.IronOre,
  /** A 3 x 3 core: a 2 x 2 iron mine fits anywhere on it. */
  coreSize: 3,
  maxRange: 1.8,
  minRockTiles: 4,
  /** Rarer than quarry ground: fewer sites, further apart. */
  minSpacing: 48,
  maxSites: 6,
  /** Cores keep this far from quarry cores, so iron ore never touches quarry ground. */
  avoidSpacing: 14,
  maxTiltRange: 0.4,
  seedSalt: 0x1e05,
});

/** Iron sites grow at most one tile out from their core. */
export const IRON_GROWTH_CONFIG: SiteGrowthConfig = Object.freeze({
  ...QUARRY_GROWTH_CONFIG,
  growRadius: 1,
  seedSalt: 0x7f3c,
});
