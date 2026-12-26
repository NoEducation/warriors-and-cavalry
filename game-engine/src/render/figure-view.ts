// What is shown of people and animals: which stand in the camera's view and in the player's sight, and whether the camera
// is near enough for full detail.
import * as THREE from 'three';
import type { Owner } from '../sim/owner';
import { ALL_SEEN, type Sight } from '../sim/sight';

/** Tunable values; frozen, tune by editing the source. */
export const FIGURE_VIEW_CONFIG = Object.freeze({
  /** Camera distance up to which figures have their full shape; lighter shapes beyond, where the difference is lost. */
  detailDistance: 24,
  /** Everything a figure draws, with its shadow and weapon, lies within this of its feet, in world units. */
  reach: 2.2,
});

export class FigureView {
  private readonly frustum = new THREE.Frustum();
  private readonly projection = new THREE.Matrix4();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), FIGURE_VIEW_CONFIG.reach);
  private aimed = false;
  private near = true;

  /** Shows the figures `sight` sees; without one, all of them. */
  public constructor(private readonly sight: Sight = ALL_SEEN) {}

  /** Follows `camera`, which looks from `distance` away. Until the first call every figure is seen, in full detail. */
  public aim(camera: THREE.Camera, distance: number): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.aimed = true;
    this.near = distance <= FIGURE_VIEW_CONFIG.detailDistance;
  }

  /** True when figures are close enough to deserve their full shape. */
  public get detailed(): boolean {
    return this.near;
  }

  /** True when the player sees a figure of `owner` (none for animals and the fallen) standing at `feet`, on screen or not. */
  public shows(owner: Owner | undefined, feet: THREE.Vector3): boolean {
    return this.sight.seesFigure(owner, feet.x, feet.z);
  }

  /** True when any of a figure of `owner` standing at `feet` may be on screen and the player sees it. */
  public sees(feet: THREE.Vector3, owner?: Owner): boolean {
    if (!this.shows(owner, feet)) return false;
    this.ball.center.copy(feet);
    return !this.aimed || this.frustum.intersectsSphere(this.ball);
  }
}
