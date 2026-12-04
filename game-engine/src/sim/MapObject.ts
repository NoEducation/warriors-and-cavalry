// An object standing on the map. Plain data, so it can be serialised and sent between peers.
import type { Facing } from './Facing';
import type { ObjectKind } from './ObjectKind';
import type { Owner } from './Owner';

/** Object of `kind` whose footprint starts at tile (tx, ty) and extends by the kind's width and height. */
export interface MapObject {
  /** Unique, starting at 1; never reused within a world. */
  readonly id: number;
  readonly kind: ObjectKind;
  readonly tx: number;
  readonly ty: number;
  /** Which way it faces; set on turnable kinds only (Gate, Stairs, Tower). */
  readonly facing?: Facing;
  /** The player slot that owns it; set on buildable kinds only (trees, stumps and rocks have none). */
  readonly owner?: Owner;
}
