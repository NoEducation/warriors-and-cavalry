// Poses and draws the horse under a mounted knight: trotting legs, a nodding neck, and where the rider sits.
import * as THREE from 'three';
import { HORSE_JOINTS } from './figure/horse-parts';
import type { PeasantMeshes } from './peasant-meshes';
import { PeasantPart } from './peasant-parts';

/** Gait tuning: lengths in tiles, angles in radians. Frozen; tune by editing the source. */
export const HORSE_CONFIG = Object.freeze({
  strideTiles: 1.1,
  swing: 0.62,
  kneeLift: 1.15,
  nod: 0.09,
  bob: 0.03,
  /** Height of a dead horse's middle above the ground, lying on its side. */
  lyingLift: 0.12,
});

export class HorseFigure {
  private readonly part = new THREE.Matrix4();
  private readonly step = new THREE.Matrix4();
  private readonly spin = new THREE.Matrix4();

  /** Draws into `meshes`, which must hold the horse's parts. */
  public constructor(private readonly meshes: PeasantMeshes) {}

  /**
   * Draws a horse standing at `body`, its cloth in `cloth`; `distance` is how far it has walked in tiles, null when it
   * stands still, breathing with `time` (seconds). Moves `body` up to the rider's place (its hips at the saddle).
   */
  public draw(body: THREE.Matrix4, distance: number | null, time: number, cloth: THREE.Color): void {
    const c = HORSE_CONFIG;
    const j = HORSE_JOINTS;
    const cycle = distance === null ? 0 : (2 * Math.PI * distance) / c.strideTiles;
    const moving = distance === null ? 0 : 1;
    if (moving) body.multiply(this.step.makeTranslation(0, c.bob * Math.abs(Math.sin(cycle)), 0));
    this.meshes.push(PeasantPart.HorseBody, body);
    this.meshes.push(PeasantPart.HorseCloth, body, cloth);
    const swing = c.swing * moving * Math.sin(cycle);
    const [liftA, liftB] = [Math.max(0, Math.cos(cycle)), Math.max(0, -Math.cos(cycle))].map((lift) => lift * c.kneeLift * moving);
    this.leg(body, j.hipSide, j.frontZ, -swing, liftA);
    this.leg(body, -j.hipSide, j.frontZ, swing, liftB);
    this.leg(body, j.hipSide, j.hindZ, swing, liftB);
    this.leg(body, -j.hipSide, j.hindZ, -swing, liftA);
    const nod = moving ? c.nod * Math.sin(2 * cycle) : 0.4 * c.nod * Math.sin(1.3 * time);
    this.part.copy(body).multiply(this.step.makeTranslation(...j.neck)).multiply(this.spin.makeRotationX(nod));
    this.meshes.push(PeasantPart.HorseNeck, this.part);
  }

  /** A leg at (x, z) turned `angle` about the hip (negative reaches forward), its knee bent back by `knee`. */
  private leg(body: THREE.Matrix4, x: number, z: number, angle: number, knee: number): void {
    const { hipY, kneeY } = HORSE_JOINTS;
    this.part.copy(body).multiply(this.step.makeTranslation(x, hipY, z)).multiply(this.spin.makeRotationX(angle));
    this.meshes.push(PeasantPart.HorseLeg, this.part);
    this.part.multiply(this.step.makeTranslation(0, kneeY, 0)).multiply(this.spin.makeRotationX(knee));
    this.meshes.push(PeasantPart.HorseShin, this.part);
  }
}
