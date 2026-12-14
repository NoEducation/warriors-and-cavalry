import { describe, expect, it } from 'vitest';
import type { Pose } from '../src/render/peasant-pose';
import { soldierPose, type SoldierMotion } from '../src/render/soldier-pose';
import { UnitKind } from '../src/sim/unit-kind';

const { Spearman, Knight, Archer } = UnitKind;
function pose(kind: UnitKind, overrides: Partial<SoldierMotion> = {}): Pose {
  const out: Pose = { bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0 };
  soldierPose({ kind, distance: null, time: 0, phase: 0, strikeAge: null, knife: false, ...overrides }, out);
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
    expect(Math.abs(lunge.rightArm + lunge.tool - lunge.lean)).toBeLessThan(0.15);
    expect(pose(Spearman, { strikeAge: 6 })).toEqual(guard);
  });

  it('sweeps the sword across the body and keeps the shield arm separate', () => {
    const raised = pose(Knight, { strikeAge: 2 });
    const swung = pose(Knight, { strikeAge: 4 });
    expect(raised.rightArm).toBeGreaterThan(raised.leftArm + 0.5);
    expect(raised.rightYaw!).toBeLessThan(swung.rightYaw!);
    expect(raised.rightArm + raised.tool).toBeGreaterThan(swung.rightArm + swung.tool + 0.7);
  });

  it('raises the bow upright at release, draws the other hand back and keeps the knife motion different', () => {
    const draw = pose(Archer, { strikeAge: 2 });
    expect(draw.rightArm).toBeGreaterThan(1.4);
    expect(Math.abs(draw.rightArm + draw.tool - draw.lean)).toBeLessThan(0.1);
    expect(draw.leftYaw!).toBeLessThan(-0.7);
    expect(pose(Archer, { strikeAge: 4 }).leftArm).toBeLessThan(draw.leftArm);
    expect(pose(Archer, { strikeAge: 2, knife: true }).leftYaw).toBe(0);
  });
});
