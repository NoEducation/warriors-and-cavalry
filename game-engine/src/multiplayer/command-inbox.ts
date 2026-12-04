// The one entry point for every player's commands: applies each to the world as its player and keeps the log.
import type { World } from '../sim/world';
import type { CommandResult, ObjectCommand, ObjectCommandResult, PlayerCommand, WorldCommand } from '../sim/world-command';

/** One applied command and the tick it was applied after (`world.tickCount` at that moment). */
export interface LoggedCommand extends PlayerCommand {
  readonly tick: number;
}

export class CommandInbox {
  private readonly entries: LoggedCommand[] = [];

  /** Applies `command` as `slot` to `world` now and logs it (failed ones too). Call for every command from any player. */
  public submit(world: World, slot: number, command: ObjectCommand): ObjectCommandResult;
  public submit(world: World, slot: number, command: WorldCommand): CommandResult;
  public submit(world: World, slot: number, command: WorldCommand): CommandResult {
    this.entries.push({ slot, command, tick: world.tickCount });
    return world.apply(command, slot);
  }

  /** Every submitted command in order. */
  public get log(): readonly LoggedCommand[] {
    return this.entries;
  }

  /** Forgets the log. Call when a new world is loaded. */
  public clear(): void {
    this.entries.length = 0;
  }
}
