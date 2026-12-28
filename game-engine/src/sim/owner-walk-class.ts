// The walk classes one owner's units see: stairs serve everyone, a gate opens only for its owner and their allies, and another
// player's tower is reached along the wall walk but never climbed from the ground. A keep lets only its
// owner's soldiers in, by its door.
import type { MapObject } from './map-object';
import { isGate, ObjectKind } from './object-kind';
import { type Allied, type Owner, RAIDERS } from './owner';
import { isKeep, WalkClass, type WalkClassOf } from './walk-rules';
import { isTower } from './tower-kind';

/** What `ownerWalkClass` reads of the world. `World` and `ArmyHost` satisfy it. */
export interface OwnerWalkHost {
  walkClass(tx: number, ty: number): WalkClass;
  objectAt(tx: number, ty: number): MapObject | undefined;
  allied: Allied;
}

/**
 * The walk classes `owner`'s units walk over on `host`. Raiders find every Gate closed and the rest as the world says.
 * A player slot finds another slot's Keep closed, and its Gate unless they are allies, and its Tower a wall top (reached only along the wall walk);
 * its own buildings, Stairs and everything else are as the world says.
 */
export function ownerWalkClass(host: OwnerWalkHost, owner: Owner): WalkClassOf {
  return (tx, ty) => {
    const c = host.walkClass(tx, ty);
    if (c !== WalkClass.Stairs && c !== WalkClass.Lookout && !isKeep(c)) return c;
    const object = host.objectAt(tx, ty);
    if (object === undefined) return c;
    if (owner === RAIDERS) return isGate(object.kind) ? WalkClass.Blocked : c;
    if (object.owner === undefined || object.owner === owner || object.owner === RAIDERS) return c;
    if (isGate(object.kind)) return host.allied(object.owner, owner) ? c : WalkClass.Blocked;
    if (isKeep(c)) return WalkClass.Blocked;
    if (isTower(object.kind)) return WalkClass.Top;
    return c;
  };
}
