// Where things sit on the walls of a building: its faces, and spots on them for doors, windows and loops.
import type { BoxSpec } from './shape-parts';

/** Which side of a wall box a detail sits on: south is +z (the front, facing the default camera), east is +x. */
export type WallFace = 'south' | 'north' | 'east' | 'west';

/** Where a detail sits: on `face` of `wall`, centred at `along` (world x on south/north, world z on east/west). */
export interface FaceSpot {
  readonly wall: BoxSpec;
  readonly face: WallFace;
  readonly along: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}
