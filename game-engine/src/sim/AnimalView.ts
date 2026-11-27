// What everyone outside the wildlife system sees of an animal.
import type { AnimalKind } from './AnimalKind';
import type { WalkerView } from './Walker';

export interface AnimalView extends WalkerView {
  readonly kind: AnimalKind;
  /** The id of the group's leader; equal to `id` for a leader. */
  readonly groupId: number;
  /** Ticks left of its current rest. */
  readonly restTicks: number;
  /** Searches for a path in a row that found none. */
  readonly failures: number;
  /** The tile it is heading for, or (tx, ty) when it has no goal. */
  readonly goalTx: number;
  readonly goalTy: number;
}
