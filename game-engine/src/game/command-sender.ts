// How the controllers send a command: through the command inbox, as the player at this screen.
import type { CommandInbox, ObjectSubmitResult, SubmitResult } from '../multiplayer/command-inbox';
import type { World } from '../sim/world';
import type { ObjectCommand, WorldCommand } from '../sim/world-command';

/**
 * Sends `command` to `world` as the home player and reports what happened: its result, or pending in an online match
 * (the command was sent; a failure is reported when its turn is applied).
 */
export interface CommandSender {
  (world: World, command: ObjectCommand): ObjectSubmitResult;
  (world: World, command: WorldCommand): SubmitResult;
}

/** A sender that submits every command to `inbox` as the slot `world` is played from (`world.homeSlot`). */
export function senderFor(inbox: CommandInbox): CommandSender {
  // The cast: an arrow function cannot be checked against both overloads.
  return ((world: World, command: WorldCommand): SubmitResult =>
    inbox.submit(world, world.homeSlot, command)) as CommandSender;
}
