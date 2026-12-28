// Check routes from the actual spawn tile, including the finished defences and this think's other sites.
import { firstAccessTile } from '../sim/access-order';
import type { Footprint } from '../sim/footprint';
import { type HomeArea, tileInArea } from '../sim/home-area';
import type { MapObject } from '../sim/map-object';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import { ownerWalkClass } from '../sim/owner-walk-class';
import type { TileCoord } from '../sim/tile-coord';
import { isGroundLevel } from '../sim/walk-rules';
import type { World } from '../sim/world';
import type { CastleGround } from './castle-ground';
import { rallyPoint } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

const DOORS: readonly ObjectKind[] = [ObjectKind.Barracks, ObjectKind.SiegeWorkshop];
const STEPS: readonly (readonly [number, number])[] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

interface Routes {
  readonly out: boolean;
  readonly reaches: (tile: TileCoord) => boolean;
  /** Where people step out of `building`; null when every side is built over. */
  readonly exit: (building: MapObject) => TileCoord | null;
}

/** Preserve existing routes and require access to new sites. A null candidate tests the ring itself. */
export function keepsHomeOpen(
  world: World,
  snapshot: RealmSnapshot,
  planned: readonly Footprint[],
  candidate: Footprint | null,
  ring: CastleGround | null = null,
): boolean {
  const area = world.homeAreas.find((a) => a.slot === snapshot.slot);
  const keep = snapshot.keep;
  if (area === undefined || keep === null) return true;
  const sites = candidate ? [...planned, candidate] : planned;
  const after = routes(world, snapshot.slot, area, keep, sites, ring);
  // Only repeat the fill when a route is missing. An already isolated site must not veto all future building, nor must
  // a route that the reserved ring itself cuts: only the ring's own check answers for that one.
  let previous: Routes | undefined;
  const before = (): Routes => previous ??= routes(world, snapshot.slot, area, keep, planned, candidate === null ? null : ring);
  if (!after.out) return !before().out;
  for (const site of sites) {
    if (![...site.edgeNeighbours()].some(after.reaches)) return false;
  }
  // Whoever stands at the edge of a new site walks off it, for a tile built over counts as ground to them.
  const walksOn = ({ tx, ty }: TileCoord): boolean => after.reaches({ tx, ty }) ||
    (candidate !== null && candidate.covers(tx, ty) && STEPS.some(([dx, dy]) => after.reaches({ tx: tx + dx, ty: ty + dy })));
  // An open door on the other side of a farm cannot help a carrier trapped between buildings.
  for (const worker of world.peasants()) {
    // A worker crossing a reserved wall line can still leave it before the wall goes up.
    if (worker.owner !== snapshot.slot || ring?.holds(worker.nextTx, worker.nextTy)) continue;
    const tile = { tx: worker.nextTx, ty: worker.nextTy };
    if (!walksOn(tile) && before().reaches(tile)) return false;
  }
  // An army shut in between farms can never march, nor can one that gathers there; a site on the very spot moves it.
  const rally = rallyPoint(world, snapshot);
  const gathering = rally === null || sites.some((site) => site.covers(rally.tx, rally.ty)) ? [] : [rally];
  for (const { tx, ty } of [...snapshot.soldiers, ...gathering]) {
    if (ring?.holds(tx, ty) || !isGroundLevel(world.walkClass(tx, ty))) continue;
    if (!walksOn({ tx, ty }) && before().reaches({ tx, ty })) return false;
  }
  for (const building of snapshot.buildings) {
    if (!DOORS.includes(building.kind) && !OBJECT_KINDS[building.kind].production) continue;
    const tiles = world.accessTiles(building.id);
    if (!tiles.some(after.reaches) && tiles.some(before().reaches)) return false;
    // Soldiers always step out at the same side, whichever other side is still open.
    if (DOORS.includes(building.kind) && !leaves(after, building) && leaves(before(), building)) return false;
  }
  return true;
}

/** True when whoever steps out of `building` can walk home from there. */
function leaves(routes: Routes, building: MapObject): boolean {
  const exit = routes.exit(building);
  return exit !== null && routes.reaches(exit);
}

/** Flood the home area from the keep exit workers will use once the proposed sites stand. */
function routes(
  world: World,
  slot: number,
  area: HomeArea,
  keep: MapObject,
  blocked: readonly Footprint[],
  ring: CastleGround | null,
): Routes {
  const side = 2 * area.radius + 1;
  const [x0, y0] = [area.cx - area.radius, area.cy - area.radius];
  const walk = ownerWalkClass(world, slot);
  const seen = new Uint8Array(side * side);
  const queue: number[] = [];
  const open = (tx: number, ty: number): boolean => {
    if (!world.map.inBounds(tx, ty) || !isGroundLevel(walk(tx, ty))) return false;
    if (ring && !ring.passes(tx, ty) && ring.holds(tx, ty)) return false;
    return !blocked.some((site) => site.covers(tx, ty));
  };
  const visit = (tx: number, ty: number): void => {
    const index = (ty - y0) * side + (tx - x0);
    if (seen[index] || !open(tx, ty)) return;
    seen[index] = 1;
    queue.push(index);
  };
  const accessTiles = (id: number): TileCoord[] => world.accessTiles(id).filter((t) => open(t.tx, t.ty));
  const exit = (building: MapObject): TileCoord | null => firstAccessTile({ map: world.map, accessTiles }, building);
  const spawn = exit(keep);
  if (spawn && tileInArea(area, spawn.tx, spawn.ty)) visit(spawn.tx, spawn.ty);
  let out = false;
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head]!;
    const tx = x0 + (index % side);
    const ty = y0 + Math.floor(index / side);
    for (const [dx, dy] of STEPS) {
      if (tileInArea(area, tx + dx, ty + dy)) visit(tx + dx, ty + dy);
      else if (!out && open(tx + dx, ty + dy)) out = true;
    }
  }
  const reaches = ({ tx, ty }: TileCoord): boolean =>
    tileInArea(area, tx, ty) ? seen[(ty - y0) * side + tx - x0] === 1 : open(tx, ty);
  return { out, reaches, exit };
}
