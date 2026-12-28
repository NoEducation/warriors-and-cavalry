// Which castle pieces a slot owns where (Walls, Gates and Towers of its wall ring), and where one could stand.
import { ObjectKind } from '../sim/object-kind';
import { WALK_WALLS } from '../sim/wall-kind';
import type { World } from '../sim/world';
import { isTower, TOWER_KINDS } from '../sim/tower-kind';

/** The kinds a ring is built of. */
const CASTLE_KINDS: readonly ObjectKind[] = [...WALK_WALLS, ObjectKind.Gate, ObjectKind.GreatGate, ...TOWER_KINDS];

/** True when tile (tx, ty) holds a Wall, Gate or Tower of `slot`. */
export function ownPiece(world: World, slot: number, tx: number, ty: number): boolean {
  const object = world.objectAt(tx, ty);
  return object !== undefined && object.owner === slot && CASTLE_KINDS.includes(object.kind);
}

/** True when a Tower of `slot` stands with its footprint corner at (tx, ty). */
export function ownTowerAt(world: World, slot: number, tx: number, ty: number): boolean {
  const object = world.objectAt(tx, ty);
  return object !== undefined && isTower(object.kind) && object.owner === slot && object.tx === tx && object.ty === ty;
}

/** True when `slot` could place `kind` at (tx, ty) once no enemy is nearby: a passing soldier must not spoil a plan. */
export function placeableInPeace(world: World, kind: ObjectKind, tx: number, ty: number, slot: number): boolean {
  const check = world.canPlace(kind, tx, ty, slot);
  return check.ok || check.reason === 'EnemyNearby';
}
