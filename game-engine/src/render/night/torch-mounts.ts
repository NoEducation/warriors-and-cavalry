// Finds where a building's torches really hang: on the wall its model has at each spot, or on a post where it has none.
import * as THREE from 'three';
import type { Facing } from '../../sim/facing';
import type { TorchSpot } from './torch-spots';

/** A torch in its building's frame (origin at the footprint's lowest-coordinate corner, y = 0 the floor). */
export interface TorchMount {
  readonly x: number;
  /** Where it meets the wall; for a post, the top of the post. */
  readonly y: number;
  readonly z: number;
  /** The way the wall faces. */
  readonly side: Facing;
  /** True when it stands on a post of its own. */
  readonly post: boolean;
}

/** Placing; frozen, in tiles. */
export const TORCH_MOUNT_CONFIG = Object.freeze({
  /** A wall farther in than this from the footprint's edge is not where the torch belongs. */
  deepest: 0.75,
  /** How far inside the edge a post stands, and how tall it is. */
  postInset: 0.14,
  postHeight: 0.85,
  /** Where the search starts, outside the edge: joins and buttresses reach a little past it. */
  start: 0.5,
});

/** The outward direction of each side. */
export const OUTWARD: Readonly<Record<Facing, readonly [number, number]>> = Object.freeze({
  north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0],
} as const);

const ray = new THREE.Raycaster();

/** Hangs a torch at `spot` of the `width` x `depth` building drawn by `model`, whose origin is the footprint's corner. */
export function mountTorch(model: THREE.Mesh, width: number, depth: number, spot: TorchSpot): TorchMount {
  const c = TORCH_MOUNT_CONFIG;
  const [ox, oz] = OUTWARD[spot.side];
  // The spot on the footprint's edge.
  const x = ox === 0 ? spot.along * width : ox > 0 ? width : 0;
  const z = oz === 0 ? spot.along * depth : oz > 0 ? depth : 0;
  ray.set(new THREE.Vector3(x + ox * c.start, spot.height, z + oz * c.start), new THREE.Vector3(-ox, 0, -oz));
  const hit = ray.intersectObject(model, false)[0];
  if (hit && hit.distance - c.start <= c.deepest) return { x: hit.point.x, y: spot.height, z: hit.point.z, side: spot.side, post: false };
  return { x: x - ox * c.postInset, y: c.postHeight, z: z - oz * c.postInset, side: spot.side, post: true };
}
