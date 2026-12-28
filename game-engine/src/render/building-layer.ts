// Meshes for every building in a world, each on its earth bank, kept in step with the world's changes.
import * as THREE from 'three';
import { keepStage } from '../sim/keep-stage';
import type { MapObject } from '../sim/map-object';
import { wallScale } from '../sim/stand-height';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import { isPlayerSlot } from '../sim/owner';
import { ALL_SEEN, type Sight } from '../sim/sight';
import { isWall } from '../sim/wall-kind';
import type { World } from '../sim/world';
import type { BuildingMeshFactory } from './building-mesh-factory';
import { bankMesh } from './building-bank';
import type { CastleFalls } from './castle-fall/castle-falls';
import { CollapsingBuildings } from './castle-fall/collapsing-buildings';
import { disposeObject } from './dispose-object';
import { floorHeight } from './floor-height';
import { OwnerBanner } from './owner-banner';
import { isFitted, pieceFit } from './piece-fit';
import { JOINING_KINDS, wallJoins } from './wall-joins';
import { WALK_KINDS, wallParapets } from './wall-parapets';
import { WorldChangeQueue } from './world-change-queue';
import type { WorldLayer } from './world-layer';

export class BuildingLayer implements WorldLayer {
  /** Add this to the scene; holds one child per building, and `ruined`. */
  public readonly object = new THREE.Group();
  /** The buildings of fallen castles on their way down; no longer counted as buildings. */
  private readonly ruined = new CollapsingBuildings();
  private readonly meshes = new Map<number, THREE.Object3D>();
  private readonly walls = new Map<number, THREE.Object3D>();
  private lastTick = -1;
  private readonly changes: WorldChangeQueue;

  /**
   * Shows the buildings already in `world` and follows its additions and removals, at each `update`, until `dispose`.
   * Never changes the world. Others' buildings are shown as `sight` last saw them. Those lost with a castle in `falls`
   * burn and come down; without it they are gone at once.
   */
  public constructor(world: World, private readonly factory: BuildingMeshFactory, private readonly sight: Sight = ALL_SEEN, private readonly falls: CastleFalls | null = null) {
    if (falls) this.object.add(this.ruined.object);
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
      else if (change.type === 'removed') this.lose(change.object);
      else if (change.type === 'captured' || change.type === 'upgraded') {
        this.remove(change.object);
        this.add(world, change.object);
      }
      // A repair changes no mesh, only a wall's height, which must show even while the game is paused.
      if (change.type === 'repaired') this.lastTick = -1;
      else if (change.type !== 'chopped' && OBJECT_KINDS[change.object.kind].buildable) this.rejoinAround(world, change.object);
    });
    if (this.falls) this.ruined.update(this.falls.seconds);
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
    this.ruined.dispose();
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
    const model = this.factory.create(object.kind, object.facing, wallJoins(world, object), wallParapets(world, object), keepStage(object), object.level, pieceFit(world, object));
    // Only the masonry shrinks. Keep the terrain bank fixed on sloping ground.
    const mesh = isWall(object.kind) ? new THREE.Group().add(model) : model;
    if (isWall(object.kind)) {
      model.name = 'wall-masonry';
      this.walls.set(object.id, model);
      model.scale.y = wallScale(world.buildingHitPoints(object.id));
    }
    if (world.isWar && isPlayerSlot(object.owner)) OwnerBanner.attach(mesh, object.owner, object.kind, keepStage(object));
    const floor = floorHeight(world.map, object.kind, object.tx, object.ty);
    mesh.position.set(object.tx, floor, object.ty);
    // The earth bank is a child, so it moves and is disposed with the building.
    // A thin wall stands in the grass, on its own footing.
    if (object.kind !== ObjectKind.ThinWall) mesh.add(bankMesh(world.map, object.kind, object.tx, object.ty, floor));
    this.meshes.set(object.id, mesh);
    this.object.add(mesh);
  }

  /**
   * Remakes the pieces round `piece`, a building just added, removed or changed, that are shaped to it: beside a castle
   * piece the walk goes on into, walls and gates reach across to a Tower and drop or raise their battlements, and stairs
   * climb as high as their wall; thin walls run to every building, at their corners too.
   */
  private rejoinAround(world: World, piece: MapObject): void {
    const { width, height } = OBJECT_KINDS[piece.kind];
    const remade = new Set<number>();
    for (let y = -1; y <= height; y++) {
      for (let x = -1; x <= width; x++) {
        const neighbour = world.objectAt(piece.tx + x, piece.ty + y);
        if (!neighbour || neighbour.id === piece.id || remade.has(neighbour.id) || !this.meshes.has(neighbour.id)) continue;
        const beside = (x >= 0 && x < width) || (y >= 0 && y < height);
        const joined = beside && WALK_KINDS.includes(piece.kind) && (JOINING_KINDS.includes(neighbour.kind) || isFitted(neighbour.kind));
        if (neighbour.kind !== ObjectKind.ThinWall && !joined) continue;
        remade.add(neighbour.id);
        this.remove(neighbour);
        this.add(world, neighbour);
      }
    }
  }

  /** `object` is gone from the world: it burns down when it fell with its castle, else it goes at once. */
  private lose(object: MapObject): void {
    const mesh = this.meshes.get(object.id);
    const fire = this.falls?.fireOf(object.id);
    if (!mesh || !fire) return this.remove(object);
    this.walls.delete(object.id);
    this.meshes.delete(object.id);
    this.ruined.take(mesh, fire);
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
