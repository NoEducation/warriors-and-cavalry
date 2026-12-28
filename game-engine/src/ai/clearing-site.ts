// Where a clearing hut goes: a Woodcutter hut site by one tree on the wall ring, nearest that tree first.
import { Footprint } from '../sim/footprint';
import { OBJECT_KINDS, type ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { CastlePlan } from './castle-ground';
import { keepsHomeOpen } from './home-access';
import type { RealmSnapshot } from './realm-snapshot';
import { touchesRing } from './site-checks';
import { hutDistance, treesBefore } from './tree-gaps';

/**
 * A site for a `kind` hut (a Woodcutter hut) within `AI_CONFIG.clearingHutReach` of the tree at tile `near`: the
 * placeable one nearest `near`, then with the fewest trees to fell first (`treesBefore`), that stands on a hut's plot or keeps off what `ring` keeps clear, overlaps none of this think's `planned` footprints and keeps the home open
 * (`keepsHomeOpen`, run for at most `AI_CONFIG.clearingSiteTries` sites). Null when none does. Reads the world only;
 * call for a request that names a tile, at most once per think.
 */
export function clearingSite(
  world: World,
  snapshot: RealmSnapshot,
  ring: CastlePlan | null,
  kind: ObjectKind,
  near: TileCoord,
  planned: readonly Footprint[],
): TileCoord | null {
  const info = OBJECT_KINDS[kind];
  const r = AI_CONFIG.clearingHutReach + Math.max(info.width, info.height);
  const sites: { tile: TileCoord; distance: number; before: number }[] = [];
  for (let ty = near.ty - r; ty <= near.ty + r; ty++) {
    for (let tx = near.tx - r; tx <= near.tx + r; tx++) {
      const before = treesBefore(world, tx, ty, near);
      if (before !== null) sites.push({ tile: { tx, ty }, distance: hutDistance(tx, ty, near), before });
    }
  }
  sites.sort((a, b) => a.distance - b.distance || a.before - b.before);
  let tries = AI_CONFIG.clearingSiteTries;
  for (const { tile } of sites) {
    const plot = ring?.town.has(kind, tile) ?? false;
    if ((!plot && touchesRing(ring, kind, tile, true)) || !world.canPlace(kind, tile.tx, tile.ty, snapshot.slot).ok) continue;
    const footprint = Footprint.of(kind, tile.tx, tile.ty);
    if (planned.some((other) => overlaps(footprint, other))) continue;
    if (keepsHomeOpen(world, snapshot, planned, footprint, ring)) return tile;
    if (--tries === 0) return null;
  }
  return null;
}

/** True when the two footprints share a tile. */
function overlaps(a: Footprint, b: Footprint): boolean {
  return a.tx < b.tx + b.width && b.tx < a.tx + a.width && a.ty < b.ty + b.height && b.ty < a.ty + a.height;
}
