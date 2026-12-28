// The objects standing on a map: by id and by tile, and the read-only questions asked about them.
import { Footprint } from './footprint';
import type { GameMap } from './game-map';
import { isKeepDoor } from './keep-door';
import type { MapObject } from './map-object';
import { isGate, ObjectKind } from './object-kind';
import { canCrossTerrain } from './terrain-slope';
import type { TileCoord } from './tile-coord';
import { hasWallWalk } from './wall-kind';
import { isGroundLevel, WalkClass } from './walk-rules';
import { isTower } from './tower-kind';

export class ObjectIndex {
  /** Object id per tile (index ty*width+tx); 0 means free. */
  private readonly occupancy: Int32Array;
  /** Ids only increase and are never reused, so insertion order is ascending id order. */
  private readonly byId = new Map<number, MapObject>();
  /** Water, peaks and cliffs never change. Cache them once for every path search. */
  private readonly blockedTerrain: Uint8Array;

  /** An empty index for `map`. */
  public constructor(private readonly map: GameMap) {
    this.occupancy = new Int32Array(map.width * map.height);
    this.blockedTerrain = new Uint8Array(map.width * map.height);
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        if (!canCrossTerrain(map, tx, ty)) this.blockedTerrain[ty * map.width + tx] = 1;
      }
    }
  }

  /** Number of objects in the index. */
  public get count(): number {
    return this.byId.size;
  }

  /** The object with `id`, or undefined when there is none. */
  public objectById(id: number): MapObject | undefined {
    return this.byId.get(id);
  }

  /** The object covering tile (tx, ty), or undefined when the tile is free or outside the map. */
  public objectAt(tx: number, ty: number): MapObject | undefined {
    if (!this.map.inBounds(tx, ty)) return undefined;
    const id = this.occupancy[ty * this.map.width + tx];
    return id === 0 ? undefined : this.byId.get(id);
  }

  /** Swaps the stored object with `next`'s id for `next` (same footprint; a capture changes only its owner, a raised wall its kind). */
  public replace(next: MapObject): void {
    if (!this.byId.has(next.id)) throw new RangeError(`no object ${next.id}`);
    this.byId.set(next.id, next);
  }

  /** All objects in ascending id order. Do not add or remove objects while iterating. */
  public objects(): Iterable<MapObject> {
    return this.byId.values();
  }

  /** Whether a walker on the ground may stand on tile (tx, ty): its walk class is Ground or Stairs. */
  public isWalkable(tx: number, ty: number): boolean {
    return isGroundLevel(this.walkClass(tx, ty));
  }

  /** Whether the terrain itself is passable, ignoring objects for breach searches. */
  public isPassable(tx: number, ty: number): boolean {
    return this.map.inBounds(tx, ty) && this.blockedTerrain[ty * this.map.width + tx] === 0;
  }

  /**
   * What tile (tx, ty) is to a walker: Blocked outside the map, on water, cliffs, peaks and under most buildings; Ground when free or
   * under a tree or stump; Stairs under stairs and gates (a gate in a wall leads up onto it); Top (the wall walk) under a wall that has one (a thin wall is Blocked); Lookout under a tower;
   * KeepRoof under a keep, KeepDoor on its two tiles behind the door.
   */
  public walkClass(tx: number, ty: number): WalkClass {
    if (!this.isPassable(tx, ty)) return WalkClass.Blocked;
    const id = this.occupancy[ty * this.map.width + tx];
    if (id === 0) return WalkClass.Ground;
    const object = this.byId.get(id);
    const kind = object?.kind;
    if (kind === undefined || kind === ObjectKind.Tree || kind === ObjectKind.Stump) return WalkClass.Ground;
    if (kind === ObjectKind.Stairs || isGate(kind)) return WalkClass.Stairs;
    if (isTower(kind)) return WalkClass.Lookout;
    if (object?.kind === ObjectKind.Keep) return isKeepDoor(tx - object.tx, ty - object.ty) ? WalkClass.KeepDoor : WalkClass.KeepRoof;
    return hasWallWalk(kind) ? WalkClass.Top : WalkClass.Blocked;
  }

  /** The walkable tiles sharing an edge with object `objectId`, row by row; [] for an unknown id. */
  public accessTiles(objectId: number): TileCoord[] {
    const object = this.byId.get(objectId);
    if (!object) return [];
    const edge = Footprint.of(object.kind, object.tx, object.ty).edgeNeighbours();
    return [...edge].filter((tile) => this.isWalkable(tile.tx, tile.ty));
  }

  /** True when no object covers any tile of `footprint`. Assumes the footprint is in bounds. */
  public isFree(footprint: Footprint): boolean {
    for (const tile of footprint.tiles()) {
      if (this.occupancy[tile.ty * this.map.width + tile.tx] !== 0) return false;
    }
    return true;
  }

  /** Records `object` on its (in-bounds, free) footprint. Its id must be larger than every id seen so far. */
  public insert(object: MapObject): void {
    this.byId.set(object.id, object);
    this.fill(Footprint.of(object.kind, object.tx, object.ty), object.id);
  }

  /** Forgets `object` and frees its footprint. */
  public remove(object: MapObject): void {
    this.fill(Footprint.of(object.kind, object.tx, object.ty), 0);
    this.byId.delete(object.id);
  }

  /** Writes `id` (0 frees) into every tile of an in-bounds footprint. */
  private fill(footprint: Footprint, id: number): void {
    for (const tile of footprint.tiles()) this.occupancy[tile.ty * this.map.width + tile.tx] = id;
  }
}
