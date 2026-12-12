// A computer-played slot: thinks on its own fixed ticks and submits what it decided as that slot.
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import type { LevelProfile } from './ai-config';
import { ComputerBrain } from './computer-brain';

/** Where the computer's commands go: the game's `CommandInbox` fits (declared here so `src/ai/` needs only `src/sim/`). */
export interface CommandSink {
  /** Takes `command` from `slot` for `world`. */
  submit(world: World, slot: number, command: WorldCommand): unknown;
}

/** One slot played by the computer: owns its brain and decides when it thinks. */
export class ComputerPlayer {
  private readonly brain: ComputerBrain;

  /** The computer playing slot `slot` at `profile`'s level; `seed` is the map seed. */
  public constructor(
    /** The slot it plays and submits its commands as. */
    public readonly slot: number,
    private readonly profile: LevelProfile,
    seed: number,
  ) {
    this.brain = new ComputerBrain(slot, profile, seed);
  }

  /**
   * Call before every `world.tick()`: on its think ticks (`tickCount % thinkTicks === slot % thinkTicks`) asks the
   * brain and submits each command through `inbox` as its slot. Does nothing once the slot is out or the match has
   * ended.
   */
  public beforeTick(world: World, inbox: CommandSink): void {
    const outcome = world.outcome;
    if (outcome.phase === 'ended' || outcome.out.includes(this.slot)) return;
    const every = this.profile.thinkTicks;
    if (world.tickCount % every !== this.slot % every) return;
    for (const command of this.brain.think(world)) inbox.submit(world, this.slot, command);
  }
}
