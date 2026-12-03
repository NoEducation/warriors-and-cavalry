// Sizes and parts shared by the stone castle pieces: walls, gates, towers and the keep.
import type { Facing } from '../../sim/Facing';
import type { ShapeBuilder } from './ShapeBuilder';
import { type BoxSpec, FOUNDATION_DEPTH, FOUNDATION_LIFT, SHAPE_COLORS } from './shapeParts';

/** Wall and gate sizes, in world units; pieces fill their whole tile so neighbours join into one wall. */
export const WALL_SIZES = {
  /** Top of the wall walk. */
  walkHeight: 1.2,
  /** Merlons sit on the walk and rise this far; chunky enough to read at the default camera distance. */
  merlonHeight: 0.45,
  /** Side of the square merlon on each corner of a wall tile; neighbours' corner merlons join into 0.6-wide ones. */
  merlonSize: 0.3,
  /** Width of a gate's opening across its passage. */
  openingWidth: 0.56,
  /** Height of a gate's opening above the floor. */
  openingHeight: 1,
  /** Size of the corner blocks that round off the top of a gate's opening into an arch. */
  archStep: 0.12,
} as const;

/** The foundation of a castle piece filling `x0..x1`, `z0..z1`, from `FOUNDATION_DEPTH` below the floor. */
export function castleFoundation(x0: number, z0: number, x1: number, z1: number): BoxSpec {
  return { x0, z0, x1, z1, y0: -FOUNDATION_DEPTH, y1: FOUNDATION_LIFT };
}

/** Square merlons of side `size` in the four corners of `x0..x1`, `z0..z1`, standing from `y0` to `y1`. */
export function cornerMerlons(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  size: number,
  y0: number,
  y1: number,
): BoxSpec[] {
  const merlons: BoxSpec[] = [];
  for (const [mx, mz] of [
    [x0, z0],
    [x1 - size, z0],
    [x0, z1 - size],
    [x1 - size, z1 - size],
  ]) {
    merlons.push({ x0: mx, z0: mz, x1: mx + size, z1: mz + size, y0, y1 });
  }
  return merlons;
}

/**
 * Merlons of side `size` all round the edge of `x0..x1`, `z0..z1`, standing from `y0` to `y1`, one in every corner and
 * spaced a merlon's width apart between them.
 */
export function edgeMerlons(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  size: number,
  y0: number,
  y1: number,
): BoxSpec[] {
  const merlons: BoxSpec[] = [];
  const along = (from: number, to: number): number[] => {
    const count = Math.max(1, Math.floor((to - from - size) / (2 * size)));
    const step = (to - from - size) / count;
    return Array.from({ length: count + 1 }, (_, i) => from + i * step);
  };
  for (const x of along(x0, x1)) {
    for (const z of [z0, z1 - size]) merlons.push({ x0: x, x1: x + size, z0: z, z1: z + size, y0, y1 });
  }
  for (const z of along(z0, z1).slice(1, -1)) {
    for (const x of [x0, x1 - size]) merlons.push({ x0: x, x1: x + size, z0: z, z1: z + size, y0, y1 });
  }
  return merlons;
}

/** Adds a flagpole standing on y = `y0` at (x, z), `height` tall, with a red banner flying towards +x from its top. */
export function addBanner(shape: ShapeBuilder, x: number, z: number, y0: number, height: number): void {
  const pole = 0.03;
  const top = y0 + height;
  shape.addBox({ x0: x - pole, x1: x + pole, z0: z - pole, z1: z + pole, y0, y1: top }, SHAPE_COLORS.darkTimber);
  shape.addBox({ x0: x + pole, x1: x + 0.42, z0: z - 0.025, z1: z + 0.025, y0: top - 0.32, y1: top - 0.04 }, SHAPE_COLORS.banner);
}

/**
 * How far a Wall or Gate reaches past each side of its tile to meet a castle piece that stands back from its own
 * footprint edge (a Tower); a side left out reaches nowhere.
 */
export type WallJoins = Readonly<Partial<Record<Facing, number>>>;

/** Top of the dark plinth course of a join, matching the Wall's. */
const JOIN_PLINTH_TOP = 0.3;

/**
 * Adds a block of wall from each side of the tile `joins` names out by its reach, as tall as the wall walk, standing on
 * a dark plinth from the foundation's bottom: it closes the strip of ground between a wall and a Tower.
 */
export function addJoins(shape: ShapeBuilder, joins: WallJoins): void {
  const reach = (side: Facing): number => joins[side] ?? 0;
  const boxes: Array<Omit<BoxSpec, 'y0' | 'y1'>> = [];
  if (reach('north') > 0) boxes.push({ x0: 0, x1: 1, z0: -reach('north'), z1: 0 });
  if (reach('south') > 0) boxes.push({ x0: 0, x1: 1, z0: 1, z1: 1 + reach('south') });
  if (reach('west') > 0) boxes.push({ x0: -reach('west'), x1: 0, z0: 0, z1: 1 });
  if (reach('east') > 0) boxes.push({ x0: 1, x1: 1 + reach('east'), z0: 0, z1: 1 });
  for (const box of boxes) {
    shape.addBox({ ...box, y0: -FOUNDATION_DEPTH, y1: JOIN_PLINTH_TOP }, SHAPE_COLORS.darkStone);
    shape.addBox({ ...box, y0: JOIN_PLINTH_TOP, y1: WALL_SIZES.walkHeight }, SHAPE_COLORS.stone);
  }
}
