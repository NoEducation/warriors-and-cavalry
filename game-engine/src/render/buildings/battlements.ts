// The battlements on the open sides of a wall walk: a breastwork along the edge and capped merlons spaced so that a
// run of wall tiles reads as one even crenellated parapet. All of it stays inside the tile.
import type { Facing } from '../../sim/Facing';
import type { ShapeBuilder } from './ShapeBuilder';
import { type BoxSpec, SHAPE_COLORS } from './shapeParts';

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

/**
 * A box along `side` of the unit tile: `from..to` along the edge (west to east on the north and south sides, north to
 * south on the others), from the edge to `inner` in from it, and from `y0` to `y1`.
 */
function edgeBox(side: Facing, from: number, to: number, inner: number, y0: number, y1: number): BoxSpec {
  if (side === 'north') return { x0: from, x1: to, z0: 0, z1: inner, y0, y1 };
  if (side === 'south') return { x0: from, x1: to, z0: 1 - inner, z1: 1, y0, y1 };
  if (side === 'west') return { x0: 0, x1: inner, z0: from, z1: to, y0, y1 };
  return { x0: 1 - inner, x1: 1, z0: from, z1: to, y0, y1 };
}

/** Adds battlements on each of `sides` of a unit tile whose walk is at `walk`. */
export function addBattlements(shape: ShapeBuilder, sides: readonly Facing[], walk: number): void {
  const { thickness: t, breastwork, merlonHeight, cap, merlonWidth: w, overhang: o } = BATTLEMENT_SIZES;
  const breastTop = walk + breastwork;
  const merlonTop = breastTop + merlonHeight;
  for (const side of sides) {
    shape.addBox(edgeBox(side, 0, 1, t, walk, breastTop), SHAPE_COLORS.stone);
    for (const centre of [0.25, 0.75]) {
      const [a, b] = [centre - w / 2, centre + w / 2];
      shape.addBox(edgeBox(side, a, b, t, breastTop, merlonTop), SHAPE_COLORS.stone);
      shape.addBox(edgeBox(side, a - o, b + o, t + o, merlonTop, merlonTop + cap), SHAPE_COLORS.darkStone);
    }
  }
}
