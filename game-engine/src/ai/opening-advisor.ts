// The opening advisor: which building of the level's opening list the computer still lacks.
import type { ObjectKind } from '../sim/object-kind';
import type { RealmSnapshot } from './realm-snapshot';

/** One step of the opening list: its index in the list and the kind it asks for. */
export interface OpeningStep {
  readonly step: number;
  readonly kind: ObjectKind;
}

/** Walks a level's opening list and names the first step not yet standing; holds no state of its own. */
export class OpeningAdvisor {
  /** An advisor for the opening list `steps` (a level profile's `opening`). */
  public constructor(private readonly steps: readonly ObjectKind[]) {}

  /**
   * The first opening step whose kind the slot owns fewer of than the list asks up to that step (counting repeats,
   * not counting dropped steps), skipping dropped steps; null when every step stands. Call once per think: a lost
   * building is asked for again, so the opening list also rebuilds.
   */
  public next(snapshot: RealmSnapshot, dropped: ReadonlySet<number>): OpeningStep | null {
    for (let step = 0; step < this.steps.length; step++) {
      if (dropped.has(step)) continue;
      const kind = this.steps[step]!;
      let wanted = 0;
      for (let i = 0; i <= step; i++) if (this.steps[i] === kind && !dropped.has(i)) wanted++;
      if ((snapshot.counts.get(kind) ?? 0) < wanted) return { step, kind };
    }
    return null;
  }
}
