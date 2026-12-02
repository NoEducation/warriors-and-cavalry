// Tuning of the home areas: their size, the clear core and how start spots are picked.

/** Frozen so maps stay reproducible; tune by editing these values here. */
export const HOME_AREA_CONFIG = Object.freeze({
  /** Radius of a home area in tiles. */
  radius: 24,
  /** Radius of the core kept clear of trees and animals, where the opening buildings go. */
  coreRadius: 8,
  /** Candidate start spots lie on multiples of this many tiles. */
  gridStep: 8,
  /** Most player slots a map gets. */
  maxSlots: 4,
  /** Least distance between two start spots, in tiles. */
  minSpacing: 160,
  /** Least share (percent) of an area's tiles that must be land; tried in this order until a spot qualifies. */
  landSharesPercent: Object.freeze([70, 50, 30] as const),
  /** Largest corner height range over a core; at most the 3 x 3 slope limit, so every opening building fits. */
  coreMaxRange: 0.9,
  /** Seeded jitter (tiles) added to the distance from the map centre when choosing slot 0. */
  centreJitter: 64,
  /** Mixed into the map seed for the jitter. */
  seedSalt: 0x40e3,
});
