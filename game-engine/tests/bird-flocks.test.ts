import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BirdFlocks } from '../src/render/bird-flocks';
import { planFlocks } from '../src/render/bird-flight';
import { ObjectKind } from '../src/sim/object-kind';
import { combatWorld } from './combat-world';

function forestWorld() {
  const world = combatWorld(32);
  for (let i = 0; i < 20; i++) world.spawn(ObjectKind.Tree, i, 3);
  return world;
}

function meshesOf(flocks: BirdFlocks): THREE.InstancedMesh[] {
  return flocks.object.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
}

describe('BirdFlocks', () => {
  it('draws one instance per bird in each of body, left wing and right wing meshes', () => {
    const world = forestWorld();
    const total = planFlocks(world).reduce((n, p) => n + p.birds, 0);
    const flocks = new BirdFlocks(world);
    const meshes = meshesOf(flocks);
    expect(meshes).toHaveLength(3);
    for (const m of meshes) expect(m.count).toBe(total);
    flocks.dispose();
  });

  it('advances at most 0.1 s per step', () => {
    const flocks = new BirdFlocks(forestWorld());
    flocks.advance(5);
    expect(flocks.time).toBeCloseTo(0.1);
    flocks.advance(-1);
    expect(flocks.time).toBeCloseTo(0.1);
    flocks.dispose();
  });

  it('draws nothing in a world without trees', () => {
    const flocks = new BirdFlocks(combatWorld());
    expect(meshesOf(flocks)[0].count).toBe(0);
    flocks.dispose();
  });

  it('frees its geometry and material on dispose', () => {
    const flocks = new BirdFlocks(forestWorld());
    const meshes = meshesOf(flocks);
    let freed = 0;
    for (const m of meshes) m.geometry.addEventListener('dispose', () => freed++);
    for (const m of meshes) m.addEventListener('dispose', () => freed++);
    (meshes[0].material as THREE.Material).addEventListener('dispose', () => freed++);
    flocks.dispose();
    expect(freed).toBe(7);
    expect(flocks.object.children).toHaveLength(0);
  });
});
