// The measure of every walk's battlements on the castle: a breastwork along the edge and capped merlons, two to a
// tile's length, so a run of wall tiles reads as one even parapet and a tower top or keep roof matches it. The stones
// themselves are laid by `addRoughParapet`.
import type { Facing } from '../../sim/facing';
import type { BoxSpec } from './shape-parts';

/** Battlement sizes, in world units; frozen, tune by editing the source. */
export const BATTLEMENT_SIZES = Object.freeze({
  /** Thickness of the breastwork and merlons, in from the tile edge. */
  thickness: 0.16,
  /** Height of the breastwork above the walk; the merlons stand on it. */
  breastwork: 0.16,
  /** Height of a merlon above the breastwork, and of its cap stone on top. */
  merlonHeight: 0.3,
  cap: 0.05,
  /** Width of a merlon along the edge; two stand on each side, centred at a quarter and three quarters along. */
  merlonWidth: 0.28,
  /** How far a cap stone stands out past its merlon, along the edge and toward the walk. */
  overhang: 0.03,
});

/** Every side of a tile, for a piece with battlements all round (a lone wall, a placement ghost). */
export const ALL_SIDES: readonly Facing[] = Object.freeze(['north', 'east', 'south', 'west']);

/** A rectangle on the ground plane, in model units: where a walk with battlements round it lies. */
export interface WalkArea {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

/**
 * A box along `side` of `area`: `from..to` along the edge (west to east on the north and south sides, north to south on
 * the others), from the edge to `inner` in from it, and from `y0` to `y1`.
 */
export function edgeBox(area: WalkArea, side: Facing, from: number, to: number, inner: number, y0: number, y1: number): BoxSpec {
  const { x0, z0, x1, z1 } = area;
  if (side === 'north') return { x0: from, x1: to, z0, z1: z0 + inner, y0, y1 };
  if (side === 'south') return { x0: from, x1: to, z0: z1 - inner, z1, y0, y1 };
  if (side === 'west') return { x0, x1: x0 + inner, z0: from, z1: to, y0, y1 };
  return { x0: x1 - inner, x1, z0: from, z1: to, y0, y1 };
}

/**
 * The centres of the merlons along an edge from `from` to `to`: two to every tile's length, evenly spaced, so a wall
 * piece gets them at a quarter and three quarters along, and a tower or keep roof gets the same rhythm.
 */
export function merlonCentres(from: number, to: number): number[] {
  const count = Math.max(2, Math.round((to - from) * 2));
  const step = (to - from) / count;
  return Array.from({ length: count }, (_, i) => from + (i + 0.5) * step);
}
