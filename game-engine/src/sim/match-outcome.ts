// How a war match stands: which slots are out, and once at most one team is left, the end and the winners.
import type { Teams } from './teams';
import type { OutcomeView } from './world-command';

export class MatchOutcome {
  private readonly outSlots = new Set<number>();
  private ended = false;

  /** The outcome of a match between `players` (ascending) in `teams`. Create once per war match. */
  public constructor(
    private readonly players: readonly number[],
    private readonly teams: Teams,
  ) {}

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
   * Ends the match once at most one team is left in it: that team wins, or with none left it is a draw. Call after
   * every command and at the end of every tick, so slots going out on one tick settle together.
   */
  public settle(): void {
    if (this.ended) return;
    const [first, ...rest] = this.players.filter((slot) => !this.outSlots.has(slot));
    this.ended = rest.every((slot) => this.teams.allied(slot, first));
  }

  /** See `OutcomeView`. */
  public get view(): OutcomeView {
    const out = this.players.filter((slot) => this.outSlots.has(slot));
    const beaten = out.filter((slot) => !this.players.some((other) => !this.outSlots.has(other) && this.teams.allied(slot, other)));
    const winners = this.ended ? this.players.filter((slot) => !beaten.includes(slot)) : [];
    return { phase: this.ended ? 'ended' : 'playing', winners, out, beaten };
  }
}
