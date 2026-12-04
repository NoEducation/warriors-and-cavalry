// Ground height under a world position: the tile's mean for things that follow the terrain loosely (the camera
// focus), or blended from its corners for things drawn on the ground (reach bands).
import type { GameMap } from '../sim/game-map';

/** Mean height of the tile under world (x, z), clamped to the map; positions off the map use the nearest edge tile. */
export function groundHeightAt(map: GameMap, x: number, z: number): number {
  const tx = Math.min(map.width - 1, Math.max(0, Math.floor(x)));
  const ty = Math.min(map.height - 1, Math.max(0, Math.floor(z)));
  return map.tileHeight(tx, ty);
}

/** The ground height at world (x, z), blended from the corner heights of the tile under it; clamped to the map. */
export function groundAt(map: GameMap, x: number, z: number): number {
  const cx = Math.min(Math.max(x, 0), map.width - 1e-4);
  const cz = Math.min(Math.max(z, 0), map.height - 1e-4);
  const tx = Math.floor(cx);
  const ty = Math.floor(cz);
  const fx = cx - tx;
  const fz = cz - ty;
  const top = map.heightAt(tx, ty) * (1 - fx) + map.heightAt(tx + 1, ty) * fx;
  const bottom = map.heightAt(tx, ty + 1) * (1 - fx) + map.heightAt(tx + 1, ty + 1) * fx;
  return top * (1 - fz) + bottom * fz;
}
