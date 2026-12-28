// Sizes and parts shared by the stone castle pieces: walls, gates, towers and the keep.
import type { Facing } from '../../sim/facing';
import { STAND_HEIGHTS } from '../../sim/stand-height';
import { addMasonry } from './rough-masonry';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, FOUNDATION_DEPTH, SHAPE_COLORS } from './shape-parts';

/** Wall and gate sizes, in world units; pieces fill their whole tile so neighbours join into one wall. */
export const WALL_SIZES = {
  /** Top of the wall walk: where walkers stand, defined with the simulation's other standing heights. */
  walkHeight: STAND_HEIGHTS.wallWalk,
  /** Width of a gate's opening across its passage. */
  openingWidth: 0.56,
  /** Height of a gate's opening above the floor. */
  openingHeight: 1,
} as const;

/** The foundation of a castle piece filling `x0..x1`, `z0..z1`, from `FOUNDATION_DEPTH` below the floor up to it. */
export function castleFoundation(x0: number, z0: number, x1: number, z1: number): BoxSpec {
  return { x0, z0, x1, z1, y0: -FOUNDATION_DEPTH, y1: 0 };
}

/**
 * How far a Wall or Gate reaches past each side of its tile to meet a castle piece that stands back from its own
 * footprint edge (a Tower); a side left out reaches nowhere.
 */
export type WallJoins = Readonly<Partial<Record<Facing, number>>>;

/** How the stones of walls and their joins are laid: they stand `proud` out of a core set back by as much. */
export const WALL_STONES = { courseHeight: 0.28, stoneLength: 0.48, proud: 0.05 } as const;
const JOIN_SALT = 0x6b7;

/**
 * Adds a block of wall from each side of the tile `joins` names out by its reach, `height` tall (the wall's walk when left out), from the
 * foundation's bottom: it closes the strip of ground between a wall and a Tower. `size` is the piece's tiles along a side.
 */
export function addJoins(shape: ShapeBuilder, joins: WallJoins, size = 1, height: number = WALL_SIZES.walkHeight): void {
  const reach = (side: Facing): number => joins[side] ?? 0;
  const p = WALL_STONES.proud;
  const add = (box: Omit<BoxSpec, 'y0' | 'y1'>, faces: readonly Facing[]): void => {
    shape.addBox({ ...box, y0: -FOUNDATION_DEPTH, y1: height - 0.04 }, SHAPE_COLORS.mortar);
    addMasonry(shape, { ...box, y0: 0, y1: height }, { ...WALL_STONES, salt: JOIN_SALT, faces, mortar: false });
    // The walk's paving goes on over it, as wide as the wall's.
    const paving = faces.includes('north') ? { ...box, z0: 0, z1: size } : { ...box, x0: 0, x1: size };
    shape.addBox({ ...paving, y0: height - 0.04, y1: height }, SHAPE_COLORS.dressedStone, SHAPE_COLORS.stone);
  };
  if (reach('north') > 0) add({ x0: p, x1: size - p, z0: -reach('north'), z1: 0 }, ['east', 'west']);
  if (reach('south') > 0) add({ x0: p, x1: size - p, z0: size, z1: size + reach('south') }, ['east', 'west']);
  if (reach('west') > 0) add({ x0: -reach('west'), x1: 0, z0: p, z1: size - p }, ['north', 'south']);
  if (reach('east') > 0) add({ x0: size, x1: size + reach('east'), z0: p, z1: size - p }, ['north', 'south']);
}
