// The turns received so far in a lockstep match: how far the simulation may run, and which commands are due at a tick.
// Plain TypeScript: read every tick.
import type { PlayerCommand } from '../sim/world-command';
import type { LockstepSettings } from './lockstep-settings';

/** One closed turn: its number (0, 1, 2, …) and every command the server got for it, in the order to apply them. */
export interface Turn {
  readonly number: number;
  readonly commands: readonly PlayerCommand[];
}

/** What `receive` made of a turn: kept, or refused because it is not the next turn (`expected` is). */
export type TurnReceipt = { readonly ok: true } | { readonly ok: false; readonly expected: number };

export class TurnBuffer {
  /** Received turns whose commands are not taken yet, by turn number. */
  private readonly pending = new Map<number, readonly PlayerCommand[]>();
  private last = -1;

  /** A buffer for a match paced by `settings`, with no turn received yet. */
  public constructor(private readonly settings: LockstepSettings) {}

  /** The number of the last turn received; -1 before turn 0. */
  public get lastTurn(): number {
    return this.last;
  }

  /**
   * Ticks may run while `world.tickCount` is below this: `(lastTurn + D + 1) × T`, every tick before it having its
   * commands known. Before any turn, `D × T`.
   */
  public get gateTick(): number {
    const { ticksPerTurn, inputDelayTurns } = this.settings;
    return (this.last + inputDelayTurns + 1) * ticksPerTurn;
  }

  /** Keeps `turn` when it is the next one (turns come as 0, 1, 2, …); anything else is refused and changes nothing. */
  public receive(turn: Turn): TurnReceipt {
    const expected = this.last + 1;
    if (turn.number !== expected) return { ok: false, expected };
    this.last = expected;
    if (turn.commands.length > 0) this.pending.set(expected, turn.commands);
    return { ok: true };
  }

  /**
   * The commands to apply, in order, just before tick `tick` runs: turn `k`'s at tick `(k + D) × T`, none at any
   * other tick; forgets them. Throws for a due turn not received yet: a tick at or past the gate must not run.
   */
  public take(tick: number): readonly PlayerCommand[] {
    const { ticksPerTurn, inputDelayTurns } = this.settings;
    if (tick % ticksPerTurn !== 0) return [];
    const turn = tick / ticksPerTurn - inputDelayTurns;
    if (turn < 0) return [];
    if (turn > this.last) throw new RangeError(`tick ${tick} needs turn ${turn}, last received is ${this.last}`);
    const commands = this.pending.get(turn) ?? [];
    this.pending.delete(turn);
    return commands;
  }

  /** Forgets every turn; the next one received must be turn 0. Call when a match ends. */
  public clear(): void {
    this.pending.clear();
    this.last = -1;
  }
}
