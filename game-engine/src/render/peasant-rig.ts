// Turns a peasant's body placement and pose into one matrix per body part, joint by joint.
import * as THREE from 'three';
import type { Pose } from './peasant-pose';
import { PEASANT_JOINTS } from './peasant-parts';

/** Where each part of one peasant is drawn this frame, in world space. Left is the figure's left (+x). */
export interface PeasantPartMatrices {
  readonly leftLeg: THREE.Matrix4;
  readonly rightLeg: THREE.Matrix4;
  /** The lower legs, at the knees, and the forearms, at the elbows. */
  readonly leftShin: THREE.Matrix4;
  readonly rightShin: THREE.Matrix4;
  readonly leftArm: THREE.Matrix4;
  readonly rightArm: THREE.Matrix4;
  readonly leftForearm: THREE.Matrix4;
  readonly rightForearm: THREE.Matrix4;
  readonly torso: THREE.Matrix4;
  /** The head; the headwear shares it. */
  readonly head: THREE.Matrix4;
  /** The load bundle, in torso space. */
  readonly bundle: THREE.Matrix4;
  /** The tool, held by the right forearm, in the space of a straight right arm (the shoulder at the origin). */
  readonly tool: THREE.Matrix4;
}

export class PeasantRig {
  private readonly joint = new THREE.Matrix4();
  private readonly swing = new THREE.Matrix4();
  private readonly headSize = new THREE.Vector3().setScalar(PEASANT_JOINTS.headScale);

  /** A fresh set of part matrices to pass to `pose`, reused frame after frame. */
  public createMatrices(): PeasantPartMatrices {
    const m = (): THREE.Matrix4 => new THREE.Matrix4();
    return {
      leftLeg: m(), rightLeg: m(), leftShin: m(), rightShin: m(), leftArm: m(), rightArm: m(), leftForearm: m(), rightForearm: m(),
      torso: m(), head: m(), bundle: m(), tool: m(),
    };
  }

  /**
   * Sets `out` for a peasant whose feet stand at `body` (position and heading) in `pose`: legs swing at the hips
   * and bend at the knees, the torso leans at the waist, arms swing at the shoulders of the leaning torso and bend at the elbows, the head sits on its neck and the
   * tool follows the right hand. Allocation-free; call per peasant per frame.
   */
  public pose(body: THREE.Matrix4, pose: Pose, out: PeasantPartMatrices): void {
    const j = PEASANT_JOINTS;
    this.limb(out.leftLeg, body, j.hipSide, j.hip, pose.leftLeg);
    this.limb(out.rightLeg, body, -j.hipSide, j.hip, pose.rightLeg);
    this.limb(out.leftShin, out.leftLeg, 0, j.knee, -(pose.leftKnee ?? 0));
    this.limb(out.rightShin, out.rightLeg, 0, j.knee, -(pose.rightKnee ?? 0));
    out.torso.copy(body).multiply(this.joint.makeTranslation(0, j.waist, 0)).multiply(this.swing.makeRotationX(pose.lean));
    // The opposite shoulder leads each step. Keep the gaze steadier than the chest.
    const twist = (pose.leftLeg - pose.rightLeg) * 0.14;
    if (twist) out.torso.multiply(this.swing.makeRotationY(twist));
    this.limb(out.leftArm, out.torso, j.shoulderSide, j.shoulder - j.waist, pose.leftArm, pose.leftYaw);
    this.limb(out.rightArm, out.torso, -j.shoulderSide, j.shoulder - j.waist, pose.rightArm, pose.rightYaw);
    this.limb(out.leftForearm, out.leftArm, 0, j.elbow, pose.leftElbow ?? 0, pose.leftRoll);
    this.limb(out.rightForearm, out.rightArm, 0, j.elbow, pose.rightElbow ?? 0);
    out.head.copy(out.torso).multiply(this.joint.makeTranslation(0, j.neck - j.waist, 0));
    if (twist) out.head.multiply(this.swing.makeRotationY(-0.75 * twist));
    out.head.scale(this.headSize);
    out.bundle.copy(out.torso);
    out.tool.copy(out.rightForearm).multiply(this.joint.makeTranslation(0, -j.elbow, 0));
    if (pose.tool) {
      out.tool.multiply(this.joint.makeTranslation(0, j.hand, 0))
        .multiply(this.swing.makeRotationX(-pose.tool))
        .multiply(this.joint.makeTranslation(0, -j.hand, -(pose.grip ?? 0)));
    }
  }

  /** `out` = `parent`, moved to the joint at (x, y, 0) and swung forward by `angle` (toward +z). */
  private limb(out: THREE.Matrix4, parent: THREE.Matrix4, x: number, y: number, angle: number, yaw = 0): void {
    out.copy(parent).multiply(this.joint.makeTranslation(x, y, 0));
    if (yaw) out.multiply(this.swing.makeRotationY(yaw));
    out.multiply(this.swing.makeRotationX(-angle));
  }
}
