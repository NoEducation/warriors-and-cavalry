// The computer-played slots of a local war match: one `ComputerPlayer` for every slot but the player's own.
import { AI_CONFIG } from '../ai/ai-config';
import { ComputerPlayer } from '../ai/computer-player';
import type { CommandInbox } from '../multiplayer/command-inbox';
import type { Level } from '../sim/level';
import type { World } from '../sim/world';

/** The computer players of one world: made with the world, and made anew for every new world. */
export class ComputerSeats {
  private readonly seats: readonly ComputerPlayer[];

  /**
   * A `ComputerPlayer` at `level`'s profile for every playing slot but the home slot, in a war match that is not
   * online; none otherwise. Seeded with `world.map.seed`. Make a new one for every new world.
   */
  public constructor(world: World, level: Level, online: boolean) {
    const playsAll = world.isWar && !online;
    const profile = AI_CONFIG.levels[level];
    const slots = playsAll ? world.players.filter((slot) => slot !== world.homeSlot) : [];
    this.seats = slots.map((slot) => new ComputerPlayer(slot, profile, world.map.seed));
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
