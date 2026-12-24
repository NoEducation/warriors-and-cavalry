// The edge of the walk on top of a wall, tower or keep, as line segments. No scene objects; tested in Node.
import { Footprint } from '../sim/footprint';
import type { MapObject } from '../sim/map-object';
import type { World } from '../sim/world';
import { onRoof, walkHeight } from './walk-height';

/** The four edges of a tile: the neighbour across the edge, then the edge's two corners, all from the tile's corner. */
const EDGES = [
  [0, -1, 0, 0, 1, 0],
  [1, 0, 1, 0, 1, 1],
  [0, 1, 1, 1, 0, 1],
  [-1, 0, 0, 1, 0, 0],
] as const;

/**
 * The ends of the segments round the walk on top of `object` in `world`, as x, y, z triples, two per segment: one loop
 * round each level of it (an upgraded keep has two roofs), drawn in to where soldiers can stand on a keep.
 */
export function walkOutline(world: World, object: MapObject): number[] {
  const points: number[] = [];
  for (const { tx, ty } of Footprint.of(object.kind, object.tx, object.ty).tiles()) {
    const y = walkHeight(world, tx, ty);
    for (const [nx, ny, ax, ay, bx, by] of EDGES) {
      const joined = world.objectAt(tx + nx, ty + ny)?.id === object.id && walkHeight(world, tx + nx, ty + ny) === y;
      if (joined) continue;
      for (const [cx, cy] of [[ax, ay], [bx, by]]) {
        const { x, z } = onRoof(world, tx, ty, { x: tx + cx, z: ty + cy });
        points.push(x, y, z);
      }
    }
  }
  return points;
}
