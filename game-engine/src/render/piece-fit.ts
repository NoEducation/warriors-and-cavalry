// How a castle piece is shaped to what stands beside it: where a wall steps down to a lower one, how high stairs climb,
// and where a thin wall runs.
import type { Facing } from '../sim/facing';
import type { MapObject } from '../sim/map-object';
import { isGate, OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { walkLift } from '../sim/stand-height';
import { hasWallWalk, isWall } from '../sim/wall-kind';
import type { World } from '../sim/world';
import { FOOTPRINT_MARGIN } from './buildings/shape-parts';
import { ROUND_TOWER_ARM_GAP } from './buildings/round-tower-shape';
import { TOWER_WALL_GAP } from './buildings/tower-shape';
import { isTower } from '../sim/tower-kind';

/** One run of a thin wall from the middle of its tile: toward tile (`dx`, `dy`) beside it, and how far past the edge between them. */
export interface WallArm {
  readonly dx: number;
  readonly dy: number;
  readonly reach: number;
}

/** What a piece's neighbours change in its model; every part may be left out. */
export interface PieceFit {
  /** The sides on which a wall stands above a lower one: bare stone without battlements. */
  readonly steps?: readonly Facing[];
  /** The height Stairs climb to; the wall's when left out. */
  readonly rise?: number;
  /** The runs of a thin wall; straight across, west to east, when left out. */
  readonly arms?: readonly WallArm[];
}

/** Each side of a tile with the neighbour tile it means. */
const SIDES: ReadonlyArray<readonly [Facing, number, number]> = [['north', 0, -1], ['east', 1, 0], ['south', 0, 1], ['west', -1, 0]];
const CORNERS: ReadonlyArray<readonly [number, number]> = [[1, -1], [1, 1], [-1, 1], [-1, -1]];

/** Kinds shaped to their neighbours beyond their joins and battlements, so remade when one changes. */
export function isFitted(kind: ObjectKind): boolean {
  return isWall(kind) || kind === ObjectKind.Stairs;
}

/** How `object` fits its neighbours in `world`; {} for kinds that do not. Call when its mesh is made. */
export function pieceFit(world: World, object: MapObject): PieceFit {
  const { kind, tx, ty } = object;
  const kindAt = (dx: number, dy: number): ObjectKind | undefined => world.objectAt(tx + dx, ty + dy)?.kind;
  if (kind === ObjectKind.ThinWall) {
    const arms = thinArms(kindAt);
    return arms.length > 0 ? { arms } : {};
  }
  if (kind === ObjectKind.Stairs) {
    const [, dx, dy] = SIDES.find(([side]) => side === (object.facing ?? 'north'))!;
    const wall = kindAt(dx, dy);
    return hasWallWalk(wall) && wall !== ObjectKind.Wall ? { rise: walkLift(wall, 0, 0) } : {};
  }
  if (!hasWallWalk(kind)) return {};
  const lower = SIDES.filter(([, dx, dy]) => {
    const beside = kindAt(dx, dy);
    return hasWallWalk(beside) && walkLift(beside, 0, 0) < walkLift(kind, 0, 0);
  });
  return lower.length > 0 ? { steps: lower.map(([side]) => side) } : {};
}

/** The runs to every building beside the tile, and to castle pieces at its corners that no run already leads round to. */
function thinArms(kindAt: (dx: number, dy: number) => ObjectKind | undefined): WallArm[] {
  const beside = SIDES.map(([, dx, dy]) => ({ dx, dy, kind: kindAt(dx, dy) })).filter(({ kind }) => meets(kind));
  const corners = CORNERS.map(([dx, dy]) => ({ dx, dy, kind: kindAt(dx, dy) })).filter(
    ({ dx, dy, kind }) => isMasonry(kind) && !isMasonry(kindAt(dx, 0)) && !isMasonry(kindAt(0, dy)),
  );
  return [...beside, ...corners].map(({ dx, dy, kind }) => ({ dx, dy, reach: reachTo(kind!) }));
}

/** True for a building a thin wall runs up to: any but a field, which has no walls of its own. */
function meets(kind: ObjectKind | undefined): boolean {
  return kind !== undefined && OBJECT_KINDS[kind].buildable && kind !== ObjectKind.WheatFarm;
}

/** True for walls, gates, towers and keeps. */
function isMasonry(kind: ObjectKind | undefined): boolean {
  return isWall(kind) || isGate(kind) || isTower(kind) || kind === ObjectKind.Keep;
}

/** How far past the tile's edge a thin wall goes to touch a building of `kind`, which may stand back from its own edge. */
function reachTo(kind: ObjectKind): number {
  if (isWall(kind) || isGate(kind) || kind === ObjectKind.Stairs) return 0;
  if (kind === ObjectKind.RoundTower) return ROUND_TOWER_ARM_GAP;
  return isTower(kind) ? TOWER_WALL_GAP : FOOTPRINT_MARGIN + 0.05;
}
