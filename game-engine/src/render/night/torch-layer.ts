// The torches on every building: they stand there all day, catch one after another at dusk and go out at dawn.
import * as THREE from 'three';
import { Footprint } from '../../sim/footprint';
import { keepStage } from '../../sim/keep-stage';
import type { MapObject } from '../../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import { ALL_SEEN, type Sight } from '../../sim/sight';
import { wallScale } from '../../sim/stand-height';
import { hasWallWalk } from '../../sim/wall-kind';
import type { World } from '../../sim/world';
import type { BuildingMeshFactory } from '../building-mesh-factory';
import { disposeObject } from '../dispose-object';
import { floorHeight } from '../floor-height';
import { SkyClock } from '../sky-clock';
import { WALK_KINDS, wallParapets } from '../wall-parapets';
import { WorldChangeQueue } from '../world-change-queue';
import type { WorldLayer } from '../world-layer';
import { flicker, torchChance, torchLit } from './torch-flame';
import type { TorchLights } from './torch-lights';
import { FLAME_AT } from './torch-models';
import { mountTorch, OUTWARD, type TorchMount } from './torch-mounts';
import { TorchProps } from './torch-props';
import { torchSpots } from './torch-spots';

/** Frozen; tune by editing the source. In tiles. */
export const TORCH_LAYER_CONFIG = Object.freeze({
  /** How far a torch's light reaches; the Keep's great torches reach farther, those along walls less far. */
  reach: 6.5,
  keepReach: 9,
  wallReach: 5.5,
  /** Longest frame step the flames move by, so a stalled tab does not jump them. */
  maxStep: 0.1,
});

/** A torch in the world. */
export interface Torch extends TorchMount {
  /** The height of its building's floor, which `y` is measured from. */
  readonly floor: number;
  readonly reach: number;
  /** Its moment to catch and its rhythm (see `torchChance`). */
  readonly chance: number;
  /** The Wall it hangs on, which sinks as it is broken down; undefined on other buildings. */
  readonly wallId?: number;
}

export class TorchLayer implements WorldLayer {
  /** Add this to the scene. */
  public readonly object = new THREE.Group();
  private readonly props = new TorchProps();
  private readonly byBuilding = new Map<number, readonly Torch[]>();
  /** Mounts already worked out, by building variant: finding them means searching the whole model. */
  private readonly mounts = new Map<string, readonly TorchMount[]>();
  private readonly scales = new Map<number, number>();
  private readonly changes: WorldChangeQueue;
  private readonly clock = new THREE.Clock();
  private seconds = 0;
  private propsStale = true;

  /** Puts torches on the buildings of `world` that `sight` knows, modelled by `factory`; the burning ones shine in `lights`, lit by the hour of `sky`. */
  public constructor(
    world: World,
    private readonly factory: BuildingMeshFactory,
    private readonly lights: TorchLights,
    private readonly sight: Sight = ALL_SEEN,
    private readonly sky: SkyClock = new SkyClock(),
  ) {
    this.object.add(this.props.object);
    this.changes = new WorldChangeQueue(world, sight);
    this.changes.standing(world, (object) => this.add(world, object));
  }

  /** The torches now standing, burning or not. */
  public torches(): readonly Torch[] {
    return [...this.byBuilding.values()].flat();
  }

  /** Follows the buildings, and lights the flames as dark as it is in `world`. Call once per frame. */
  public update(world: World, tickFraction: number): void {
    this.changes.drain((change) => {
      const { object } = change;
      if (change.type === 'removed') this.remove(object);
      else if (change.type !== 'chopped') this.add(world, object);
      if (WALK_KINDS.includes(object.kind)) this.rehangAround(world, object);
    });
    this.sinkWalls(world);
    if (this.propsStale) this.props.stand(this.torches(), (torch) => this.heightOf(torch));
    this.propsStale = false;
    this.seconds += Math.min(TORCH_LAYER_CONFIG.maxStep, this.clock.getDelta());
    this.burn(this.sky.darkness(world, tickFraction));
  }

  /** Stops following the world and frees the models; the lights belong to the caller. Call once. */
  public dispose(): void {
    this.changes.dispose();
    this.lights.clear();
    this.object.clear();
    this.props.dispose();
  }

  private burn(darkness: number): void {
    this.lights.clear();
    this.props.douse();
    if (darkness <= 0) return;
    for (const torches of this.byBuilding.values()) {
      for (const torch of torches) {
        const lit = torchLit(darkness, torch.chance);
        if (lit <= 0) continue;
        const [ox, oz] = OUTWARD[torch.side];
        const { out, up } = torch.post ? FLAME_AT.post : FLAME_AT.wall;
        const [x, y, z] = [torch.x + ox * out, this.heightOf(torch) + up, torch.z + oz * out];
        const power = lit * flicker(this.seconds, torch.chance);
        this.props.flame(x, y, z, power, this.seconds, torch.chance);
        // The light comes from the middle of the flame, a little off the wall so that the wall catches it.
        this.lights.add(x + ox * 0.12, y + 0.16, z + oz * 0.12, torch.reach, power);
      }
    }
    this.props.finish();
  }

  private heightOf(torch: Torch): number {
    return torch.floor + torch.y * (torch.wallId === undefined ? 1 : (this.scales.get(torch.wallId) ?? 1));
  }

  /** Lowers the torches of damaged walls with them, as `BuildingLayer` does. */
  private sinkWalls(world: World): void {
    for (const [id, before] of this.scales) {
      const wall = world.objectById(id);
      if (!wall || !this.sight.seesObject(wall)) continue;
      const scale = wallScale(world.buildingHitPoints(id));
      if (scale === before) continue;
      this.scales.set(id, scale);
      this.propsStale = true;
    }
  }

  /** Hangs the torches of `object` anew; ignores trees. */
  private add(world: World, object: MapObject): void {
    if (!OBJECT_KINDS[object.kind].buildable) return;
    this.remove(object);
    const mounts = this.mountsOf(world, object);
    if (mounts.length === 0) return;
    const c = TORCH_LAYER_CONFIG;
    const isWall = hasWallWalk(object.kind);
    const reach = object.kind === ObjectKind.Keep ? c.keepReach : isWall ? c.wallReach : c.reach;
    const floor = floorHeight(world.map, object.kind, object.tx, object.ty);
    if (isWall) this.scales.set(object.id, wallScale(world.buildingHitPoints(object.id)));
    this.byBuilding.set(object.id, mounts.map((mount, i) => ({
      ...mount, x: object.tx + mount.x, z: object.ty + mount.z, floor, reach,
      chance: torchChance(object.id, i), wallId: isWall ? object.id : undefined,
    })));
    this.propsStale = true;
  }

  private remove(object: MapObject): void {
    this.scales.delete(object.id);
    if (this.byBuilding.delete(object.id)) this.propsStale = true;
  }

  /** The Walls beside `piece` may have opened or closed a side. */
  private rehangAround(world: World, piece: MapObject): void {
    for (const { tx, ty } of Footprint.of(piece.kind, piece.tx, piece.ty).edgeNeighbours()) {
      const wall = world.objectAt(tx, ty);
      if (wall && hasWallWalk(wall.kind) && this.sight.knows(wall)) this.add(world, wall);
    }
  }

  private mountsOf(world: World, object: MapObject): readonly TorchMount[] {
    const { kind, facing, level } = object;
    const spots = torchSpots(object, wallParapets(world, object));
    if (spots.length === 0) return [];
    const stage = keepStage(object);
    const variant = JSON.stringify([kind, facing, stage, level, spots]);
    let mounts = this.mounts.get(variant);
    if (!mounts) {
      const { width, height } = OBJECT_KINDS[kind];
      const model = this.factory.create(kind, facing, {}, undefined, stage, level);
      mounts = spots.map((spot) => mountTorch(model, width, height, spot));
      disposeObject(model);
      this.mounts.set(variant, mounts);
    }
    return mounts;
  }
}
