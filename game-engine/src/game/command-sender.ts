// How the controllers send a command: through the command inbox, as the player at this screen.
import type { CommandInbox } from '../multiplayer/command-inbox';
import type { World } from '../sim/world';
import type { CommandResult, ObjectCommand, ObjectCommandResult, WorldCommand } from '../sim/world-command';

/** Sends `command` to `world` as the home player and reports what happened. */
export interface CommandSender {
  (world: World, command: ObjectCommand): ObjectCommandResult;
  (world: World, command: WorldCommand): CommandResult;
}

/** A sender that submits every command to `inbox` as the slot `world` is played from (`world.homeSlot`). */
export function senderFor(inbox: CommandInbox): CommandSender {
  // The cast: an arrow function cannot be checked against both overloads.
  return ((world: World, command: WorldCommand): CommandResult =>
    inbox.submit(world, world.homeSlot, command)) as CommandSender;
}
