// Where the computer's army gathers once its castle is planned: outside its walls, never on the town's plots.
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { CastlePlan } from './castle-ground';
import { inBox } from './gate-corridor';
import { rallyPoint, walkableNear } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

/**
 * `rallyPoint`, but just outside the front Gate when that point lies inside the walls of `castle`: the town fills them, and
 * an army standing there would be in the way of its own buildings.
 */
export function castleRally(world: World, snapshot: RealmSnapshot, castle: CastlePlan | null): TileCoord | null {
  const rally = rallyPoint(world, snapshot);
  if (rally === null || castle === null || !inBox(castle.ward?.box ?? castle.ring, rally.tx, rally.ty)) return rally;
  return walkableNear(world, castle.outside) ?? rally;
}
