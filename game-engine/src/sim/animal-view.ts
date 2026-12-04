// What everyone outside the wildlife system sees of an animal.
import type { AnimalKind } from './animal-kind';
import type { WalkerView } from './walker';

export interface AnimalView extends WalkerView {
  readonly kind: AnimalKind;
  /** The id of the group's leader; equal to `id` for a leader. */
  readonly groupId: number;
  /** Ticks left of its current rest. */
  readonly restTicks: number;
  /** Searches for a path in a row that found none. */
  readonly failures: number;
  /**
   * 1 while it walks to or rests at a goal near a building because no clear one was found (it ignores buildings until
   * that rest ends), else 0.
   */
  readonly calm: number;
  /** The tile it is heading for, or (tx, ty) when it has no goal. */
  readonly goalTx: number;
  readonly goalTy: number;
}
