// Building blocks shared by the building shapes: colours, sizes and simple geometries in building-local coordinates.
import * as THREE from 'three';

/** Gap left between a building and the edge of its footprint, in world units. */
export const FOOTPRINT_MARGIN = 0.15;
/** The foundation reaches this far below the floor so buildings never float on the steepest allowed ground. */
export const FOUNDATION_DEPTH = 1.5;
/** The foundation shows this far above the floor. */
export const FOUNDATION_LIFT = 0.1;

export const SHAPE_COLORS = {
  // Weathered, sooty materials: grey-brown timber, rotting thatch, cold stone, dirty plaster.
  foundation: 0x57534b,
  timber: 0x6b5236,
  darkTimber: 0x57422e,
  straw: 0x8f7c48,
  stone: 0x7b7973,
  darkStone: 0x56554f,
  /** Freshly cut quarry stone: warmer and lighter than the grey Rock terrain it is dug from. */
  cutStone: 0xaa9c7e,
  darkCutStone: 0x8c7d62,
  bareEarth: 0x5a432d,
  hutRoof: 0x372b20,
  logs: 0x553b23,
  cropGold: 0xa8842c,
  door: 0x3a281a,
  windowDark: 0x1a1612,
  banner: 0x7e1f1b,
  rope: 0x8e7a55,
  /** Weathered canvas and sacking. */
  linen: 0xcbb68c,
  /** Iron ore: near-black rock with rusty streaks. */
  ore: 0x2c2a2d,
  rustOre: 0x5c3826,
  /** The weathered outside of an ore crag. */
  oreRock: 0x46423f,
  /** Worked iron and steel: anvils, plate on a stand. */
  steel: 0x8f969c,
  darkSteel: 0x4d5357,
  /** The forge's glowing coals. */
  ember: 0xd2581e,
  /** Rough 12th-13th century materials: rubble stone in dark mortar, greyed oak, clay daub on wattle, rotting straw. */
  rubble: 0x7d7a70,
  mortar: 0x37342e,
  /** Trodden yard mud, and wrought iron gone dull. */
  mud: 0x4a4031,
  iron: 0x35322e,
  /** Squared stones round openings and on corners. */
  dressedStone: 0x8d8778,
  oldWood: 0x72634e,
  oldBoard: 0x5f5444,
  daub: 0xb5a585,
  dampDaub: 0x806f54,
  wattle: 0x6d573a,
  oldThatch: 0x7a6c48,
  rottenThatch: 0x57513a,
  ridgeStraw: 0x675a3b,
} as const;

/** An axis-aligned box in a building's local coordinates. */
export interface BoxSpec {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly y0: number;
  readonly y1: number;
}

/** A new box geometry filling `spec`. */
export function boxGeometry(spec: BoxSpec): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(spec.x1 - spec.x0, spec.y1 - spec.y0, spec.z1 - spec.z0);
  return geometry.translate((spec.x0 + spec.x1) / 2, (spec.y0 + spec.y1) / 2, (spec.z0 + spec.z1) / 2);
}
