// The walk classes one owner's units see: stairs serve everyone, a gate opens only for its owner, and another
// player's tower is reached along the wall walk but never climbed from the ground. A keep lets its owner's soldiers up
// onto its roof straight from the ground, with no wall or stairs beside it.
import type { MapObject } from './map-object';
import { isGate, ObjectKind } from './object-kind';
import { type Owner, RAIDERS } from './owner';
import { WalkClass, type WalkClassOf } from './walk-rules';

/** What `ownerWalkClass` reads of the world. `World` and `ArmyHost` satisfy it. */
export interface OwnerWalkHost {
  walkClass(tx: number, ty: number): WalkClass;
  objectAt(tx: number, ty: number): MapObject | undefined;
}

/**
 * The walk classes `owner`'s units walk over on `host`. Raiders find every Gate closed and the rest as the world says.
 * A player slot finds another slot's Gate and Keep closed and its Tower a wall top (reached only along the wall walk);
 * its own Keep is `OwnKeep`; its other buildings, Stairs and everything else are as the world says.
 */
export function ownerWalkClass(host: OwnerWalkHost, owner: Owner): WalkClassOf {
  return (tx, ty) => {
    const c = host.walkClass(tx, ty);
    if (c !== WalkClass.Stairs && c !== WalkClass.Lookout) return c;
    const object = host.objectAt(tx, ty);
    if (object === undefined) return c;
    if (owner === RAIDERS) return isGate(object.kind) ? WalkClass.Blocked : c;
    if (object.kind === ObjectKind.Keep) return object.owner === undefined || object.owner === owner ? WalkClass.OwnKeep : WalkClass.Blocked;
    if (object.owner === undefined || object.owner === owner || object.owner === RAIDERS) return c;
    if (isGate(object.kind)) return WalkClass.Blocked;
    if (object.kind === ObjectKind.Tower) return WalkClass.Top;
    return c;
  };
}
