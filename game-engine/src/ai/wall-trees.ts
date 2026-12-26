// Ring tiles that hold a tree or stump: no Wall fits there now, but one will once a woodcutter clears the tile.
import { ObjectKind } from '../sim/object-kind';
import { checkPlacement } from '../sim/placement-rules';
import type { World } from '../sim/world';

/**
 * True when tile (tx, ty) holds a tree or a stump and a Wall of `slot` would fit there once it is gone: the only
 * rule the tile fails is Occupied, and it passes the rest (slope included) as a free tile. Reads the world only.
 */
export function wallAfterClearing(world: World, slot: number, tx: number, ty: number): boolean {
  const kind = world.objectAt(tx, ty)?.kind;
  if (kind !== ObjectKind.Tree && kind !== ObjectKind.Stump) return false;
  const check = world.canPlace(ObjectKind.LowWall, tx, ty, slot);
  if (check.ok || check.reason !== 'Occupied') return false;
  const kindAt = (x: number, y: number): ObjectKind | undefined => world.objectAt(x, y)?.kind;
  return checkPlacement(world.map, ObjectKind.LowWall, tx, ty, () => true, kindAt).ok;
}
