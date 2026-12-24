// An object standing on the map. Plain data, so it can be serialised and sent between peers.
import type { Facing } from './facing';
import type { ObjectKind } from './object-kind';
import type { Owner } from './owner';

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
  /** Present only on a keep with its corner tower built. */
  readonly upgraded?: true;
  /** Present only on an upgraded keep rebuilt in the gothic style (see `keepStage`). */
  readonly gothic?: true;
  /** How far its kind has been improved by research (see `productionAt`); absent on a plain building. */
  readonly level?: number;
}
