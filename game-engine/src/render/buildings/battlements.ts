// The battlements of every walk on the castle: a breastwork along the edge and capped merlons, two to a tile's length,
// so a run of wall tiles reads as one even crenellated parapet and a tower top or keep roof matches it. All of it stays
// inside the walk's area.
import type { Facing } from '../../sim/facing';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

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

/** The unit tile: the walk of one wall piece. */
const TILE: WalkArea = Object.freeze({ x0: 0, z0: 0, x1: 1, z1: 1 });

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

/**
 * Adds battlements on each of `sides` of the walk `area`, at height `walk`: a breastwork along the edge and capped
 * merlons on it. The one look of every wall walk, tower top and keep roof.
 */
export function addParapet(shape: ShapeBuilder, area: WalkArea, sides: readonly Facing[], walk: number): void {
  const { thickness: t, breastwork, merlonHeight, cap, merlonWidth: w, overhang: o } = BATTLEMENT_SIZES;
  const breastTop = walk + breastwork;
  const merlonTop = breastTop + merlonHeight;
  for (const side of sides) {
    const across = side === 'north' || side === 'south';
    const [from, to] = across ? [area.x0, area.x1] : [area.z0, area.z1];
    shape.addBox(edgeBox(area, side, from, to, t, walk, breastTop), SHAPE_COLORS.stone);
    for (const centre of merlonCentres(from, to)) {
      const [a, b] = [centre - w / 2, centre + w / 2];
      shape.addBox(edgeBox(area, side, a, b, t, breastTop, merlonTop), SHAPE_COLORS.stone);
      shape.addBox(edgeBox(area, side, a - o, b + o, t + o, merlonTop, merlonTop + cap), SHAPE_COLORS.darkStone);
    }
  }
}

/** Adds battlements on each of `sides` of a wall tile whose walk is at `walk`. */
export function addBattlements(shape: ShapeBuilder, sides: readonly Facing[], walk: number): void {
  addParapet(shape, TILE, sides, walk);
}
