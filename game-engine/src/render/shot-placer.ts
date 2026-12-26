// Places the moving pieces of a shooter's weapon: the arrow or bolt it loads with, and a crossbow's string.
import * as THREE from 'three';
import { CROSSBOW } from './figure/shot-parts';
import type { SoldierPose } from './loading-pose';
import { PEASANT_JOINTS } from './peasant-parts';
import type { PeasantPartMatrices } from './peasant-rig';

const { hand, elbow } = PEASANT_JOINTS;
/** Which way an arrow points in the quiver, in torso space. */
const IN_QUIVER = new THREE.Vector3(-0.37, -0.93, 0);
/** The least a resting string is drawn, so its shape never becomes flat. */
const MIN_DRAW = 0.004;

export class ShotPlacer {
  private readonly local = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private readonly toBow = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();

  /** Writes where a crossbow's string is drawn for `pose` into `out` and returns it. */
  public string(parts: PeasantPartMatrices, pose: SoldierPose, out: THREE.Matrix4): THREE.Matrix4 {
    const { stringRest, stringCaught } = CROSSBOW;
    this.at.set(0, hand + 0.022, stringRest);
    this.size.set(1, 1, Math.max(MIN_DRAW, (stringRest - stringCaught) * pose.string));
    return out.multiplyMatrices(parts.tool, this.local.compose(this.at, this.turn.identity(), this.size));
  }

  /** Writes where a crossbow's bolt is into `out`; null when none is shown. */
  public bolt(parts: PeasantPartMatrices, pose: SoldierPose, out: THREE.Matrix4): THREE.Matrix4 | null {
    if (pose.shot === 'none') return null;
    out.multiplyMatrices(parts.tool, this.local.makeTranslation(0, hand + CROSSBOW.groove, CROSSBOW.stringCaught));
    return pose.shot === 'hand' ? out.setPosition(this.leftHand(parts)) : out;
  }

  /** Writes where the arrow in an archer's hand is into `out`; null while its arrows are in the quiver. */
  public arrow(parts: PeasantPartMatrices, pose: SoldierPose, out: THREE.Matrix4): THREE.Matrix4 | null {
    if (pose.shot !== 'hand') return null;
    this.leftHand(parts);
    this.toBow.set(0, hand, 0).applyMatrix4(parts.tool).sub(this.at).normalize();
    this.way.copy(IN_QUIVER).transformDirection(parts.torso).lerp(this.toBow, pose.nocked).normalize();
    // Any roll will do; this one is steady while the arrow turns.
    this.right.setFromMatrixColumn(parts.torso, 2).cross(this.way);
    if (this.right.lengthSq() < 1e-4) this.right.setFromMatrixColumn(parts.torso, 0);
    this.up.crossVectors(this.way, this.right.normalize()).normalize();
    this.right.crossVectors(this.up, this.way);
    return out.makeBasis(this.right, this.up, this.way).setPosition(this.at);
  }

  private leftHand(parts: PeasantPartMatrices): THREE.Vector3 {
    return this.at.set(0, hand - elbow, 0).applyMatrix4(parts.leftForearm);
  }
}
