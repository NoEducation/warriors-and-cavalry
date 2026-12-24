// Where one soldier of a group goes when the group is sent to a tile.
import type { TileCoord } from './tile-coord';

/** The tile a move order gives the unit `unitId`. */
export interface MoveSpot extends TileCoord {
  readonly unitId: number;
}
