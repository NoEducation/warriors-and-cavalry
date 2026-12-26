// Meshes for every building in a world, each on its earth bank, kept in step with the world's changes.
import * as THREE from 'three';
import { keepStage } from '../sim/keep-stage';
import type { MapObject } from '../sim/map-object';
import { Footprint } from '../sim/footprint';
import { wallScale } from '../sim/stand-height';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import { isPlayerSlot } from '../sim/owner';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { World } from '../sim/world';
import type { BuildingMeshFactory } from './building-mesh-factory';
import { bankMesh } from './building-bank';
import { disposeObject } from './dispose-object';
import { floorHeight } from './floor-height';
import { OwnerBanner } from './owner-banner';
import { JOINING_KINDS, wallJoins } from './wall-joins';
import { WALK_KINDS, wallParapets } from './wall-parapets';
import { WorldChangeQueue } from './world-change-queue';
import type { WorldLayer } from './world-layer';

export class BuildingLayer implements WorldLayer {
  /** Add this to the scene; holds one child per building. */
  public readonly object = new THREE.Group();
  private readonly meshes = new Map<number, THREE.Object3D>();
  private readonly walls = new Map<number, THREE.Object3D>();
  private lastTick = -1;
  private readonly changes: WorldChangeQueue;

  /**
   * Shows the buildings already in `world` and follows its additions and removals, at each `update`, until `dispose`.
   * Never changes the world. Others' buildings are shown as `sight` last saw them.
   */
  public constructor(world: World, private readonly factory: BuildingMeshFactory, private readonly sight: Sight = ALL_SEEN) {
    this.changes = new WorldChangeQueue(world, sight);
    this.changes.standing(world, (object) => this.add(world, object));
  }

  /** Number of buildings currently shown. */
  public get buildingCount(): number {
    return this.meshes.size;
  }

  /** Adds and removes meshes for the buildings placed in or demolished from `world` since the last call. Per frame. */
  public update(world: World): void {
    this.changes.drain((change) => {
      if (change.type === 'added') this.add(world, change.object);
      else if (change.type === 'removed') this.remove(change.object);
      else if (change.type === 'captured' || change.type === 'upgraded') {
        this.remove(change.object);
        this.add(world, change.object);
      }
      // A repair changes no mesh, only a wall's height, which must show even while the game is paused.
      if (change.type === 'repaired') this.lastTick = -1;
      else if (change.type !== 'chopped' && WALK_KINDS.includes(change.object.kind)) this.rejoinAround(world, change.object);
    });
    if (this.lastTick === world.tickCount) return;
    this.lastTick = world.tickCount;
    for (const [id, wall] of this.walls) {
      const object = world.objectById(id);
      if (object && this.sight.seesObject(object)) wall.scale.y = wallScale(world.buildingHitPoints(id));
    }
  }

  /** Stops following the world and frees every building mesh. Call after removing `object` from the scene. */
  public dispose(): void {
    this.changes.dispose();
    for (const mesh of this.meshes.values()) {
      this.object.remove(mesh);
      disposeObject(mesh);
    }
    this.walls.clear();
    this.meshes.clear();
  }

  /** Ignores objects that are not buildings (trees). */
  private add(world: World, object: MapObject): void {
    const info = OBJECT_KINDS[object.kind];
    if (!info.buildable) return;
    const model = this.factory.create(object.kind, object.facing, wallJoins(world, object), wallParapets(world, object), keepStage(object), object.level);
    // Only the masonry shrinks. Keep the terrain bank fixed on sloping ground.
    const mesh = object.kind === ObjectKind.Wall ? new THREE.Group().add(model) : model;
    if (object.kind === ObjectKind.Wall) {
      model.name = 'wall-masonry';
      this.walls.set(object.id, model);
      model.scale.y = wallScale(world.buildingHitPoints(object.id));
    }
    if (world.isWar && isPlayerSlot(object.owner)) OwnerBanner.attach(mesh, object.owner, object.kind, keepStage(object));
    const floor = floorHeight(world.map, object.kind, object.tx, object.ty);
    mesh.position.set(object.tx, floor, object.ty);
    // The earth bank is a child, so it moves and is disposed with the building.
    mesh.add(bankMesh(world.map, object.kind, object.tx, object.ty, floor));
    this.meshes.set(object.id, mesh);
    this.object.add(mesh);
  }

  /**
   * Remakes the Wall and Gate meshes beside the footprint of `piece` (a castle piece the walk goes on into), which was
   * just added or removed, so they reach across to a Tower and drop or raise their battlements on that side.
   */
  private rejoinAround(world: World, piece: MapObject): void {
    for (const { tx, ty } of Footprint.of(piece.kind, piece.tx, piece.ty).edgeNeighbours()) {
      const neighbour = world.objectAt(tx, ty);
      if (!neighbour || !JOINING_KINDS.includes(neighbour.kind) || !this.meshes.has(neighbour.id)) continue;
      this.remove(neighbour);
      this.add(world, neighbour);
    }
  }

  private remove(object: MapObject): void {
    const mesh = this.meshes.get(object.id);
    if (!mesh) return;
    this.walls.delete(object.id);
    this.meshes.delete(object.id);
    this.object.remove(mesh);
    disposeObject(mesh);
  }
}
