// Turns the rolling height of the hill noise into even ground: a gentle beach, a nearly flat plain, and mountains that
// rise from it only where the noise is already high.

/** Relief tuning, in world units. Frozen so maps stay reproducible. */
export const EVEN_GROUND_CONFIG = Object.freeze({
  /** Up to this noise height the seabed and the beach keep their own shape. */
  beachTop: 0.6,
  /** The most the plain rises above the beach, however high the noise is. */
  plainRise: 0.7,
  /** Noise height where mountains leave the plain, and where they reach their full height. */
  footHeight: 4.4,
  fullHeight: 6.8,
});

/** The ground height for noise height `hill`: never falls as `hill` rises. Pure; call once per terrain corner. */
export function evenGround(hill: number): number {
  const c = EVEN_GROUND_CONFIG;
  if (hill <= c.beachTop) return hill;
  const above = hill - c.beachTop;
  const plain = c.beachTop + (c.plainRise * above) / (above + c.plainRise);
  const t = Math.min(1, Math.max(0, (hill - c.footHeight) / (c.fullHeight - c.footHeight)));
  return plain + (hill - plain) * t * t * (3 - 2 * t);
}

/** The noise height whose even ground is `height`: undoes `evenGround`, to within a thousandth. Pure. */
export function unevenGround(height: number): number {
  const c = EVEN_GROUND_CONFIG;
  if (height <= c.beachTop || height >= c.fullHeight) return height;
  let low: number = c.beachTop;
  let high: number = c.fullHeight;
  while (high - low > 0.001) {
    const middle = (low + high) / 2;
    if (evenGround(middle) < height) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
