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

/** The world box of instance `index` of the part called `name`. */
function bounds(layer: AnimalLayer, name: string, index: number): THREE.Box3 {
  const part = mesh(layer, name);
  const matrix = new THREE.Matrix4();
  part.getMatrixAt(index, matrix);
  return new THREE.Box3().setFromBufferAttribute(part.geometry.clone().applyMatrix4(matrix).getAttribute('position') as THREE.BufferAttribute);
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
    expect(mesh(layer, 'animal-deershin').count).toBe(8);
    expect(mesh(layer, 'animal-deerneck').count).toBe(2);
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

  it('stands a deer on its hooves and brings its muzzle down into the grass to graze', () => {
    const world = combatWorld();
    Object.assign(world.spawnAnimal(AnimalKind.Deer, 5, 6), { restTicks: 10_000 }); // it stays put, grazing for half of every cycle
    const layer = new AnimalLayer();
    const muzzle: number[] = [];
    const neckTop: number[] = [];
    for (let second = 0; second < 10; second++) {
      layer.update(world, 0);
      for (let leg = 0; leg < 4; leg++) expect(Math.abs(bounds(layer, 'animal-deershin', leg).min.y)).toBeLessThan(0.025);
      muzzle.push(bounds(layer, 'animal-deerhead', 0).min.y);
      neckTop.push(bounds(layer, 'animal-deerneck', 0).max.y);
      for (let i = 0; i < 10; i++) world.tick();
    }
    expect(Math.min(...muzzle)).toBeLessThan(0.16);
    expect(Math.max(...muzzle)).toBeGreaterThan(0.5);
    // The dipped neck stays in the shoulders, whose back is 0.58 up.
    expect(Math.min(...neckTop)).toBeLessThan(0.58);
    layer.dispose();
  });

  it('keeps all four paws of a wolf on the ground, standing and sitting, and its tail out of it', () => {
    const world = combatWorld();
    Object.assign(world.spawnAnimal(AnimalKind.Wolf, 20, 20), { restTicks: 10_000 }); // it stays put, sitting for part of every cycle
    const layer = new AnimalLayer();
    const rump: number[] = [];
    for (let second = 0; second < 15; second++) {
      layer.update(world, 0);
      const heights = [0, 1, 2, 3].map((leg) => bounds(layer, 'animal-wolfshin', leg).min.y);
      rump.push(bounds(layer, 'animal-wolfbody', 0).min.y);
      // Halfway down it may shuffle a little; at rest it may not.
      for (const y of heights) expect(Math.abs(y)).toBeLessThan(0.04);
      expect(bounds(layer, 'animal-wolftail', 0).min.y).toBeGreaterThan(-0.01);
      for (let i = 0; i < 10; i++) world.tick();
    }
    expect(Math.max(...rump) - Math.min(...rump)).toBeGreaterThan(0.08); // it did both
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
