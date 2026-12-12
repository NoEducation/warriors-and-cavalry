// Whether the computer's buildings leave its home open: one flood fill from the Keep's door to the home area's border.
import type { Footprint } from '../sim/footprint';
import { type HomeArea, tileInArea } from '../sim/home-area';
import type { MapObject } from '../sim/map-object';
import { ObjectKind } from '../sim/object-kind';
import { ownerWalkClass } from '../sim/owner-walk-class';
import { isGroundLevel, type WalkClassOf } from '../sim/walk-rules';
import type { World } from '../sim/world';
import type { RealmSnapshot } from './realm-snapshot';

/** The kinds that must keep a reachable access tile: new peasants step out of a Keep, new soldiers out of a Barracks. */
const DOORS: readonly ObjectKind[] = [ObjectKind.Keep, ObjectKind.Barracks];
/** The four straight steps, in a fixed order (diagonals add no reach: one is allowed only past two open sides). */
const STEPS: readonly (readonly [number, number])[] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

/**
 * True when building `candidate` (with this think's `planned` footprints) still lets the slot's ground walkers get
 * from its Keep's access tiles to the border of its home area, and every own Keep and Barracks keeps an access tile
 * reached on the way (or lying outside the area). Walkability is the game's own as the slot sees it: an own Gate is
 * passable, Walls, Towers and other players' Gates are not. True without a Keep or a home area, and true when the way
 * out is closed already without `candidate`: then it does not close it, and refusing every site would only stop the
 * builder. One or two breadth-first fills bounded by the home area: call once per placement candidate that passed the
 * cheap checks, never per scanned tile.
 */
export function keepsHomeOpen(
  world: World,
  snapshot: RealmSnapshot,
  planned: readonly Footprint[],
  candidate: Footprint,
): boolean {
  const area = world.homeAreas.find((a) => a.slot === snapshot.slot);
  const keep = snapshot.keep;
  if (area === undefined || keep === null) return true;
  return opensOut(world, snapshot, area, keep, [...planned, candidate]) ||
    !opensOut(world, snapshot, area, keep, planned);
}

/** The fill of `keepsHomeOpen` with `blocked` counted as built: whether it reaches out and every door is reached. */
function opensOut(
  world: World,
  snapshot: RealmSnapshot,
  area: HomeArea,
  keep: MapObject,
  blocked: readonly Footprint[],
): boolean {
  const side = 2 * area.radius + 1;
  const [x0, y0] = [area.cx - area.radius, area.cy - area.radius];
  const walk = ownerWalkClass(world, snapshot.slot);
  const seen = new Uint8Array(side * side);
  const queue: number[] = [];
  const visit = (tx: number, ty: number): void => {
    if (!open(area, walk, blocked, tx, ty)) return;
    const index = (ty - y0) * side + (tx - x0);
    if (seen[index] === 1) return;
    seen[index] = 1;
    queue.push(index);
  };
  for (const tile of world.accessTiles(keep.id)) visit(tile.tx, tile.ty);
  let out = false;
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head]!;
    const tx = x0 + (index % side);
    const ty = y0 + Math.floor(index / side);
    for (const [dx, dy] of STEPS) {
      if (tileInArea(area, tx + dx, ty + dy)) visit(tx + dx, ty + dy);
      else out = true;
    }
  }
  if (!out) return false;
  const reached = (door: MapObject): boolean => world.accessTiles(door.id).some((tile) => {
    if (!tileInArea(area, tile.tx, tile.ty)) return !blocked.some((f) => f.covers(tile.tx, tile.ty));
    return seen[(tile.ty - y0) * side + (tile.tx - x0)] === 1;
  });
  return snapshot.buildings.every((building) => !DOORS.includes(building.kind) || reached(building));
}

/** True when tile (tx, ty) lies in `area`, a ground walker of the slot may stand on it, and no `blocked` covers it. */
function open(area: HomeArea, walk: WalkClassOf, blocked: readonly Footprint[], tx: number, ty: number): boolean {
  if (!tileInArea(area, tx, ty) || !isGroundLevel(walk(tx, ty))) return false;
  return !blocked.some((footprint) => footprint.covers(tx, ty));
}
