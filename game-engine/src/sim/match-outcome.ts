// How a war match stands: which slots are out, and once at most one is left, the end and the winner.
import type { OutcomeView } from './world-command';

export class MatchOutcome {
  private readonly outSlots = new Set<number>();
  private ended = false;
  private winnerSlot: number | null = null;

  /** The outcome of a match between `players` (ascending). Create once per war match. */
  public constructor(private readonly players: readonly number[]) {}

  /** Puts `slot` out of the match; calling it again changes nothing, and once the match has ended nothing changes. */
  public markOut(slot: number): void {
    if (!this.ended) this.outSlots.add(slot);
  }

  /** True when `slot` is out of the match. */
  public isOut(slot: number): boolean {
    return this.outSlots.has(slot);
  }

  /** True once the match has ended. */
  public get isEnded(): boolean {
    return this.ended;
  }

  /**
   * Ends the match once at most one slot is left in it: that slot wins, or with none left it is a draw. Call after
   * every command and at the end of every tick, so slots going out on one tick settle together.
   */
  public settle(): void {
    if (this.ended) return;
    const left = this.players.filter((slot) => !this.outSlots.has(slot));
    if (left.length > 1) return;
    this.ended = true;
    this.winnerSlot = left[0] ?? null;
  }

  /** The phase, the winner (null while playing, or for a draw) and the slots out, ascending. */
  public get view(): OutcomeView {
    const out = [...this.outSlots].sort((a, b) => a - b);
    return { phase: this.ended ? 'ended' : 'playing', winner: this.winnerSlot, out };
  }
}
