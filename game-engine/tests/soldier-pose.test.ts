import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { SoldierPose } from '../src/render/loading-pose';
import { soldierPose, type SoldierMotion } from '../src/render/soldier-pose';
import { PEASANT_JOINTS } from '../src/render/peasant-parts';
import { PeasantRig } from '../src/render/peasant-rig';
import { UnitKind } from '../src/sim/unit-kind';

const { Spearman, Knight, Archer } = UnitKind;
function pose(kind: UnitKind, overrides: Partial<SoldierMotion> = {}): SoldierPose {
  const out: SoldierPose = { bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0, shot: 'ready', nocked: 1, string: 1 };
  soldierPose({ kind, distance: null, time: 0, phase: 0, strikeAge: null, reloadTicks: 0, knife: false, ...overrides }, out);
  return out;
}

describe('soldier poses', () => {
  it('marches by distance with opposite legs and carries the shield forward', () => {
    const step = pose(Spearman, { distance: 0.25 });
    expect(step.leftLeg).toBeGreaterThan(0.35);
    expect(step.rightLeg).toBeCloseTo(-step.leftLeg);
    expect(step.leftArm).toBeGreaterThan(0);
    expect(pose(Spearman, { distance: 0.75 }).leftLeg).toBeLessThan(0);
    expect(pose(Spearman, { distance: 0.25, time: 10 })).toEqual(step);
    expect(pose(Knight, { distance: 0.25 }).leftLeg).toBeLessThan(step.leftLeg);
  });

  it('braces and extends the spear level, then recovers to guard', () => {
    const guard = pose(Spearman);
    const lunge = pose(Spearman, { strikeAge: 3 });
    expect(lunge.lean).toBeGreaterThan(guard.lean);
    expect(lunge.rightArm).toBeGreaterThan(guard.rightArm + 0.7);
    expect(Math.abs(lunge.rightArm + lunge.rightElbow! + lunge.tool - lunge.lean)).toBeLessThan(0.15);
    expect(pose(Spearman, { strikeAge: 6 })).toEqual(guard);
  });

  it('sweeps the sword across the body and keeps the shield arm separate', () => {
    const raised = pose(Knight, { strikeAge: 2 });
    const swung = pose(Knight, { strikeAge: 4 });
    expect(raised.rightArm).toBeGreaterThan(raised.leftArm + 0.5);
    expect(raised.rightYaw!).toBeLessThan(swung.rightYaw!);
    const blade = (p: SoldierPose): number => p.rightArm + p.rightElbow! + p.tool;
    expect(blade(raised)).toBeGreaterThan(blade(swung) + 0.7);
  });

  it('raises the bow upright at release, draws the other hand back and keeps the knife motion different', () => {
    const draw = pose(Archer, { strikeAge: 2 });
    expect(draw.rightArm).toBeGreaterThan(1.4);
    expect(Math.abs(draw.rightArm + draw.rightElbow! + draw.tool - draw.lean)).toBeLessThan(0.1);
    expect(draw.rightElbow!).toBeCloseTo(0); // the bow arm is straight, as `bowPosition` expects
    // The other hand is back at the cheek, its elbow out to the side.
    const rig = new PeasantRig();
    const out = rig.createMatrices();
    rig.pose(new THREE.Matrix4(), draw, out);
    const hand = new THREE.Vector3(0, PEASANT_JOINTS.hand - PEASANT_JOINTS.elbow, 0).applyMatrix4(out.leftForearm);
    expect(hand.distanceTo(new THREE.Vector3(0.06, 0.73, 0.1))).toBeLessThan(0.12);
    expect(new THREE.Vector3().setFromMatrixPosition(out.leftForearm).x).toBeGreaterThan(0.2);
    expect(pose(Archer, { strikeAge: 4 }).leftArm).toBeLessThan(draw.leftArm);
    expect(pose(Archer, { strikeAge: 2, knife: true }).leftRoll).toBe(0);
  });
});
