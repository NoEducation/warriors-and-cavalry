// Which sides of a Wall are open, so its battlements stand there and not across the walk where the wall goes on.
import type { Facing } from '../sim/facing';
import type { MapObject } from '../sim/map-object';
import { ObjectKind } from '../sim/object-kind';
import { hasWallWalk, WALK_WALLS } from '../sim/wall-kind';
import type { World } from '../sim/world';
import { TOWER_KINDS } from '../sim/tower-kind';

/** Each side of a tile with the neighbour tile it means. */
const SIDES: ReadonlyArray<readonly [Facing, number, number]> = [
  ['north', 0, -1],
  ['east', 1, 0],
  ['south', 0, 1],
  ['west', -1, 0],
];

/** Kinds the wall walk goes on into: a Wall beside one of these has no battlements on that side. */
export const WALK_KINDS: readonly ObjectKind[] = [...WALK_WALLS, ObjectKind.Gate, ObjectKind.GreatGate, ...TOWER_KINDS, ObjectKind.Stairs];

/**
 * The sides of the wall with a walk `object` in `world` that face no other castle piece the walk goes on into, in north, east, south,
 * west order; [] for other kinds. Call when a Wall mesh is made.
 */
export function wallParapets(world: World, object: MapObject): Facing[] {
  if (!hasWallWalk(object.kind)) return [];
  const open: Facing[] = [];
  for (const [side, dx, dy] of SIDES) {
    const kind = world.objectAt(object.tx + dx, object.ty + dy)?.kind;
    if (kind === undefined || !WALK_KINDS.includes(kind)) open.push(side);
  }
  return open;
}
