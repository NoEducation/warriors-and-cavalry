// Picking the wall walk under a screen ray: walls and towers stand above the terrain, so a ray that passes over a
// wall top first would otherwise pick the ground behind it. No three.js; tested in Node.
import type { TileCoord } from '../sim/tile-coord';
import { isTopLevel } from '../sim/walk-rules';
import type { World } from '../sim/world';
import type { Vec3 } from './heightfield-raycast';
import { walkHeight } from './walk-height';

/** Wall pick tuning; frozen, tune by editing the source. */
export const WALL_PICK_CONFIG = Object.freeze({
  /** Highest a wall walk stands above the ground the ray hits; sampling starts where the ray is this high. */
  maxRise: 5,
  /** Distance between samples along the ray, in tiles. */
  step: 0.05,
  /** How far a sample may be above the walk and still count, so the ray grazing the parapet picks the wall. */
  slack: 0.35,
});

/** One wall walk tile and how high it stands. */
export interface WallTopHit extends TileCoord {
  readonly height: number;
}

/**
 * The first top-level tile (a wall top, a tower or the keep roof) the ray from `origin` along the unit vector `dir` passes through
 * at or below its walk height (plus `slack`), before reaching the ground at distance `groundDistance`; null when it
 * meets none. `groundHeight` is the height of the ground hit, which bounds where sampling starts.
 */
export function raycastWallTop(world: World, origin: Vec3, dir: Vec3, groundDistance: number, groundHeight: number): WallTopHit | null {
  const c = WALL_PICK_CONFIG;
  if (!(dir.y < 0) || !Number.isFinite(groundDistance)) return null;
  const start = Math.max(0, (groundHeight + c.maxRise - origin.y) / dir.y);
  for (let t = start; t <= groundDistance; t += c.step) {
    const x = origin.x + dir.x * t;
    const z = origin.z + dir.z * t;
    const tx = Math.floor(x);
    const ty = Math.floor(z);
    if (!world.map.inBounds(tx, ty) || !isTopLevel(world.walkClass(tx, ty))) continue;
    const height = walkHeight(world, tx, ty);
    if (origin.y + dir.y * t <= height + c.slack) return { tx, ty, height };
  }
  return null;
}

/**
 * The wall walk tiles joined to (tx, ty), corners included (wall runs join at their corners), nearest first, at most
 * `limit`; [] when (tx, ty) is not a wall top.
 */
export function wallRun(world: World, tx: number, ty: number, limit: number): TileCoord[] {
  const isTop = (x: number, y: number): boolean => world.map.inBounds(x, y) && isTopLevel(world.walkClass(x, y));
  if (!isTop(tx, ty)) return [];
  const seen = new Set<number>([ty * world.map.width + tx]);
  const run: TileCoord[] = [{ tx, ty }];
  for (let i = 0; i < run.length && run.length < limit; i++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = run[i].tx + dx;
        const y = run[i].ty + dy;
        const key = y * world.map.width + x;
        if (seen.has(key) || !isTop(x, y) || run.length >= limit) continue;
        seen.add(key);
        run.push({ tx: x, ty: y });
      }
    }
  }
  return run;
}
