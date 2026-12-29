// The hour the world is shown at: its own, read from the ticks, or one held for a picture that is not being played.
import { darknessAt } from '../sim/daylight';
import type { World } from '../sim/world';

export class SkyClock {
  private held: number | null = null;

  /** Shows the hour of `tick` from now on, whatever the world's own time. For the start screen, whose world stands still. */
  public hold(tick: number): void {
    this.held = tick;
  }

  /** How dark it is over `world`, `tickFraction` of a tick past its last one: 0 by day, 1 at night. */
  public darkness(world: World, tickFraction = 0): number {
    return darknessAt(this.held ?? world.tickCount + tickFraction);
  }
}
