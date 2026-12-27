// Who fights together: the team of every playing slot, and whether two owners are on the same side.
import type { Owner } from './owner';

export class Teams {
  private readonly bySlot = new Map<Owner, number>();

  /**
   * The teams of `players`: `teams[i]` is the team of `players[i]`. Without `teams` everyone fights alone. Create once
   * per match.
   */
  public constructor(players: readonly Owner[], teams?: readonly number[]) {
    players.forEach((slot, i) => this.bySlot.set(slot, teams?.[i] ?? slot));
  }

  /** The team of `slot`; undefined for the raiders and slots that are not playing. */
  public of(slot: Owner): number | undefined {
    return this.bySlot.get(slot);
  }

  /** True when `a` and `b` are the same owner or on the same team. No owner is nobody's ally. */
  public allied(a: Owner | undefined, b: Owner | undefined): boolean {
    if (a === undefined || b === undefined) return false;
    if (a === b) return true;
    const team = this.bySlot.get(a);
    return team !== undefined && team === this.bySlot.get(b);
  }
}
