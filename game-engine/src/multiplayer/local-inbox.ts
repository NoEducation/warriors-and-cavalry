// The inbox of a game on one machine (Raiders, Computer): every command is applied the moment it is submitted.
import type { World } from '../sim/world';
import type { CommandResult, ObjectCommand, ObjectCommandResult, WorldCommand } from '../sim/world-command';
import type { CommandInbox, LoggedCommand } from './command-inbox';

export class LocalInbox implements CommandInbox {
  private readonly entries: LoggedCommand[] = [];

  /** Applies `command` as `slot` to `world` now and logs it (failed ones too). Call for every command from any player. */
  public submit(world: World, slot: number, command: ObjectCommand): ObjectCommandResult;
  public submit(world: World, slot: number, command: WorldCommand): CommandResult;
  public submit(world: World, slot: number, command: WorldCommand): CommandResult {
    this.entries.push({ slot, command, tick: world.tickCount });
    return world.apply(command, slot);
  }

  /** Nothing is ever due later: commands were applied when submitted. */
  public applyDue(): void {}

  /** Every submitted command in order. */
  public get log(): readonly LoggedCommand[] {
    return this.entries;
  }

  /** Forgets the log. Call when a new world is loaded. */
  public clear(): void {
    this.entries.length = 0;
  }
}
