// The inbox of an online match: the home player's commands are sent on, and every player's commands, the home
// player's included, are applied only from the turns received, at the tick each turn is due.
import type { World } from '../sim/world';
import type { CommandFailure, ObjectCommand, WorldCommand } from '../sim/world-command';
import type { CommandInbox, LoggedCommand, ObjectSubmitResult, PendingResult, SubmitResult } from './command-inbox';
import type { TurnBuffer } from './turn-buffer';

/** Hears a home-player command that failed when its turn was applied, with the failure. */
export type HomeFailureListener = (command: WorldCommand, result: CommandFailure) => void;

const PENDING: PendingResult = Object.freeze({ ok: 'pending' });

export class LockstepInbox implements CommandInbox {
  private readonly entries: LoggedCommand[] = [];
  private failureListener: HomeFailureListener | null = null;

  /** Applies the commands of `turns`; `send` carries the home player's commands on to the server. */
  public constructor(
    private readonly turns: TurnBuffer,
    private readonly send: (command: WorldCommand) => void,
  ) {}

  /**
   * Sends `command` on and answers pending, without applying it: it comes back in a turn. Only the home slot's
   * commands may be submitted (every other player sends their own); another slot throws.
   */
  public submit(world: World, slot: number, command: ObjectCommand): ObjectSubmitResult;
  public submit(world: World, slot: number, command: WorldCommand): SubmitResult;
  public submit(world: World, slot: number, command: WorldCommand): SubmitResult {
    if (slot !== world.homeSlot) throw new RangeError(`slot ${slot} is not this player's slot ${world.homeSlot}`);
    this.send(command);
    return PENDING;
  }

  /**
   * Applies, in order and as their slots, the commands due before `world`'s next tick, logs them, and reports the
   * home slot's failures to the failure listener. Call just before every tick; never for a tick past the gate.
   */
  public applyDue(world: World): void {
    const tick = world.tickCount;
    for (const { slot, command } of this.turns.take(tick)) {
      this.entries.push({ slot, command, tick });
      const result = world.apply(command, slot);
      if (!result.ok && slot === world.homeSlot) this.failureListener?.(command, result);
    }
  }

  /**
   * Applies a computer player's `command` at once, as `slot`, and logs it. Every client plays the computers itself, just
   * before the same tick on the same world, so nothing is sent.
   */
  public applyComputer(world: World, slot: number, command: WorldCommand): void {
    this.entries.push({ slot, command, tick: world.tickCount });
    world.apply(command, slot);
  }

  /** Sets who hears the home player's commands that failed when applied (replacing the last one). */
  public onHomeFailure(listener: HomeFailureListener): void {
    this.failureListener = listener;
  }

  /** Every applied command in order. */
  public get log(): readonly LoggedCommand[] {
    return this.entries;
  }

  /** Forgets the log. */
  public clear(): void {
    this.entries.length = 0;
  }
}
