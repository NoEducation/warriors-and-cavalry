import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FIGURE_SHADOW_CONFIG, FigureShadows } from '../src/render/figure-shadows';
import { SCENE_LOOK_CONFIG } from '../src/render/scene-look';
import { UnitLayer } from '../src/render/unit-layer';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld } from './combat-world';

const shadowsIn = (group: THREE.Object3D): THREE.InstancedMesh => group.getObjectByName('figure-shadows') as THREE.InstancedMesh;

describe('FigureShadows', () => {
  it('falls from the feet away from the sun, just above the ground', () => {
    const group = new THREE.Group();
    const shadows = new FigureShadows(group, 1);
    shadows.begin(1);
    shadows.push(new THREE.Vector3(5, 2, 7), 1);
    shadows.end();
    const matrix = new THREE.Matrix4();
    shadowsIn(group).getMatrixAt(0, matrix);
    const tip = new THREE.Vector3(1, 0, 0).applyMatrix4(matrix).sub(new THREE.Vector3(5, 2, 7));
    const sun = SCENE_LOOK_CONFIG.sunDirection;
    expect(tip.y).toBeCloseTo(FIGURE_SHADOW_CONFIG.lift);
    expect(tip.x * sun.x + tip.z * sun.z).toBeCloseTo(-Math.hypot(sun.x, sun.z));
    shadows.dispose();
    expect(group.children).toHaveLength(0);
  });

  it('makes room for more figures than it started with, and empties between frames', () => {
    const group = new THREE.Group();
    const shadows = new FigureShadows(group, 1);
    shadows.begin(5);
    for (let i = 0; i < 5; i++) shadows.push(new THREE.Vector3(i, 0, 0), 1);
    shadows.end();
    expect(shadowsIn(group).count).toBe(5);
    shadows.begin(5);
    shadows.end();
    expect(shadowsIn(group).visible).toBe(false);
  });

  it('gives every soldier one', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    world.spawnUnit(0, UnitKind.Archer, 4, 2);
    const layer = new UnitLayer();
    layer.update(world, 0);
    expect(shadowsIn(layer.object).count).toBe(2);
    layer.dispose();
  });
});
