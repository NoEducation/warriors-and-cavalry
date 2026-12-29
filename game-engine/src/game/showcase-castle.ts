// The castle on the start screen's map: a gothic keep behind great walls, its garrison on them, and the farms outside. It is built
// with the game's own commands, so it always looks as the game's buildings do.
import { LocalInbox } from '../multiplayer/local-inbox';
import type { AdminResult } from '../sim/admin-command';
import type { Facing } from '../sim/facing';
import { ObjectKind as K } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { UnitKind } from '../sim/unit-kind';
import type { World } from '../sim/world';
import type { CommandResult } from '../sim/world-command';

/** The ring of walls: this many tiles from the middle to the west and east, and to the north and south. */
const HALF = Object.freeze({ x: 10, y: 7 });

/** A building, its lowest corner counted from the castle's middle. */
type Piece = readonly [kind: K, dx: number, dy: number, facing?: Facing];

/** Everything but the walls and the Keep; frozen, tune by looking at the start screen. The gate looks north, to the sea. */
const PIECES: readonly Piece[] = Object.freeze<Piece[]>([
  [K.RoundTower, -11, -8], [K.RoundTower, 10, -8], [K.RoundTower, -11, 7], [K.RoundTower, 10, 7],
  [K.GreatGate, -1, -8, 'north'], [K.Tower, -3, -8], [K.Tower, 1, -8],
  [K.Tower, -11, -1], [K.Tower, 10, -1], [K.Tower, -1, 7],
  [K.Stairs, -6, -6, 'north'], [K.Stairs, 5, -6, 'north'], [K.Stairs, -6, 6, 'south'], [K.Stairs, 5, 6, 'south'],
  [K.Barracks, 6, -3], [K.Blacksmith, 7, 1], [K.Armourer, 7, 4],
  [K.Hovel, -9, -5], [K.Hovel, -6, -4], [K.Hovel, -9, -2], [K.Hovel, -9, 1], [K.Hovel, -9, 4], [K.Hovel, -6, 2],
  [K.WheatFarm, -8, 9], [K.WheatFarm, -3, 9], [K.WheatFarm, -17, 1], [K.Hovel, -14, -2], [K.WoodcutterHut, 12, -6],
]);

/** Soldiers, each on a tile counted from the castle's middle. */
const GARRISON: ReadonlyArray<readonly [UnitKind, ReadonlyArray<readonly [number, number]>]> = [
  [UnitKind.Archer, [[-8, -7], [-5, -7], [5, -7], [8, -7], [-10, -4], [10, -4], [-10, 3], [10, 3], [-7, 7], [-3, 7], [3, 7], [7, 7]]],
  [UnitKind.Spearman, [[-3, -10], [2, -10], [-2, -5], [1, -5]]],
  [UnitKind.MountedKnight, [[-1, -11], [0, -11], [-1, -13], [0, -13], [-1, -15], [0, -15]]],
];

/**
 * Raises the castle round `middle` for slot 0. A piece the ground refuses is left out. Returns why, for each of those (none on
 * the showcase map). For a world that is only shown: it uses the admin commands.
 */
export function raiseShowcaseCastle(world: World, middle: TileCoord): readonly string[] {
  const { tx, ty } = middle;
  const inbox = new LocalInbox();
  const refused: string[] = [];
  const note = (what: string, result: CommandResult | AdminResult): void => void (result.ok || refused.push(`${what}: ${result.reason}`));
  note('resources', world.applyAdmin({ type: 'setUnlimited', unlimited: true }));
  note('technologies', world.applyAdmin({ type: 'finishResearch' }));
  const keep = inbox.submit(world, 0, { type: 'placeBuilding', kind: K.Keep, tx: tx - 2, ty: ty - 2 });
  note('keep', keep);
  // First the corner tower, then the gothic keep.
  if (keep.ok) for (let stage = 0; stage < 2; stage++) note('keep stage', inbox.submit(world, 0, { type: 'upgradeKeep', objectId: keep.object.id }));
  const [stairs, others] = [PIECES.filter(([kind]) => kind === K.Stairs), PIECES.filter(([kind]) => kind !== K.Stairs)];
  const place = ([kind, dx, dy, facing]: Piece): void =>
    note(`building ${kind} at ${dx}, ${dy}`, inbox.submit(world, 0, { type: 'placeBuilding', kind, tx: tx + dx, ty: ty + dy, ...(facing ? { facing } : {}) }));
  others.forEach(place);
  for (const tile of wallTiles(world, middle)) {
    note(`wall at ${tile.tx - tx}, ${tile.ty - ty}`, inbox.submit(world, 0, { type: 'placeWallLine', kind: K.GreatWall, fromTx: tile.tx, fromTy: tile.ty, toTx: tile.tx, toTy: tile.ty }));
  }
  stairs.forEach(place);
  for (const [unitKind, places] of GARRISON) {
    for (const [dx, dy] of places) note(`unit ${unitKind} at ${dx}, ${dy}`, world.applyAdmin({ type: 'placeUnits', owner: 0, unitKind, count: 1, tx: tx + dx, ty: ty + dy }));
  }
  return refused;
}

/** The tiles of the ring round `middle` that no tower or gate stands on. */
function wallTiles(world: World, { tx, ty }: TileCoord): TileCoord[] {
  const ring: TileCoord[] = [];
  for (let dx = -HALF.x; dx <= HALF.x; dx++) ring.push({ tx: tx + dx, ty: ty - HALF.y }, { tx: tx + dx, ty: ty + HALF.y });
  for (let dy = 1 - HALF.y; dy < HALF.y; dy++) ring.push({ tx: tx - HALF.x, ty: ty + dy }, { tx: tx + HALF.x, ty: ty + dy });
  return ring.filter((tile) => world.objectAt(tile.tx, tile.ty) === undefined);
}
