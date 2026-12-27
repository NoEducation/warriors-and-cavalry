// What a match is set up with when its world is made: the home areas, the players, which slot this world's player
// holds, the opening time and whether raiders come.
import type { HomeArea } from './home-area';
import type { Level } from './level';
import type { ResourceAmounts } from './resource-kind';

/** The settings a `World` takes for a match; plain data, chosen before the game starts. */
export interface MatchSetup {
  /** Every player slot's home area, in slot order. */
  readonly homeAreas: readonly HomeArea[];
  /** The slot this world's player holds: the default slot of `World.apply` and `World.canPlace`. */
  readonly homeSlot: number;
  /** Ticks the opening stage lasts before it is lost. */
  readonly openingTicks: number;
  /** The slots taking part, ascending; each must have a home area. Raiders: [0]. */
  readonly players: readonly number[];
  /** The team of each of `players`, in their order; players of one team are allies. Default: everyone fights alone. */
  readonly teams?: readonly number[];
  /** Whether raider waves come. Raiders: true. */
  readonly raids: boolean;
  /** How strong the raider waves are; default `'medium'`. Only matters when `raids`. */
  readonly raidStrength?: Level;
  /** What every slot but the home slot starts with (the home slot's economy is the one passed to `World`). Default: ECONOMY_CONFIG.startAmounts. */
  readonly startAmounts?: ResourceAmounts;
}
