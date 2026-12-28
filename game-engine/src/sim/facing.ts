// Which way a turnable building faces: a Gate's passage, the side Stairs climb toward, a Tower's door.
import { isGate, OBJECT_KINDS, ObjectKind } from './object-kind';
import { hasWallWalk, WALL_KINDS } from './wall-kind';
import { isTower, TOWER_KINDS } from './tower-kind';

/** The four compass sides, clockwise from north (north is -y, east is +x). */
export const FACINGS = ['north', 'east', 'south', 'west'] as const;

/** Which way a turnable building faces. */
export type Facing = (typeof FACINGS)[number];

/** The object kind standing on tile (x, y), if any. */
export type KindAt = (x: number, y: number) => ObjectKind | undefined;

/** Kinds that carry a facing. */
const TURNABLE: readonly ObjectKind[] = [ObjectKind.Gate, ObjectKind.GreatGate, ObjectKind.Stairs, ...TOWER_KINDS];
/** Kinds that make up a castle wall line; a gate next to one of them is turned to pass through the line. */
const WALL_LINE_KINDS: readonly ObjectKind[] = [...WALL_KINDS, ObjectKind.Gate, ObjectKind.GreatGate, ...TOWER_KINDS];
/** The sides stairs look at for their wall, in this order, with the neighbour tile each side means. */
const STAIRS_SIDES: ReadonlyArray<readonly [Facing, number, number]> = [
  ['north', 0, -1],
  ['west', -1, 0],
  ['east', 1, 0],
  ['south', 0, 1],
];

/** True when buildings of `kind` carry a facing the player can choose. */
export function isTurnable(kind: ObjectKind): boolean {
  return TURNABLE.includes(kind);
}

/** True when `value` is one of the four facings; use to validate commands. */
export function isFacing(value: unknown): value is Facing {
  return typeof value === 'string' && (FACINGS as readonly string[]).includes(value);
}

/** `facing` turned a quarter `steps` times clockwise (negative: anticlockwise). */
export function turnFacing(facing: Facing, steps: number): Facing {
  const n = FACINGS.length;
  return FACINGS[(((FACINGS.indexOf(facing) + steps) % n) + n) % n];
}

/** True for north and south: a Gate facing one of them passes north–south. */
export function facesNorthSouth(facing: Facing): boolean {
  return facing === 'north' || facing === 'south';
}

/**
 * The facing a building of `kind` at (tx, ty) gets when the player chooses none: a Gate passes north–south (north)
 * when a wall piece stands west or east of it, else east–west (east); Stairs climb toward the first side, of north,
 * west, east and south, with a wall that has a walk or a Tower (north with none); anything else faces south.
 */
export function autoFacing(kind: ObjectKind, tx: number, ty: number, kindAt: KindAt): Facing {
  if (isGate(kind)) {
    const { width, height } = OBJECT_KINDS[kind];
    let besideWall = false;
    for (let y = ty; y < ty + height; y++) {
      for (const x of [tx - 1, tx + width]) {
        const neighbour = kindAt(x, y);
        if (neighbour !== undefined && WALL_LINE_KINDS.includes(neighbour)) besideWall = true;
      }
    }
    return besideWall ? 'north' : 'east';
  }
  if (kind === ObjectKind.Stairs) {
    for (const [facing, dx, dy] of STAIRS_SIDES) {
      const neighbour = kindAt(tx + dx, ty + dy);
      if (hasWallWalk(neighbour) || isTower(neighbour)) return facing;
    }
    return 'north';
  }
  return 'south';
}
