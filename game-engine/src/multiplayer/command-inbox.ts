// The one entry point for every player's commands: an interface with a local implementation (applied at once) and a
// lockstep one (applied from turns received from the server).
import type { World } from '../sim/world';
import type { CommandResult, ObjectCommand, ObjectCommandResult, PlayerCommand, WorldCommand } from '../sim/world-command';

/** One applied command and the tick it was applied after (`world.tickCount` at that moment). */
export interface LoggedCommand extends PlayerCommand {
  readonly tick: number;
}

/** A command sent on to the other players: it is applied later, from its turn, and its result reported then. */
export interface PendingResult {
  readonly ok: 'pending';
}

/** What submitting a command reports: its result when it was applied at once, or pending. */
export type SubmitResult = CommandResult | PendingResult;

/** What submitting an object command reports. */
export type ObjectSubmitResult = ObjectCommandResult | PendingResult;

export interface CommandInbox {
  /**
   * Takes `command` from `slot` for `world`: applies it now (local) or sends it on and answers pending (lockstep).
   * Call for every command from any player.
   */
  submit(world: World, slot: number, command: ObjectCommand): ObjectSubmitResult;
  submit(world: World, slot: number, command: WorldCommand): SubmitResult;
  /** Applies the commands due before `world`'s next tick; nothing for a local inbox. Call just before every tick. */
  applyDue(world: World): void;
  /** Every applied command in order. */
  readonly log: readonly LoggedCommand[];
  /** Forgets the log. Call when a new world is loaded. */
  clear(): void;
}
