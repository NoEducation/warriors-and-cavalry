// The kinds of wall: a thin one that only divides, and three steps of castle wall with a walk for soldiers on top.
import { ObjectKind } from './object-kind';

/** A kind of wall. */
export type WallKind = typeof ObjectKind.ThinWall | typeof ObjectKind.LowWall | typeof ObjectKind.Wall | typeof ObjectKind.GreatWall;

/** The walls soldiers stand on, from the lowest to the best. */
export const WALK_WALLS: readonly WallKind[] = Object.freeze([ObjectKind.LowWall, ObjectKind.Wall, ObjectKind.GreatWall]);

/** Every kind of wall. */
export const WALL_KINDS: readonly WallKind[] = Object.freeze([ObjectKind.ThinWall, ...WALK_WALLS]);

/** True for every kind of wall. */
export function isWall(kind: ObjectKind | undefined): kind is WallKind {
  return (WALL_KINDS as readonly (ObjectKind | undefined)[]).includes(kind);
}

/** True for a wall soldiers can stand on. */
export function hasWallWalk(kind: ObjectKind | undefined): kind is WallKind {
  return (WALK_WALLS as readonly (ObjectKind | undefined)[]).includes(kind);
}

/** True when a wall of kind `from` can be raised to one of kind `to`: a better wall with a walk. */
export function canRaiseWall(from: ObjectKind, to: ObjectKind): boolean {
  return hasWallWalk(from) && hasWallWalk(to) && WALK_WALLS.indexOf(from) < WALK_WALLS.indexOf(to);
}

/** The best wall with a walk of those `canBuild` allows; the low wall is always allowed. */
export function bestWall(canBuild: (kind: ObjectKind) => boolean): WallKind {
  return WALK_WALLS.findLast(canBuild) ?? ObjectKind.LowWall;
}
