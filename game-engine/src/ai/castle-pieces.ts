// Which castle pieces a slot owns where: Walls, Gates and Towers of its wall ring.
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';

/** The kinds a ring is built of. */
const CASTLE_KINDS: readonly ObjectKind[] = [ObjectKind.Wall, ObjectKind.Gate, ObjectKind.GreatGate, ObjectKind.Tower];

/** True when tile (tx, ty) holds a Wall, Gate or Tower of `slot`. */
export function ownPiece(world: World, slot: number, tx: number, ty: number): boolean {
  const object = world.objectAt(tx, ty);
  return object !== undefined && object.owner === slot && CASTLE_KINDS.includes(object.kind);
}

/** True when a Tower of `slot` stands with its footprint corner at (tx, ty). */
export function ownTowerAt(world: World, slot: number, tx: number, ty: number): boolean {
  const object = world.objectAt(tx, ty);
  return object?.kind === ObjectKind.Tower && object.owner === slot && object.tx === tx && object.ty === ty;
}
