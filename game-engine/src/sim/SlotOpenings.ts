// One opening stage per playing slot of a match, each counting down and tracking its own free buildings.
import { Opening } from './Opening';

export class SlotOpenings {
  /** The playing slots' openings, keyed by slot in ascending slot order. */
  private readonly bySlot = new Map<number, Opening>();

  /** An opening of `openingTicks` for each of `slots` (ascending). Create once per match world. */
  public constructor(slots: readonly number[], openingTicks: number) {
    for (const slot of [...slots].sort((a, b) => a - b)) this.bySlot.set(slot, new Opening(openingTicks));
  }

  /** The opening of `slot`, or null when the slot is not playing. */
  public of(slot: number): Opening | null {
    return this.bySlot.get(slot) ?? null;
  }

  /** Whether `slot` takes part in the match. */
  public has(slot: number): boolean {
    return this.bySlot.has(slot);
  }

  /** Counts every slot's opening down, in slot order. Call first in every world tick. */
  public tick(): void {
    for (const opening of this.bySlot.values()) opening.tick();
  }

  /** Every slot's free building ids, merged ascending; for the checksum. */
  public freeIds(): readonly number[] {
    const ids: number[] = [];
    for (const opening of this.bySlot.values()) ids.push(...opening.freeIds());
    return ids.sort((a, b) => a - b);
  }
}
