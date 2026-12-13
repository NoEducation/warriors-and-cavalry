// The rings the site finder walks: their centre, how far they reach per kind, their tiles and where a walk starts.
import type { HomeArea } from '../sim/home-area';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import { hash2 } from '../sim/rng';
import type { TileType } from '../sim/tiles';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { RealmSnapshot } from './realm-snapshot';

/** The Keep's centre tile, or the home area's centre before the Keep stands. */
export function searchCentre(area: HomeArea, snapshot: RealmSnapshot): TileCoord {
  const keep = snapshot.keep;
  if (keep === null) return { tx: area.cx, ty: area.cy };
  const size = OBJECT_KINDS[keep.kind];
  return { tx: keep.tx + Math.floor(size.width / 2), ty: keep.ty + Math.floor(size.height / 2) };
}

/** The last ring searched for `kind`: the area radius for home kinds, farther for gatherers. */
export function searchRadius(kind: ObjectKind, area: HomeArea): number {
  const info = OBJECT_KINDS[kind];
  if (info.ground !== null) return area.radius * 2;
  if (kind === ObjectKind.WheatFarm || kind === ObjectKind.WoodcutterHut) return Math.floor((area.radius * 3) / 2);
  return area.radius;
}

/** The tiles of ring `r` around `centre`, row by row. */
export function ringTiles(centre: TileCoord, r: number): TileCoord[] {
  const tiles: TileCoord[] = [];
  for (let ty = centre.ty - r; ty <= centre.ty + r; ty++) {
    for (let tx = centre.tx - r; tx <= centre.tx + r; tx++) {
      if (Math.max(Math.abs(tx - centre.tx), Math.abs(ty - centre.ty)) === r) tiles.push({ tx, ty });
    }
  }
  return tiles;
}

/** Where in ring `ring` of `count` tiles a walk starts: `seed` and `slot` pick one of four quadrants per ring. */
export function ringStart(seed: number, slot: number, ring: number, count: number): number {
  return Math.floor((Math.floor(hash2(seed, slot, ring) * 4) * count) / 4);
}

/** True when some tile within `r` (max of |dx|, |dy|) of `centre` is of `ground`. */
export function groundWithin(world: World, ground: TileType, centre: TileCoord, r: number): boolean {
  for (let ty = centre.ty - r; ty <= centre.ty + r; ty++) {
    for (let tx = centre.tx - r; tx <= centre.tx + r; tx++) {
      if (world.map.inBounds(tx, ty) && world.map.tileAt(tx, ty) === ground) return true;
    }
  }
  return false;
}
