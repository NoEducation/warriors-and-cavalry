// What an attack group goes for: the nearest enemy building, castle pieces last, else the enemy Keep.
import type { MapObject } from '../sim/map-object';
import { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

/** Kinds an attack passes over while any other enemy building stands near. */
const CASTLE_PIECES: readonly ObjectKind[] = Object.freeze([ObjectKind.Wall, ObjectKind.Gate, ObjectKind.Stairs]);

/**
 * The id of the building a group centred on `centre` attacks: the standing enemy building nearest it within
 * `AI_CONFIG.castleSkipRadius` tiles, walls, gates and stairs only when nothing else is within that radius (lowest id
 * on a tie); else the enemy Keep; null when there is none.
 */
export function attackTarget(world: World, snapshot: RealmSnapshot, centre: TileCoord): number | null {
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
