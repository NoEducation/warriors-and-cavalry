// Poses and draws the horse under a mounted knight: trotting legs, a nodding neck, a swaying tail, and where the rider sits.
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
  /** How far the hock bends, as a share of the knee. */
  hock: 0.7,
  tailLift: 0.35,
  tailSway: 0.13,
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
   * Draws a horse standing at `body`, its cloth in `cloth` and its plume in `plume`; `distance` is how far it has walked in tiles, null when it
   * stands still, breathing with `time` (seconds). Moves `body` up to the rider's place (its hips at the saddle).
   */
  public draw(body: THREE.Matrix4, distance: number | null, time: number, cloth: THREE.Color, plume: THREE.Color): void {
    const c = HORSE_CONFIG;
    const j = HORSE_JOINTS;
    const cycle = distance === null ? 0 : (2 * Math.PI * distance) / c.strideTiles;
    const moving = distance === null ? 0 : 1;
    if (moving) body.multiply(this.step.makeTranslation(0, c.bob * Math.abs(Math.sin(cycle)), 0));
    this.meshes.push(PeasantPart.HorseBody, body);
    this.meshes.push(PeasantPart.HorseCloth, body, cloth);
    this.meshes.push(PeasantPart.HorseTack, body);
    const swing = c.swing * moving * Math.sin(cycle);
    const [liftA, liftB] = [Math.max(0, Math.cos(cycle)), Math.max(0, -Math.cos(cycle))].map((lift) => lift * c.kneeLift * moving);
    this.leg(body, j.hipSide, true, -swing, liftA);
    this.leg(body, -j.hipSide, true, swing, liftB);
    this.leg(body, j.hipSide, false, swing, liftB);
    this.leg(body, -j.hipSide, false, -swing, liftA);
    const nod = moving ? c.nod * Math.sin(2 * cycle) : 0.4 * c.nod * Math.sin(1.3 * time);
    this.part.copy(body).multiply(this.step.makeTranslation(...j.neck)).multiply(this.spin.makeRotationX(nod));
    this.meshes.push(PeasantPart.HorseNeck, this.part);
    this.meshes.push(PeasantPart.HorseHead, this.part);
    this.meshes.push(PeasantPart.HorsePlume, this.part, plume);
    // The tail streams back at a trot and swings lazily at rest.
    const sway = c.tailSway * Math.sin(moving ? cycle : 0.9 * time);
    this.part.copy(body).multiply(this.step.makeTranslation(...j.tail)).multiply(this.spin.makeRotationX(moving * c.tailLift));
    this.meshes.push(PeasantPart.HorseTail, this.part.multiply(this.spin.makeRotationZ(sway)));
  }

  /** A front or hind leg at `x` turned `angle` about the hip (negative reaches forward), its knee bent back by `knee`. */
  private leg(body: THREE.Matrix4, x: number, front: boolean, angle: number, knee: number): void {
    const { hipY, kneeY, hockZ, frontZ, hindZ } = HORSE_JOINTS;
    this.part.copy(body).multiply(this.step.makeTranslation(x, hipY, front ? frontZ : hindZ)).multiply(this.spin.makeRotationX(angle));
    this.meshes.push(front ? PeasantPart.HorseLeg : PeasantPart.HorseThigh, this.part);
    this.part.multiply(this.step.makeTranslation(0, kneeY, front ? 0 : hockZ)).multiply(this.spin.makeRotationX(front ? knee : HORSE_CONFIG.hock * knee));
    this.meshes.push(PeasantPart.HorseShin, this.part);
  }
}
