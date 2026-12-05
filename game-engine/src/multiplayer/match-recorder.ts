// Records the match being played for its log: every turn received (only those with commands are kept) and every
// checksum reported. Plain TypeScript: fed from the frame loop.
import type { ChecksumReport } from './lockstep-match';
import type { MatchLog, MatchLogHeader } from './match-log';
import type { Turn } from './turn-buffer';

export class MatchRecorder {
  private readonly turns: Turn[] = [];
  private readonly checksums: ChecksumReport[] = [];
  private turnCount = 0;
  private end: string | null = null;

  /** A recorder for the match `header` describes; nothing recorded yet. */
  public constructor(private readonly header: MatchLogHeader) {}

  /** Records a turn received, in order. */
  public turn(turn: Turn): void {
    this.turnCount++;
    if (turn.commands.length > 0) this.turns.push(turn);
  }

  /** Records a checksum reported. */
  public checksum(report: ChecksumReport): void {
    this.checksums.push(report);
  }

  /** Records why the match ended. */
  public ended(why: string): void {
    this.end = why;
  }

  /** The log so far, ready for `JSON.stringify`. */
  public toLog(): MatchLog {
    return { matchLogVersion: 1, ...this.header, turnCount: this.turnCount, turns: [...this.turns], checksums: [...this.checksums], end: this.end };
  }
}
