// Where grass grows thick and where the soil shows: small worn patches shared by the ground's colour and the tufts on it.
import { fbm2 } from '../../sim/noise';

/** Patch tuning: noise frequency per tile, and the noise values where grass starts to thin and where it is gone. */
export const GRASS_COVER_CONFIG = Object.freeze({ scale: 1 / 5.5, octaves: 3, thin: 0.62, bare: 0.74, salt: 0x6a55 });

/** How much of the ground at (x, y) grass covers on the map of `seed`: 1 for thick grass, 0 for bare soil. Pure. */
export function grassCover(seed: number, x: number, y: number): number {
  const c = GRASS_COVER_CONFIG;
  const t = Math.min(1, Math.max(0, (fbm2((seed ^ c.salt) | 0, x * c.scale, y * c.scale, c.octaves) - c.thin) / (c.bare - c.thin)));
  return 1 - t * t * (3 - 2 * t);
}
