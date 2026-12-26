// The turning sails of the mill on every wheat farm.
import * as THREE from 'three';
import { hash2 } from '../sim/rng';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type { MapObject } from '../sim/map-object';
import { ObjectKind } from '../sim/object-kind';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { World } from '../sim/world';
import { millSailsMesh, POST_MILL } from './buildings/post-mill';
import { disposeObject } from './dispose-object';
import { floorHeight } from './floor-height';
import { WorldChangeQueue } from './world-change-queue';
import type { WorldLayer } from './world-layer';

/** Sail tuning. */
export const MILL_SAILS_CONFIG = Object.freeze({
  /** Radians per second of game time. */
  speed: 0.7,
});
/** Height of the sails' axis in their own geometry (see `millSailsMesh`). */
const AXIS_HEIGHT = 2;

export class MillSails implements WorldLayer {
  /** Add this to the scene; holds one turning set of sails per wheat farm. */
  public readonly object = new THREE.Group();
  private readonly model = millSailsMesh(AXIS_HEIGHT);
  private readonly sails = new Map<number, THREE.Group>();
  private readonly changes: WorldChangeQueue;

  /** Shows sails on every wheat farm of `world` and follows the farms placed and demolished until `dispose`. */
  public constructor(world: World, sight: Sight = ALL_SEEN) {
    this.model.position.y = -AXIS_HEIGHT;
    this.changes = new WorldChangeQueue(world, sight);
    this.changes.standing(world, (object) => this.add(world, object));
  }

  /** Follows farms placed and demolished, then turns the sails to the current game time. Call once per frame. */
  public update(world: World, tickFraction: number): void {
    this.changes.drain((change) => {
      if (change.type === 'added') this.add(world, change.object);
      else if (change.type === 'removed') this.remove(change.object.id);
    });
    const turned = ((world.tickCount + tickFraction) / TICKS_PER_SECOND) * MILL_SAILS_CONFIG.speed;
    // Each mill starts at its own angle, so a row of farms does not turn in step.
    for (const [id, sails] of this.sails) sails.rotation.z = -((turned + hash2(id, 0, 0) * Math.PI) % (2 * Math.PI));
  }

  /** Stops following the world and frees the shared model. Call after removing `object`. */
  public dispose(): void {
    this.changes.dispose();
    this.sails.clear();
    this.object.clear();
    disposeObject(this.model);
  }

  /** Ignores objects that are not wheat farms. */
  private add(world: World, object: MapObject): void {
    if (object.kind !== ObjectKind.WheatFarm) return;
    const pivot = new THREE.Group().add(this.model.clone()); // the clone shares geometry and material
    const floor = floorHeight(world.map, object.kind, object.tx, object.ty);
    pivot.position.set(object.tx + POST_MILL.x, floor + POST_MILL.hub.y, object.ty + POST_MILL.hub.z);
    this.sails.set(object.id, pivot);
    this.object.add(pivot);
  }

  private remove(id: number): void {
    const sails = this.sails.get(id);
    if (!sails) return;
    this.sails.delete(id);
    this.object.remove(sails);
  }
}
