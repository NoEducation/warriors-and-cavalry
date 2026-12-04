// Finds the map tile under a screen position by casting the camera ray against the map's heightfield.
import * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { CAMERA_CONFIG } from './camera-math';
import { raycastHeightfield } from './heightfield-raycast';
import { raycastWallTop, type WallTopHit } from './wall-top-raycast';

export class TilePicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndcVector = new THREE.Vector2();

  /**
   * The tile under `ndc` (normalized device coordinates, each in [-1, 1]) as seen from `camera`, or null when the ray
   * misses the map. Call per frame as needed.
   */
  public pick(ndc: THREE.Vector2Like, camera: THREE.Camera, map: GameMap): TileCoord | null {
    this.ndcVector.set(ndc.x, ndc.y);
    this.raycaster.setFromCamera(this.ndcVector, camera);
    const { origin, direction } = this.raycaster.ray;
    const hit = raycastHeightfield(map, origin, direction, CAMERA_CONFIG.maxPickDistance);
    return hit ? { tx: hit.tx, ty: hit.ty } : null;
  }

  /**
   * The wall or tower top under `ndc` as seen from `camera` in `world` (what soldiers would be sent onto), or null when
   * the cursor is over no wall walk. Call per frame while soldiers are selected.
   */
  public pickWallTop(ndc: THREE.Vector2Like, camera: THREE.Camera, world: World): WallTopHit | null {
    this.ndcVector.set(ndc.x, ndc.y);
    this.raycaster.setFromCamera(this.ndcVector, camera);
    const { origin, direction } = this.raycaster.ray;
    const ground = raycastHeightfield(world.map, origin, direction, CAMERA_CONFIG.maxPickDistance);
    if (!ground) return null;
    return raycastWallTop(world, origin, direction, origin.distanceTo(ground.point), ground.point.y);
  }
}
