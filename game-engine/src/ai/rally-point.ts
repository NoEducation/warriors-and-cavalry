// Where an attack group gathers: a walkable tile a short way from the own Keep toward the enemy Keep.
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { WalkClass } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';

/** Rings searched around the aimed-at tile for walkable ground. */
const SEARCH_RINGS = 16;

/**
 * The walkable ground tile `AI_CONFIG.rallyDistance` tiles from the own Keep's centre toward the enemy Keep (the
 * first `WalkClass.Ground` tile ring by ring around that point); null without both Keeps.
 */
export function rallyPoint(world: World, snapshot: RealmSnapshot): TileCoord | null {
  const own = snapshot.keep;
  const enemy = snapshot.enemyKeep;
  if (own === null || enemy === null) return null;
  const from = centreOf(own);
  const to = centreOf(enemy);
  const dx = to.tx - from.tx;
  const dy = to.ty - from.ty;
  const length = Math.sqrt(dx * dx + dy * dy);
  const reach = Math.min(AI_CONFIG.rallyDistance, length);
  const ax = length === 0 ? from.tx : from.tx + Math.floor((dx * reach) / length + 0.5);
  const ay = length === 0 ? from.ty : from.ty + Math.floor((dy * reach) / length + 0.5);
  for (let ring = 0; ring <= SEARCH_RINGS; ring++) {
    for (let ty = ay - ring; ty <= ay + ring; ty++) {
      for (let tx = ax - ring; tx <= ax + ring; tx++) {
        if (Math.max(Math.abs(tx - ax), Math.abs(ty - ay)) !== ring) continue;
        if (world.map.inBounds(tx, ty) && world.walkClass(tx, ty) === WalkClass.Ground) return { tx, ty };
      }
    }
  }
  return null;
}

/** The tile at the middle of `building`'s footprint (rounded down). */
export function centreOf(building: MapObject): TileCoord {
  const info = OBJECT_KINDS[building.kind];
  return { tx: building.tx + Math.floor(info.width / 2), ty: building.ty + Math.floor(info.height / 2) };
}
