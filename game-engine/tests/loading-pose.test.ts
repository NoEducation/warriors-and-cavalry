import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CROSSBOW } from '../src/render/figure/shot-parts';
import type { SoldierPose } from '../src/render/loading-pose';
import { PEASANT_JOINTS } from '../src/render/peasant-parts';
import { type PeasantPartMatrices, PeasantRig } from '../src/render/peasant-rig';
import { soldierPose } from '../src/render/soldier-pose';
import { UnitLayer } from '../src/render/unit-layer';
import { UNIT_KINDS, UnitKind } from '../src/sim/unit-kind';
import { combatWorld, run } from './combat-world';

const { Archer, Crossbowman } = UnitKind;
const { hand, elbow } = PEASANT_JOINTS;
const rig = new PeasantRig();

function pose(kind: UnitKind, strikeAge: number | null, reloadTicks: number, distance: number | null = null): SoldierPose {
  const out: SoldierPose = { bob: 0, lean: 0, leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, tool: 0, shot: 'ready', nocked: 1, string: 1 };
  soldierPose({ kind, distance, time: 0, phase: 0, strikeAge, reloadTicks, knife: false }, out);
  return out;
}

function placed(p: SoldierPose): PeasantPartMatrices {
  const out = rig.createMatrices();
  rig.pose(new THREE.Matrix4().makeTranslation(0, p.bob, 0), p, out);
  return out;
}

const point = (m: THREE.Matrix4, x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyMatrix4(m);
const leftHand = (at: PeasantPartMatrices): THREE.Vector3 => point(at.leftForearm, 0, hand - elbow, 0);
/** Every tenth of a tick from the strike to the next. */
const ages = (reload: number): number[] => Array.from({ length: reload * 10 }, (_, i) => i / 10);

describe('loading', () => {
  it('sends the archer’s hand over the shoulder to the quiver, then to the bowstring with an arrow', () => {
    const poses = ages(15).filter((age) => age > 4).map((age) => pose(Archer, age, 15));
    const atQuiver = placed(poses[poses.findIndex((p) => p.shot === 'hand') - 1]);
    const fletching = point(atQuiver.torso, 0.08, 0.31, -0.125);
    expect(leftHand(atQuiver).distanceTo(fletching)).toBeLessThan(0.1);
    const nocking = poses.map(placed).map((at) => leftHand(at).distanceTo(point(at.tool, 0, hand, -0.1)));
    expect(Math.min(...nocking)).toBeLessThan(0.02);
    expect(poses.at(-1)!.shot).toBe('hand');
  });

  it('stands the crossbow on its nose while both hands draw the string, then lays a bolt', () => {
    const pulling = ages(32).map((age) => pose(Crossbowman, age, 32)).filter((p) => p.string > 0.01 && p.string < 0.99);
    expect(pulling.length).toBeGreaterThan(20);
    for (const p of pulling) {
      const at = placed(p);
      const nose = point(at.tool, 0, hand, CROSSBOW.nose);
      expect(Math.abs(nose.y)).toBeLessThan(0.04);
      const string = CROSSBOW.stringRest + (CROSSBOW.stringCaught - CROSSBOW.stringRest) * p.string;
      expect(leftHand(at).distanceTo(point(at.tool, 0, hand + CROSSBOW.groove, string))).toBeLessThan(0.05);
      expect(p.shot).toBe('none');
    }
    const shots = ages(32).map((age) => pose(Crossbowman, age, 32).shot);
    expect(shots.filter((shot, i) => shot !== shots[i - 1])).toEqual(['ready', 'none', 'hand', 'ready']);
  });

  it.each([[Archer, 15], [Archer, 30], [Crossbowman, 32], [Crossbowman, 60]])('moves unit kind %i smoothly for a wait of %i ticks and ends at rest', (kind, reload) => {
    const steps = ages(reload).filter((age) => age > 6).map((age) => placed(pose(kind, age, reload)));
    for (let i = 1; i < steps.length; i++) {
      expect(leftHand(steps[i]).distanceTo(leftHand(steps[i - 1]))).toBeLessThan(0.07);
      expect(point(steps[i].tool, 0, hand, 0.4).distanceTo(point(steps[i - 1].tool, 0, hand, 0.4))).toBeLessThan(0.07);
    }
    const rest = leftHand(placed(pose(kind, null, 0)));
    expect(leftHand(steps.at(-1)!).distanceTo(rest)).toBeLessThan(0.01);
  });

  it('takes as long as the wait between two shots', () => {
    const caughtAt = (reload: number): number => ages(reload).find((age) => age > 6 && pose(Crossbowman, age, reload).string === 1)!;
    expect(caughtAt(60)).toBeGreaterThan(1.7 * caughtAt(32));
  });

  it('only marches when the shooter walks off, the crossbow still unloaded', () => {
    const { shot, string, ...body } = pose(Crossbowman, 8, 32, 0.25);
    const { shot: _shot, string: _string, ...marching } = pose(Crossbowman, null, 0, 0.25);
    expect({ shot, string }).toEqual({ shot: 'none', string: 0 });
    expect({ ...body, nocked: 1 }).toEqual(marching);
  });

  it('shows in the game between two shots of a crossbowman', () => {
    const world = combatWorld();
    const shooter = world.spawnUnit(0, Crossbowman, 3, 5);
    world.spawnUnit(1, UnitKind.Knight, 13, 5);
    const layer = new UnitLayer();
    const bolts = (): number => (layer.object.getObjectByName('unit-bolt') as THREE.InstancedMesh).count;
    run(world, 1);
    const first = shooter.lastStrikeTick;
    layer.update(world, 0);
    expect(bolts()).toBe(1);
    run(world, 10);
    layer.update(world, 0);
    expect(bolts()).toBe(0);
    run(world, UNIT_KINDS[Crossbowman].strikeTicks - 12);
    layer.update(world, 0.9);
    expect(shooter.lastStrikeTick).toBe(first);
    expect(bolts()).toBe(1);
    layer.dispose();
  });
});
