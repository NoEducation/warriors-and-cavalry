// Full armies besiege the Keep. Small parties raid exposed producers first.
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import { WALK_WALLS } from '../sim/wall-kind';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';
import { TOWER_KINDS } from '../sim/tower-kind';

/** Kinds that guard a gathering building: an enemy one within `AI_CONFIG.exposedRadius` tiles makes it not exposed. */
const GUARDS: readonly ObjectKind[] = Object.freeze([...WALK_WALLS, ObjectKind.Gate, ObjectKind.GreatGate, ...TOWER_KINDS]);

/** Max of |dx|, |dy| between the footprints of `a` and `b` (0 when they touch or overlap). */
function footprintGap(a: MapObject, b: MapObject): number {
  const ia = OBJECT_KINDS[a.kind];
  const ib = OBJECT_KINDS[b.kind];
  const dx = Math.max(a.tx - (b.tx + ib.width - 1), b.tx - (a.tx + ia.width - 1), 0);
  const dy = Math.max(a.ty - (b.ty + ib.height - 1), b.ty - (a.ty + ia.height - 1), 0);
  return Math.max(dx, dy);
}

/** The standing enemy gathering building nearest `centre` with no guard near it (lowest id on a tie); else null. */
function exposedGatherer(world: World, snapshot: RealmSnapshot, centre: TileCoord): MapObject | null {
  const standing = snapshot.enemyBuildings.filter((b) => world.buildingHitPoints(b.id) !== null);
  const guards = standing.filter((b) => GUARDS.includes(b.kind));
  let best: MapObject | null = null;
  let bestDistance = 0;
  for (const building of standing) {
    if (!OBJECT_KINDS[building.kind].gathering) continue;
    if (guards.some((guard) => footprintGap(building, guard) <= AI_CONFIG.exposedRadius)) continue;
    const at = centreOf(building);
    const distance = (at.tx - centre.tx) ** 2 + (at.ty - centre.ty) ** 2;
    if (best === null || distance < bestDistance) [best, bestDistance] = [building, distance];
  }
  return best;
}

/** Prefer exposed gatherers on raids, then the nearest economic building. Break ties by ascending id. */
export function attackTarget(
  world: World,
  snapshot: RealmSnapshot,
  centre: TileCoord,
  raidsEconomy: boolean,
): number | null {
  const keep = snapshot.enemyKeep?.id ?? null;
  if (!raidsEconomy && keep !== null) return keep;
  const exposed = exposedGatherer(world, snapshot, centre);
  if (exposed) return exposed.id;
  let best = keep;
  let nearest = Infinity;
  for (const building of snapshot.enemyBuildings) {
    const { kind } = building;
    if (!OBJECT_KINDS[kind].production && kind !== ObjectKind.Hovel) continue;
    if (world.buildingHitPoints(building.id) === null) continue;
    const at = centreOf(building);
    const distance = (at.tx - centre.tx) ** 2 + (at.ty - centre.ty) ** 2;
    if (distance < nearest) [best, nearest] = [building.id, distance];
  }
  return best;
}

/** True when the building `id` still stands, can be attacked and belongs to an enemy in `snapshot`. */
export function targetStands(world: World, snapshot: RealmSnapshot, id: number): boolean {
  return world.buildingHitPoints(id) !== null && snapshot.enemyBuildings.some((building) => building.id === id);
}

/** The middle tile of `units` (rounded down); (0, 0) for none. */
export function groupCentre(units: readonly UnitView[]): TileCoord {
  if (units.length === 0) return { tx: 0, ty: 0 };
  let tx = 0;
  let ty = 0;
  for (const unit of units) {
    tx += unit.tx;
    ty += unit.ty;
  }
  return { tx: Math.floor(tx / units.length), ty: Math.floor(ty / units.length) };
}
