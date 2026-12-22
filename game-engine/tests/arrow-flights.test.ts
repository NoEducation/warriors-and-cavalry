import * as THREE from 'three';
import { PEASANT_JOINTS } from '../src/render/peasant-parts';
import { describe, expect, it } from 'vitest';
import { ArrowFlights } from '../src/render/arrow-flights';
import { UnitLayer } from '../src/render/unit-layer';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld, run } from './combat-world';

function first(group: THREE.Object3D, name: string): THREE.Matrix4 {
  const mesh = group.getObjectByName(name) as THREE.InstancedMesh;
  expect(mesh.count).toBeGreaterThan(0);
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(0, matrix);
  return matrix;
}

describe('visible archer shots', () => {
  it('leaves the raised bow once per strike, rises then falls along the arc and expires on game time', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Archer, 3, 5);
    world.spawnUnit(1, UnitKind.Spearman, 15, 5);
    const units = new UnitLayer();
    const arrows = new ArrowFlights();
    world.tick();
    arrows.update(world, 0);
    expect(arrows.inFlight).toBe(0);
    run(world, 2);
    units.update(world, 0);
    arrows.update(world, 0);
    const hand = new THREE.Vector3(0, PEASANT_JOINTS.hand, 0).applyMatrix4(first(units.object, 'unit-bow'));
    const start = first(arrows.object, 'arrows');
    expect(new THREE.Vector3().setFromMatrixPosition(start).distanceTo(hand)).toBeLessThan(0.04);
    expect(new THREE.Vector3(0, 0, 1).transformDirection(start).y).toBeGreaterThan(0);
    const mesh = arrows.object.getObjectByName('arrows') as THREE.InstancedMesh;
    const trail = mesh.geometry.getAttribute('trailLength');
    expect(trail).toBeDefined();
    expect(trail.getX(0)).toBeLessThan(0.15);
    run(world, 3);
    arrows.update(world, 0.1);
    const mid = first(arrows.object, 'arrows');
    expect(mid.elements[13]).toBeGreaterThan(1.7);
    expect(trail.getX(0)).toBeGreaterThan(0.8);
    arrows.update(world, 0.1);
    expect(arrows.inFlight).toBe(1);
    expect(first(arrows.object, 'arrows')).toEqual(mid);
    run(world, 2);
    arrows.update(world, 0.4);
    const end = first(arrows.object, 'arrows');
    expect(end.elements[12]).toBeGreaterThan(mid.elements[12]);
    expect(new THREE.Vector3(0, 0, 1).transformDirection(end).y).toBeLessThan(0);
    run(world, 3);
    arrows.update(world, 0);
    expect(arrows.inFlight).toBe(0);
    arrows.dispose();
    units.dispose();
    expect(arrows.object.children).toHaveLength(0);
  });

  it('flies to a tower platform even when a whole volley removes the target before the first frame', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Tower, 14, 5);
    for (let i = 0; i < 6; i++) world.spawnUnit(0, UnitKind.Archer, 2, 5);
    const target = world.spawnUnit(1, UnitKind.Archer, 14, 5);
    const arrows = new ArrowFlights();
    run(world, 3);
    expect(world.unitById(target.id)).toBeUndefined();
    arrows.update(world, 0);
    expect(arrows.inFlight).toBe(6);
    run(world, 5);
    arrows.update(world, 0.6);
    expect(first(arrows.object, 'arrows').elements[13]).toBeGreaterThan(2.9);
    arrows.dispose();
  });

  it('has a bright shaft and contrasting ends visible against the terrain', () => {
    const arrows = new ArrowFlights();
    const mesh = arrows.object.getObjectByName('arrows') as THREE.InstancedMesh;
    const geometry = mesh.geometry;
    geometry.computeBoundingBox();
    const size = geometry.boundingBox!.getSize(new THREE.Vector3());
    expect(size.z).toBeGreaterThan(0.8);
    expect(size.x).toBeGreaterThan(0.06);
    const colors = geometry.getAttribute('color');
    const reds = Array.from({ length: colors.count }, (_, i) => colors.getX(i));
    expect(Math.max(...reds)).toBeGreaterThan(0.9);
    expect(Math.min(...reds)).toBeLessThan(0.1);
    arrows.dispose();
  });
});
