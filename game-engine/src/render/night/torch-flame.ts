// When each torch burns and how its flame moves: every torch catches and goes out at its own moment of the twilight.

/** Frozen; tune by editing the source. */
export const TORCH_FLAME_CONFIG = Object.freeze({
  /** The darkness at which the first and the last torch catch at dusk (and go out again at dawn). */
  first: 0.15,
  last: 0.75,
  /** How much more darkness it takes a flame to grow to its full size. */
  growth: 0.06,
  /** How far a flame's light drops and rises as it flickers. */
  flicker: 0.16,
});

/** A lasting number in [0, 1) for torch `index` of building `id`: its moment and its rhythm. */
export function torchChance(id: number, index: number): number {
  const mixed = Math.imul(id * 31 + index + 1, 0x9e3779b1) >>> 0;
  return (Math.imul(mixed ^ (mixed >>> 15), 0x85ebca6b) >>> 0) / 0x100000000;
}

/** How far the torch with `chance` has caught in `darkness`: 0 out, 1 burning. */
export function torchLit(darkness: number, chance: number): number {
  const c = TORCH_FLAME_CONFIG;
  const from = c.first + (c.last - c.first) * chance;
  return Math.min(1, Math.max(0, (darkness - from) / c.growth));
}

/** The flicker of the flame with `chance` at `seconds`: around 1. */
export function flicker(seconds: number, chance: number): number {
  const t = seconds + chance * 100;
  const wave = 0.5 * Math.sin(t * 7.3) + 0.3 * Math.sin(t * 13.1 + chance * 9) + 0.2 * Math.sin(t * 23.7);
  return 1 + TORCH_FLAME_CONFIG.flicker * wave;
}
