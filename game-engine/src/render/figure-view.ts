// What the camera sees of people and animals: which stand in its view, and whether it is near enough for full detail.
import * as THREE from 'three';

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

  /** True when any of a figure standing at `feet` may be on screen. */
  public sees(feet: THREE.Vector3): boolean {
    this.ball.center.copy(feet);
    return !this.aimed || this.frustum.intersectsSphere(this.ball);
  }
}
