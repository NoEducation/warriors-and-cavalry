// What an attack group goes for: the nearest enemy building, castle pieces last, else the enemy Keep.
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

/** Kinds an attack passes over while any other enemy building stands near. */
const CASTLE_PIECES: readonly ObjectKind[] = Object.freeze([ObjectKind.Wall, ObjectKind.Gate, ObjectKind.Stairs]);

/** Kinds that guard a gathering building: an enemy one within `AI_CONFIG.exposedRadius` tiles makes it not exposed. */
const GUARDS: readonly ObjectKind[] = Object.freeze([ObjectKind.Wall, ObjectKind.Gate, ObjectKind.Tower]);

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

/**
 * The id of the building a group centred on `centre` attacks. With `raidsEconomy`, first the nearest exposed enemy
 * gathering building (see `AI_CONFIG.exposedRadius`; lowest id on a tie). Else the standing enemy building nearest it
 * within `AI_CONFIG.castleSkipRadius` tiles, walls, gates and stairs only when nothing else is within that radius
 * (lowest id on a tie); else the enemy Keep; null when there is none.
 */
export function attackTarget(
  world: World,
  snapshot: RealmSnapshot,
  centre: TileCoord,
  raidsEconomy: boolean,
): number | null {
  if (raidsEconomy) {
    const raid = exposedGatherer(world, snapshot, centre);
    if (raid !== null) return raid.id;
  }
  const limit = AI_CONFIG.castleSkipRadius * AI_CONFIG.castleSkipRadius;
  let other: MapObject | null = null;
  let otherDistance = 0;
  let piece: MapObject | null = null;
  let pieceDistance = 0;
  for (const building of snapshot.enemyBuildings) {
    if (world.buildingHitPoints(building.id) === null) continue;
    const at = centreOf(building);
    const distance = (at.tx - centre.tx) ** 2 + (at.ty - centre.ty) ** 2;
    if (distance > limit) continue;
    if (CASTLE_PIECES.includes(building.kind)) {
      if (piece === null || distance < pieceDistance) [piece, pieceDistance] = [building, distance];
    } else if (other === null || distance < otherDistance) {
      [other, otherDistance] = [building, distance];
    }
  }
  return (other ?? piece ?? snapshot.enemyKeep)?.id ?? null;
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
