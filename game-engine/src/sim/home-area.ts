// A player's home area: a circle of tiles around a start spot, and the tests of tiles and footprints against it.
import type { Footprint } from './footprint';
import { HOME_AREA_CONFIG } from './home-area-config';

/** The home area of player slot `slot`: the tiles within `radius` of tile (cx, cy), in integer tile units. */
export interface HomeArea {
  readonly slot: number;
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
}

/** True when tile (tx, ty) lies within `area`'s radius of its centre tile. */
export function tileInArea(area: HomeArea, tx: number, ty: number): boolean {
  return withinRadius(area, tx, ty, area.radius);
}

/** True when tile (tx, ty) lies in the clear core of `area`, kept free of trees and animals. */
export function tileInCore(area: HomeArea, tx: number, ty: number): boolean {
  return withinRadius(area, tx, ty, HOME_AREA_CONFIG.coreRadius);
}

/** True when every tile of `footprint` is in `area`. */
export function footprintInside(area: HomeArea, footprint: Footprint): boolean {
  for (const tile of footprint.tiles()) if (!tileInArea(area, tile.tx, tile.ty)) return false;
  return true;
}

/** True when any tile of `footprint` is in `area`. */
export function footprintTouches(area: HomeArea, footprint: Footprint): boolean {
  for (const tile of footprint.tiles()) if (tileInArea(area, tile.tx, tile.ty)) return true;
  return false;
}

/** True when any area of `areas` has tile (tx, ty) in its core. */
export function tileInAnyCore(areas: readonly HomeArea[], tx: number, ty: number): boolean {
  return areas.some((area) => tileInCore(area, tx, ty));
}

function withinRadius(area: HomeArea, tx: number, ty: number, radius: number): boolean {
  const dx = tx - area.cx;
  const dy = ty - area.cy;
  return dx * dx + dy * dy <= radius * radius;
}
