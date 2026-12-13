// Kinds of soldiers, and what each kind costs and can do.
import { type ResourceAmounts, resources } from './resource-kind';

export const UnitKind = { Spearman: 1, Archer: 2, Knight: 3 } as const;
export type UnitKind = (typeof UnitKind)[keyof typeof UnitKind];

/** Every unit kind, in display and checksum order. */
export const UNIT_KIND_LIST: readonly UnitKind[] = Object.freeze([UnitKind.Spearman, UnitKind.Archer, UnitKind.Knight]);

/** Static description of a unit kind. Distances are whole tiles, measured as `max(|dx|, |dy|)`. */
export interface UnitKindInfo {
  /** Paid at the Barracks when the soldier is queued. */
  readonly cost: ResourceAmounts;
  /** Ticks of training before it steps out of the Barracks. */
  readonly trainTicks: number;
  readonly hitPoints: number;
  /** Hit points one strike takes. */
  readonly damage: number;
  /** Ticks from one strike to the next. */
  readonly strikeTicks: number;
  /** Farthest distance it strikes at (on the ground). */
  readonly reach: number;
  /** Farthest distance it notices enemies at. */
  readonly sight: number;
}

/** Frozen; tune by editing the source. */
export const UNIT_KINDS: Readonly<Record<UnitKind, UnitKindInfo>> = Object.freeze({
  [UnitKind.Spearman]: Object.freeze({
    cost: resources(5, 0, 10),
    trainTicks: 100,
    hitPoints: 60,
    damage: 10,
    strikeTicks: 10,
    reach: 1,
    sight: 6,
  }),
  [UnitKind.Archer]: Object.freeze({
    cost: resources(10, 0, 12),
    trainTicks: 120,
    hitPoints: 35,
    damage: 6,
    strikeTicks: 15,
    reach: 12,
    sight: 16,
  }),
  // A heavy foot knight in plate: slow to train and costly in goods, it outlasts and outhits any Spearman.
  [UnitKind.Knight]: Object.freeze({
    cost: resources(0, 0, 20, 0, 1, 1),
    trainTicks: 200,
    hitPoints: 180,
    damage: 20,
    strikeTicks: 12,
    reach: 1,
    sight: 6,
  }),
});
