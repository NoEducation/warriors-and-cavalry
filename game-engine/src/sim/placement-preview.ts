// Where a building would go and whether it fits; shared by the build logic and the placement ghost.
import type { Facing } from './facing';
import type { ObjectKind } from './object-kind';

/** Where a building of `kind` would go (footprint anchor tile), which way it would face, and whether it may be placed there. */
export interface PlacementPreview {
  readonly kind: ObjectKind;
  readonly tx: number;
  readonly ty: number;
  readonly ok: boolean;
  /** Which way it would face; set for turnable kinds only. */
  readonly facing?: Facing;
}
