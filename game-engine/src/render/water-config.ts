// Tuning of the sea, in world units, seconds and sRGB hex colours. Frozen; tune by editing the source.

export const WATER_CONFIG = Object.freeze({
  /** Depth range stored in the sea texture: from this far above the sea (negative) to this far below it. */
  landDepth: -1.5,
  maxDepth: 6,
  /** Farthest distance from the shore stored in it. */
  maxShore: 12,
  /** A cold northern sea: green glass over the sand, then teal, then deep blue. */
  shallowColor: 0x4f8078,
  midColor: 0x1f4a58,
  deepColor: 0x0e2838,
  foamColor: 0xc9cdc6,
  /** The open ocean around the island, reached through a wide, wobbling band around the map edge. */
  openSeaColor: 0x0d2a42,
  /** Where that band starts inside the map edge and where it ends outside it, and how far noise moves it. */
  openSeaBlend: Object.freeze([-45, 90]) as readonly [number, number],
  openSeaWobble: 30,
  /** How far the open sea reaches past every map edge: beyond the camera's far plane, so it never ends. */
  openSeaMargin: 1500,
  /** The sky the waves mirror, low over the horizon and overhead, and the light of the sun on them. */
  skyLow: 0x9a9286,
  skyHigh: 0x5d7386,
  sunGlint: 0xffd9a0,
  /** Longest frame step the waves advance by, so a stalled tab does not jump them. */
  maxStep: 0.1,
});
