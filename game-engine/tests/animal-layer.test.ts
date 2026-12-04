import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AnimalLayer } from '../src/render/animal-layer';
import { AnimalKind } from '../src/sim/animal-kind';
import { combatWorld } from './combat-world';

function mesh(layer: AnimalLayer, name: string): THREE.InstancedMesh {
  const found = layer.object.getObjectByName(name);
  if (!(found instanceof THREE.InstancedMesh)) throw new Error(`no instanced mesh ${name}`);
  return found;
}

function positionOf(instanced: THREE.InstancedMesh, index: number): THREE.Vector3 {
  const matrix = new THREE.Matrix4();
  instanced.getMatrixAt(index, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
}

describe('AnimalLayer', () => {
  it('draws one body per deer and per wolf, standing on their tiles at tick fraction 0', () => {
    const world = combatWorld();
    const deer = world.spawnAnimal(AnimalKind.Deer, 5, 6);
    world.spawnAnimal(AnimalKind.Deer, 9, 12);
    const wolf = world.spawnAnimal(AnimalKind.Wolf, 20, 20);
    const layer = new AnimalLayer();
    layer.update(world, 0);
    const deerBodies = mesh(layer, 'animal-deerbody');
    const wolfBodies = mesh(layer, 'animal-wolfbody');
    expect(deerBodies.count).toBe(2);
    expect(wolfBodies.count).toBe(1);
    expect(mesh(layer, 'animal-deerleg').count).toBe(8);
    expect(mesh(layer, 'animal-wolfleg').count).toBe(4);
    const at = positionOf(deerBodies, 0);
    expect(at.x).toBeGreaterThanOrEqual(deer.tx);
    expect(at.x).toBeLessThanOrEqual(deer.tx + 1);
    expect(at.z).toBeGreaterThanOrEqual(deer.ty);
    expect(at.z).toBeLessThanOrEqual(deer.ty + 1);
    const wolfAt = positionOf(wolfBodies, 0);
    expect(Math.floor(wolfAt.x)).toBe(wolf.tx);
    expect(Math.floor(wolfAt.z)).toBe(wolf.ty);
    layer.dispose();
  });

  it('puts antlers on a herd leader', () => {
    const world = combatWorld();
    world.spawnAnimal(AnimalKind.Deer, 5, 6);
    const layer = new AnimalLayer();
    layer.update(world, 0);
    expect(mesh(layer, 'animal-antlers').count).toBe(1);
    layer.dispose();
  });

  it('removes its meshes and disposes every geometry and material on dispose', () => {
    const world = combatWorld();
    world.spawnAnimal(AnimalKind.Deer, 5, 6);
    world.spawnAnimal(AnimalKind.Wolf, 20, 20);
    const layer = new AnimalLayer();
    layer.update(world, 0);
    const meshes = layer.object.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
    const geometries = new Set(meshes.map((m) => m.geometry));
    const materials = new Set(meshes.map((m) => m.material as THREE.Material));
    const spies = [...geometries, ...materials].map((r) => vi.spyOn(r, 'dispose'));
    layer.dispose();
    expect(layer.object.children).toHaveLength(0);
    expect(spies.length).toBeGreaterThan(0);
    for (const spy of spies) expect(spy).toHaveBeenCalled();
  });
});
