import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { keepRoofAt } from '../src/render/buildings/keep-shape';
import { walkOutline } from '../src/render/walk-outline';
import { WALL_TARGET_CONFIG, WallTargetHighlight } from '../src/render/wall-target-highlight';
import { ObjectKind } from '../src/sim/object-kind';
import { STAND_HEIGHTS } from '../src/sim/stand-height';
import { combatWorld } from './combat-world';

const partsOf = (h: WallTargetHighlight): { rings: THREE.InstancedMesh; outline: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> } => ({
  rings: h.object.getObjectByName('wall-target-rings') as THREE.InstancedMesh,
  outline: h.object.getObjectByName('wall-target-outline') as THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>,
});

describe('walkOutline', () => {
  it('goes once round the top of a tower', () => {
    const world = combatWorld();
    const points = walkOutline(world, world.spawn(ObjectKind.Tower, 10, 10));
    expect(points).toHaveLength(8 * 2 * 3);
    for (let i = 0; i < points.length; i += 3) {
      expect(points[i + 1]).toBeCloseTo(STAND_HEIGHTS.towerTop);
      expect([10, 12].includes(points[i]) || [10, 12].includes(points[i + 2])).toBe(true);
    }
  });

  it('stays on the roof of a keep, which is smaller than its footprint', () => {
    const world = combatWorld();
    const points = walkOutline(world, world.spawn(ObjectKind.Keep, 10, 10));
    const roof = keepRoofAt(3, 3);
    for (let i = 0; i < points.length; i += 3) {
      expect(points[i]).toBeGreaterThanOrEqual(10 + roof.x0 - 1e-9);
      expect(points[i]).toBeLessThanOrEqual(10 + roof.x1 + 1e-9);
      expect(points[i + 2]).toBeLessThanOrEqual(10 + roof.z1 + 1e-9);
    }
    expect(points.length / 3).toBeLessThanOrEqual(WALL_TARGET_CONFIG.outlinePoints);
  });
});

describe('WallTargetHighlight', () => {
  it('rings each spot once, at the height soldiers stand there', () => {
    const world = combatWorld();
    const wall = world.spawn(ObjectKind.Wall, 5, 5);
    world.spawn(ObjectKind.Wall, 6, 5);
    const highlight = new WallTargetHighlight();
    expect(highlight.object.visible).toBe(false);
    highlight.showMove(world, wall, [{ tx: 5, ty: 5 }, { tx: 6, ty: 5 }, { tx: 5, ty: 5 }]);
    const { rings } = partsOf(highlight);
    expect(highlight.object.visible).toBe(true);
    expect(rings.count).toBe(2);
    const at = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(rings.instanceMatrix.array, 16));
    expect(at.x).toBeCloseTo(6.5);
    expect(at.y).toBeCloseTo(STAND_HEIGHTS.wallWalk + WALL_TARGET_CONFIG.lift);
  });

  it('marks a building to attack by a red outline alone, and hides', () => {
    const world = combatWorld();
    const tower = world.spawn(ObjectKind.Tower, 5, 5);
    const highlight = new WallTargetHighlight();
    highlight.showMove(world, tower, [{ tx: 5, ty: 5 }]);
    highlight.showAttack(world, tower);
    const { rings, outline } = partsOf(highlight);
    expect(rings.count).toBe(0);
    expect(outline.material.color.getHex()).toBe(WALL_TARGET_CONFIG.attack);
    highlight.hide();
    expect(highlight.object.visible).toBe(false);
  });
});
