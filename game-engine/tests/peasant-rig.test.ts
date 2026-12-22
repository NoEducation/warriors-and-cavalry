import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PEASANT_JOINTS } from '../src/render/peasant-parts';
import { peasantPose } from '../src/render/peasant-pose';
import type { Pose } from '../src/render/peasant-pose';
import { PeasantRig } from '../src/render/peasant-rig';

const still = (): Pose => ({ bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0 });
const origin = (m: THREE.Matrix4): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(m);

describe('PeasantRig', () => {
  it('puts the joints where PEASANT_JOINTS says when standing still', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    rig.pose(new THREE.Matrix4(), still(), out);
    const j = PEASANT_JOINTS;
    expect(origin(out.leftLeg).toArray()).toEqual([j.hipSide, j.hip, 0]);
    expect(origin(out.rightLeg).toArray()).toEqual([-j.hipSide, j.hip, 0]);
    expect(origin(out.rightArm).toArray().map((v) => +v.toFixed(6))).toEqual([-j.shoulderSide, j.shoulder, 0]);
    expect(origin(out.head).y).toBeCloseTo(j.neck);
    expect(origin(out.torso).y).toBeCloseTo(j.waist);
  });

  it('swings a leg forward (+z) for a positive angle and leans the torso forward', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    rig.pose(new THREE.Matrix4(), { ...still(), leftLeg: 0.5, lean: 0.3 }, out);
    const foot = new THREE.Vector3(0, -0.3, 0).applyMatrix4(out.leftLeg);
    expect(foot.z).toBeGreaterThan(0.1);
    const neck = origin(out.head);
    expect(neck.z).toBeGreaterThan(0.05);
  });

  it('leads with the opposite shoulder and keeps the gaze forward during a stride', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    rig.pose(new THREE.Matrix4(), { ...still(), leftLeg: 0.5, rightLeg: -0.5 }, out);
    expect(origin(out.rightArm).z).toBeGreaterThan(origin(out.leftArm).z);
    const forward = new THREE.Vector3(0, 0, 1);
    expect(forward.clone().transformDirection(out.head).z).toBeGreaterThan(forward.transformDirection(out.torso).z);
  });

  it('carries the tool with the right hand when the arm is raised', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    rig.pose(new THREE.Matrix4(), { ...still(), rightArm: (120 * Math.PI) / 180 }, out);
    const hand = new THREE.Vector3(0, PEASANT_JOINTS.hand, 0);
    expect(hand.clone().applyMatrix4(out.tool).y).toBeGreaterThan(PEASANT_JOINTS.shoulder);
    expect(hand.clone().applyMatrix4(out.tool).distanceTo(hand.clone().applyMatrix4(out.rightArm))).toBeCloseTo(0);
  });

  it('bends a knee back and an elbow forward without parting the halves, and the tool stays in the hand', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    rig.pose(new THREE.Matrix4(), { ...still(), leftKnee: 1, rightElbow: 1.2 }, out);
    const j = PEASANT_JOINTS;
    const at = (m: THREE.Matrix4, y: number): THREE.Vector3 => new THREE.Vector3(0, y, 0).applyMatrix4(m);
    expect(at(out.leftLeg, j.knee).distanceTo(at(out.leftShin, 0))).toBeCloseTo(0);
    expect(at(out.leftShin, -0.2).z).toBeLessThan(-0.1);
    expect(at(out.rightShin, -0.2).z).toBeCloseTo(0);
    expect(at(out.rightArm, j.elbow).distanceTo(at(out.rightForearm, 0))).toBeCloseTo(0);
    expect(at(out.tool, j.hand).distanceTo(at(out.rightForearm, j.hand - j.elbow))).toBeCloseTo(0);
    expect(at(out.tool, j.hand).z).toBeGreaterThan(0.1);
  });

  it('keeps the feet near the ground through a whole walk cycle', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    for (let distance = 0; distance < 1; distance += 0.05) {
      const pose = peasantPose({ activity: 'walk', distance, time: 0, phase: 0 }, still());
      rig.pose(new THREE.Matrix4().makeTranslation(0, pose.bob, 0), pose, out);
      const sole = -(PEASANT_JOINTS.hip + PEASANT_JOINTS.knee);
      const low = Math.min(...[out.leftShin, out.rightShin].map((m) => new THREE.Vector3(0, sole, 0).applyMatrix4(m).y));
      expect(low).toBeGreaterThan(-0.01);
      expect(low).toBeLessThan(0.08);
    }
  });

  it('pivots the bow at the hand and turns the other arm inward across the body', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    rig.pose(new THREE.Matrix4(), {
      ...still(), rightArm: Math.PI / 2, tool: -Math.PI / 2, leftArm: Math.PI / 2, leftYaw: -1,
    }, out);
    const hand = new THREE.Vector3(0, PEASANT_JOINTS.hand, 0);
    expect(hand.clone().applyMatrix4(out.tool).distanceTo(hand.clone().applyMatrix4(out.rightArm))).toBeCloseTo(0);
    expect(new THREE.Vector3(0, 1, 0).transformDirection(out.tool).y).toBeCloseTo(1);
    expect(hand.clone().applyMatrix4(out.leftArm).x).toBeLessThan(0);
  });

  it('follows the body: position and heading', () => {
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    const body = new THREE.Matrix4().compose(
      new THREE.Vector3(5, 1, 7),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2),
      new THREE.Vector3(1, 1, 1),
    );
    rig.pose(body, still(), out);
    const torso = origin(out.torso);
    expect(torso.x).toBeCloseTo(5);
    expect(torso.y).toBeCloseTo(1 + PEASANT_JOINTS.waist);
    expect(torso.z).toBeCloseTo(7);
    // Facing +x after a quarter turn, the figure's left (+x before) is now -z.
    expect(origin(out.leftLeg).z).toBeCloseTo(7 - PEASANT_JOINTS.hipSide);
  });
});
