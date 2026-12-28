// The rules for where a building may stand: buildable kind, map bounds, mine ground, terrain, free tiles, slope.
import { Footprint } from './footprint';
import type { GameMap } from './game-map';
import { isPeak } from './mountain-lift';
import { OBJECT_KINDS, ObjectKind, type ObjectKindInfo } from './object-kind';
import { isCliff, SLOPE_CONFIG } from './terrain-slope';
import { TileType } from './tiles';
import { hasWallWalk } from './wall-kind';
import type { PlacementCheck, PlacementFailure } from './world-command';
import { isTower } from './tower-kind';

/** How uneven the ground under a building may be. Frozen; tune by editing the values here. */
export const PLACEMENT_CONFIG = Object.freeze({
  /** Allowed corner height range under a footprint, per tile of its longer side (0.6 for 2 x 2, 1.2 for 4 x 4). */
  slopePerTile: 0.3,
  /** The smallest allowed corner height range, so a one-tile piece may stand on ground as uneven as a 2 x 2 building. */
  minSlopeLimit: 0.6,
  /** A tower can span a gradual rise, provided none of its tiles is a cliff. */
  towerRise: 1.2,
});

/** Why a building of a kind may not cover a footprint because of the match (home areas); null when it may. */
export type AreaCheck = (info: ObjectKindInfo, footprint: Footprint) => PlacementFailure | null;

/**
 * Whether a building of `kind` may stand with its footprint starting at (tx, ty) on `map`, where `isFree` says
 * whether an in-bounds footprint is unoccupied and `kindAt` what kind of object covers a tile. Checks, first failure
 * wins: NotBuildable (also for an unknown kind), OutOfBounds, `areaCheck` (home areas, when given),
 * NeedsQuarryGround or NeedsIronOre (kinds that need mine ground), BadTerrain, Occupied, NeedsWall (kinds that lean on a wall), TooSteep. Does
 * not look at resources.
 */
export function checkPlacement(
  map: GameMap,
  kind: ObjectKind,
  tx: number,
  ty: number,
  isFree: (footprint: Footprint) => boolean,
  kindAt: (tx: number, ty: number) => ObjectKind | undefined,
  areaCheck: AreaCheck | null = null,
): PlacementCheck {
  const info: ObjectKindInfo | undefined = OBJECT_KINDS[kind];
  if (!info?.buildable) return { ok: false, reason: 'NotBuildable' };
  const footprint = Footprint.of(kind, tx, ty);
  if (!footprint.inBounds(map)) return { ok: false, reason: 'OutOfBounds' };
  const areaFailure = areaCheck ? areaCheck(info, footprint) : null;
  if (areaFailure) return { ok: false, reason: areaFailure };
  if (info.ground !== null && !allGround(map, footprint, info.ground)) return { ok: false, reason: groundFailure(info.ground) };
  if (info.ground === null && !terrainAllows(map, info, footprint)) return { ok: false, reason: 'BadTerrain' };
  if (!isFree(footprint)) return { ok: false, reason: 'Occupied' };
  if (info.needsWall && !besideWall(footprint, kindAt)) return { ok: false, reason: 'NeedsWall' };
  if (!slopeAllows(map, kind, footprint)) return { ok: false, reason: 'TooSteep' };
  return { ok: true };
}

/** On rock, one-tile castle pieces fit wherever a soldier could stand. Towers and great gates also need a sound base across all four tiles. */
function slopeAllows(map: GameMap, kind: ObjectKind, footprint: Footprint): boolean {
  const { tx, ty, width, height } = footprint;
  const c = PLACEMENT_CONFIG;
  let limit = Math.max(c.minSlopeLimit, c.slopePerTile * Math.max(width, height));
  if (isTower(kind) || kind === ObjectKind.GreatGate) {
    for (const tile of footprint.tiles()) if (isCliff(map, tile.tx, tile.ty)) return false;
    if (isTower(kind)) limit = c.towerRise;
  } else if (OBJECT_KINDS[kind].rockAllowed && map.tileAt(tx, ty) === TileType.Rock) {
    return !isCliff(map, tx, ty);
  }
  const range = footprint.cornerHeightRange(map);
  return range !== null && range.max - range.min <= limit + SLOPE_CONFIG.tolerance;
}

/**
 * Every tile is Grass for grass-only kinds; otherwise Grass or Sand, or also Rock for rock-allowed kinds. Never
 * mine ground (quarry ground, iron ore), which is kept for its mines, and never a mountain peak. Assumes the footprint is in bounds.
 */
function terrainAllows(map: GameMap, info: ObjectKindInfo, footprint: Footprint): boolean {
  for (const tile of footprint.tiles()) {
    const type = map.tileAt(tile.tx, tile.ty);
    if (isPeak(map, tile.tx, tile.ty)) return false;
    if (type === TileType.Grass) continue;
    if (info.grassOnly) return false;
    if (type !== TileType.Sand && !(info.rockAllowed && type === TileType.Rock)) return false;
  }
  return true;
}

/** Why a kind that needs `ground` may not stand where it is not. */
function groundFailure(ground: TileType): PlacementFailure {
  return ground === TileType.IronOre ? 'NeedsIronOre' : 'NeedsQuarryGround';
}

/** True when every tile of the footprint is `ground`. Assumes the footprint is in bounds. */
function allGround(map: GameMap, footprint: Footprint, ground: TileType): boolean {
  for (const tile of footprint.tiles()) {
    if (map.tileAt(tile.tx, tile.ty) !== ground) return false;
  }
  return true;
}

/** True when a tile sharing an edge with the footprint is covered by a Wall or Tower. */
function besideWall(footprint: Footprint, kindAt: (tx: number, ty: number) => ObjectKind | undefined): boolean {
  for (const tile of footprint.edgeNeighbours()) {
    const kind = kindAt(tile.tx, tile.ty);
    if (hasWallWalk(kind) || isTower(kind)) return true;
  }
  return false;
}
