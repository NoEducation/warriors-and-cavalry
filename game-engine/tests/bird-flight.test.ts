import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BIRD_CONFIG, birdPosition, planFlocks, type FlockPlan } from '../src/render/bird-flight';
import { ObjectKind } from '../src/sim/object-kind';
import { combatWorld } from './combat-world';

function forest(trees: number, seed = 1) {
  const world = combatWorld(64, () => false, seed);
  let n = 0;
  for (let ty = 0; ty < 64 && n < trees; ty++) {
    for (let tx = 0; tx < 64 && n < trees; tx++) {
      world.spawn(ObjectKind.Tree, tx, ty);
      n++;
    }
  }
  return world;
}

const plan: FlockPlan = { x: 10.5, z: 10.5, ground: 2, birds: 5, phase: 0 };
const out = new THREE.Vector3();

describe('planFlocks', () => {
  it('plans the same flocks for equal worlds', () => {
    expect(planFlocks(forest(300))).toEqual(planFlocks(forest(300)));
  });

  it('plans no flocks without trees', () => {
    expect(planFlocks(combatWorld())).toEqual([]);
  });

  it('keeps the flock count within the limits', () => {
    expect(planFlocks(forest(10))).toHaveLength(BIRD_CONFIG.minFlocks);
    expect(planFlocks(forest(1200))).toHaveLength(3);
    expect(planFlocks(forest(4000))).toHaveLength(BIRD_CONFIG.maxFlocks);
    for (const f of planFlocks(forest(300))) {
      expect(f.birds).toBeGreaterThanOrEqual(BIRD_CONFIG.minBirds);
      expect(f.birds).toBeLessThanOrEqual(BIRD_CONFIG.maxBirds);
    }
  });

  it('places each flock over a tree tile', () => {
    const world = forest(300);
    const tiles = new Set<string>();
    for (const o of world.objects()) if (o.kind === ObjectKind.Tree) tiles.add(`${o.tx},${o.ty}`);
    for (const f of planFlocks(world)) expect(tiles.has(`${Math.floor(f.x)},${Math.floor(f.z)}`)).toBe(true);
  });
});

describe('birdPosition', () => {
  it('flies near cruise height outside the perch window', () => {
    const time = BIRD_CONFIG.perchSeconds + 10;
    const flap = birdPosition(plan, 0, time, out);
    expect(Math.abs(out.y - (plan.ground + BIRD_CONFIG.cruiseHeight))).toBeLessThan(1);
    expect(Math.abs(flap)).toBeLessThanOrEqual(0.6);
  });

  it('settles in the treetops with folded wings during the perch window', () => {
    const flap = birdPosition(plan, 2, BIRD_CONFIG.perchSeconds / 2, out);
    expect(out.y).toBeCloseTo(plan.ground + BIRD_CONFIG.perchHeight);
    expect(Object.is(flap, 0)).toBe(true);
  });

  it('moves continuously across a frame step', () => {
    const a = new THREE.Vector3();
    for (let t = 0; t < BIRD_CONFIG.cycleSeconds * 2; t += 1 / 60) {
      birdPosition(plan, 1, t, a);
      birdPosition(plan, 1, t + 1 / 60, out);
      expect(a.distanceTo(out)).toBeLessThan(0.1);
    }
  });
});
