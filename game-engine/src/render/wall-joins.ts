// Where a Wall or Gate reaches past its tile to meet a Tower beside it, closing the strip of ground between them.
import { facesNorthSouth, type Facing } from '../sim/facing';
import type { MapObject } from '../sim/map-object';
import { Footprint } from '../sim/footprint';
import { isGate, OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { WALK_WALLS } from '../sim/wall-kind';
import type { World } from '../sim/world';
import { TOWER_WALL_GAP } from './buildings/tower-shape';
import type { WallJoins } from './buildings/castle-parts';

/** Each side of a tile with the neighbour tile it means. */
const SIDES: ReadonlyArray<readonly [Facing, number, number]> = [
  ['north', 0, -1],
  ['east', 1, 0],
  ['south', 0, 1],
  ['west', -1, 0],
];

/** Kinds whose model can reach past its tile to a Tower. */
export const JOINING_KINDS: readonly ObjectKind[] = [...WALK_WALLS, ObjectKind.Gate, ObjectKind.GreatGate];

/**
 * The joins of `object` in `world`: on every side whose neighbour is a Tower, the Tower's wall gap. A Gate joins only
 * on its pier sides, never across its opening (a north–south passage has its piers west and east). Empty for other
 * kinds. Call when a Wall or Gate mesh is made.
 */
export function wallJoins(world: World, object: MapObject): WallJoins {
  if (!JOINING_KINDS.includes(object.kind)) return {};
  const joins: Partial<Record<Facing, number>> = {};
  const { width, height } = OBJECT_KINDS[object.kind];
  const own = [...Footprint.of(object.kind, object.tx, object.ty).tiles()];
  for (const [side, dx, dy] of SIDES) {
    if (isGate(object.kind) && !isPierSide(object.facing ?? 'east', side)) continue;
    if (own.some((t) => world.objectAt(t.tx + dx * width, t.ty + dy * height)?.kind === ObjectKind.Tower)) joins[side] = TOWER_WALL_GAP;
  }
  return joins;
}

/** True when a Gate facing `facing` has a pier on `side`: the sides across its passage. */
function isPierSide(facing: Facing, side: Facing): boolean {
  return facesNorthSouth(facing) !== facesNorthSouth(side);
}
