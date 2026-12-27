// The computer-played slots of a war match: one `ComputerPlayer` for each.
import { AI_CONFIG } from '../ai/ai-config';
import { ComputerPlayer } from '../ai/computer-player';
import type { CommandInbox } from '../multiplayer/command-inbox';
import type { World } from '../sim/world';
import type { ComputerSeat } from './game-type';

/** The computer players of one world: made with the world, and made anew for every new world. */
export class ComputerSeats {
  private readonly seats: readonly ComputerPlayer[];

  /**
   * A `ComputerPlayer` for each of `computers` (ascending slots) in `world`, at its level's profile, seeded with
   * `world.map.seed`. Make a new one for every new world.
   */
  public constructor(world: World, computers: readonly ComputerSeat[]) {
    this.seats = computers.map(({ slot, level }) => new ComputerPlayer(slot, AI_CONFIG.levels[level], world.map.seed));
  }

  /** The computer players, one per computer-played slot, in slot order. */
  public get players(): readonly ComputerPlayer[] {
    return this.seats;
  }

  /** Lets every computer player think and submit its commands through `inbox`. Call before every `world.tick()`. */
  public beforeTick(world: World, inbox: CommandInbox): void {
    for (const player of this.seats) player.beforeTick(world, inbox);
  }
}
