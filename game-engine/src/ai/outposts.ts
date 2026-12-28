// The computer's outposts: its quarries and iron mines outside the castle walls, grouped by where they stand, and the
// tiles beside them where guards stand.
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import { isGroundLevel } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { CastlePlan } from './castle-ground';
import { inBox } from './gate-corridor';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

/** Mines standing close together, which the same guards watch. */
export interface Outpost {
  /** The mines, ascending id; the first gives the outpost its place. */
  readonly mines: readonly MapObject[];
}

const STEPS: readonly (readonly [number, number])[] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

/** Most tiles looked at for the guards' posts. */
const POST_SEARCH_TILES = 400;

/**
 * The outposts of `snapshot`'s realm in the order of their oldest mine: each mine outside the walls of `castle` joins the
 * first outpost within `AI_CONFIG.outpostSpread` tiles of it, else founds one.
 */
export function outpostsOf(snapshot: RealmSnapshot, castle: CastlePlan | null): Outpost[] {
  const box = castle === null ? null : (castle.ward?.box ?? castle.ring);
  const groups: MapObject[][] = [];
  for (const mine of snapshot.buildings) {
    if (OBJECT_KINDS[mine.kind].ground === null || (box !== null && inBox(box, mine.tx, mine.ty))) continue;
    const group = groups.find(([first]) => tilesApart(first!, mine) <= AI_CONFIG.outpostSpread);
    if (group) group.push(mine);
    else groups.push([mine]);
  }
  return groups.map((mines) => ({ mines }));
}

/** True when `unit` is within `AI_CONFIG.outpostAlarmRadius` tiles (max of |dx|, |dy|) of a mine of `outpost`. */
export function threatens(unit: UnitView, outpost: Outpost): boolean {
  return outpost.mines.some((mine) => tilesApart(unit, centreOf(mine)) <= AI_CONFIG.outpostAlarmRadius);
}

/**
 * Up to `count` tiles for guards beside `outpost`, the nearest to its first mine leading: ground people can walk to from
 * the mine's door, off the mine ground (nothing can be built where somebody stands) and off the planned `castle`.
 */
export function guardPosts(world: World, outpost: Outpost, castle: CastlePlan | null, count: number): TileCoord[] {
  // From the front edge, where the usual view does not hide the guards behind the building.
  const queue = world.accessTiles(outpost.mines[0]!.id).sort((a, b) => b.ty - a.ty || a.tx - b.tx);
  const key = ({ tx, ty }: TileCoord): number => ty * world.map.width + tx;
  const seen = new Set(queue.map(key));
  const { ground } = OBJECT_KINDS[outpost.mines[0]!.kind];
  const posts: TileCoord[] = [];
  for (let head = 0; head < queue.length && head < POST_SEARCH_TILES && posts.length < count; head++) {
    const at = queue[head]!;
    if (world.map.tileAt(at.tx, at.ty) !== ground && !castle?.keepsClear(at.tx, at.ty)) posts.push(at);
    for (const [dx, dy] of STEPS) {
      const next = { tx: at.tx + dx, ty: at.ty + dy };
      if (seen.has(key(next)) || !world.map.inBounds(next.tx, next.ty) || !isGroundLevel(world.walkClass(next.tx, next.ty))) continue;
      seen.add(key(next));
      queue.push(next);
    }
  }
  return posts;
}

/** The larger of the distances along the two axes. */
function tilesApart(a: TileCoord, b: TileCoord): number {
  return Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
}
