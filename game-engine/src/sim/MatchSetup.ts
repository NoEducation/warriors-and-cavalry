// What a match is set up with when its world is made: the home areas, which slot the player holds, the opening time.
import type { HomeArea } from './homeArea';

/** The settings a `World` takes for a match; plain data, chosen before the game starts. */
export interface MatchSetup {
  /** Every player slot's home area, in slot order. */
  readonly homeAreas: readonly HomeArea[];
  /** The slot whose commands this world applies (every command acts as this slot for now). */
  readonly homeSlot: number;
  /** Ticks the opening stage lasts before it is lost. */
  readonly openingTicks: number;
}
