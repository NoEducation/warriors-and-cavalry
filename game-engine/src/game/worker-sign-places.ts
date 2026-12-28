// Puts the worker signs over their buildings: from the world's waits and the camera to places on the screen.
import * as THREE from 'three';
import { floorHeight } from '../render/floor-height';
import { OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { WorkerSign } from '../ui/worker-signs';
import { GAME_CONFIG } from './game-config';

/** The view the signs are placed for. */
export interface SignView {
  readonly camera: THREE.Camera;
  /** The camera's distance from its focus. */
  readonly distance: number;
  /** The picture's size in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** The tile under the cursor: its building's sign has its words from any distance. */
  readonly pointed: TileCoord | null;
}

const spot = new THREE.Vector3();

/** The signs of the home slot's buildings of `world` that are inside `view`, by ascending building id. */
export function workerSignPlaces(world: World, view: SignView): WorkerSign[] {
  const { camera, pointed } = view;
  const near = view.distance <= GAME_CONFIG.signWordsDistance;
  const pointedId = pointed ? world.objectAt(pointed.tx, pointed.ty)?.id : undefined;
  const signs: WorkerSign[] = [];
  camera.updateMatrixWorld(); // it moved this frame, and only drawing would bring its matrices up to date
  for (const [buildingId, wait] of [...world.workerWaits].sort(([a], [b]) => a - b)) {
    const object = world.objectById(buildingId);
    if (!object) continue;
    const { width, height } = OBJECT_KINDS[object.kind];
    const top = floorHeight(world.map, object.kind, object.tx, object.ty) + GAME_CONFIG.signHeightPerTile * Math.max(width, height);
    spot.set(object.tx + width / 2, top, object.ty + height / 2).project(camera);
    if (Math.abs(spot.x) > 1 || Math.abs(spot.y) > 1 || Math.abs(spot.z) > 1) continue;
    signs.push({
      buildingId,
      x: ((spot.x + 1) / 2) * view.width,
      y: ((1 - spot.y) / 2) * view.height,
      wait,
      words: near || buildingId === pointedId,
      pointed: buildingId === pointedId,
    });
  }
  return signs;
}
