import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ArrowFlights } from '../src/render/arrow-flights';
import { HealthBars } from '../src/render/health-bars';
import { UNIT_RENDER_CONFIG, UnitLayer } from '../src/render/unit-layer';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld, place, run, runUntil } from './combat-world';

function mesh(group: THREE.Object3D, name: string): THREE.InstancedMesh {
  const found = group.getObjectByName(name);
  if (!(found instanceof THREE.InstancedMesh)) throw new Error(`no instanced mesh ${name}`);
  return found;
}

const colorOf = (m: THREE.InstancedMesh, i: number): number => {
  const c = new THREE.Color();
  m.getColorAt(i, c);
  return c.getHex();
};

describe('UnitLayer', () => {
  it('faces the enemy through the shot and recovery with the bow upright at release', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Archer, 3, 5);
    world.spawnUnit(1, UnitKind.Spearman, 13, 5);
    const layer = new UnitLayer();
    const matrix = new THREE.Matrix4();
    run(world, 3);
    layer.update(world, 0);
    mesh(layer.object, 'unit-bow').getMatrixAt(0, matrix);
    expect(new THREE.Vector3(0, 1, 0).transformDirection(matrix).y).toBeGreaterThan(0.98);
    run(world, 6);
    layer.update(world, 0);
    mesh(layer.object, 'unit-head').getMatrixAt(0, matrix);
    expect(new THREE.Vector3(0, 0, 1).transformDirection(matrix).x).toBeGreaterThan(0.98);
    layer.dispose();
  });

  it('draws each unit with a tunic of its side, and a spear or a bow', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    world.spawnUnit(0, UnitKind.Spearman, 4, 2);
    world.spawnUnit(RAIDERS, UnitKind.Archer, 30, 30);
    const layer = new UnitLayer();
    layer.update(world, 0);
    const torso = mesh(layer.object, 'unit-torso');
    expect(torso.count).toBe(3);
    expect(mesh(layer.object, 'unit-helmet').count).toBe(2);
    expect(mesh(layer.object, 'unit-spear').count).toBe(2);
    expect(mesh(layer.object, 'unit-bow').count).toBe(1);
    const tunics = [0, 1, 2].map((i) => colorOf(torso, i));
    const blue = new THREE.Color(UNIT_RENDER_CONFIG.tunic.slots[0]).getHex();
    const red = new THREE.Color(UNIT_RENDER_CONFIG.tunic.raiders).getHex();
    expect(tunics).toEqual([blue, blue, red]);
  });

  it('tells an Archer from a Spearman: a hood, a quiver and a longbow against a helmet, a shield and a spear', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    world.spawnUnit(0, UnitKind.Archer, 4, 2);
    world.spawnUnit(0, UnitKind.Archer, 6, 2);
    const layer = new UnitLayer();
    layer.update(world, 0);
    expect(mesh(layer.object, 'unit-helmet').count).toBe(1);
    expect(mesh(layer.object, 'unit-shield').count).toBe(1);
    expect(mesh(layer.object, 'unit-archerhood').count).toBe(2);
    expect(mesh(layer.object, 'unit-quiver').count).toBe(2);
    const hood = colorOf(mesh(layer.object, 'unit-archerhood'), 0);
    expect(hood).toBe(new THREE.Color(UNIT_RENDER_CONFIG.hood.slots[0]).getHex());
    expect(hood).not.toBe(new THREE.Color(UNIT_RENDER_CONFIG.helmet.slots[0]).getHex());
  });

  it('draws a Knight in plate with a closed helm, a sword and a heater shield, and no spear', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Knight, 2, 2);
    const layer = new UnitLayer();
    layer.update(world, 0);
    for (const part of ['knighthelm', 'sword', 'heatershield', 'plate']) expect(mesh(layer.object, `unit-${part}`).count, part).toBe(1);
    for (const part of ['spear', 'helmet', 'shield', 'bow']) expect(mesh(layer.object, `unit-${part}`).count, part).toBe(0);
  });

  it("a slot 1 soldier wears slot 1's tunic", () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    world.spawnUnit(1, UnitKind.Spearman, 4, 2);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 6, 2);
    const layer = new UnitLayer();
    layer.update(world, 0);
    const torso = mesh(layer.object, 'unit-torso');
    const [blue, crimson, raider] = [0, 1, 2].map((i) => colorOf(torso, i));
    expect(crimson).toBe(new THREE.Color(UNIT_RENDER_CONFIG.tunic.slots[1]).getHex());
    expect(new Set([blue, crimson, raider]).size).toBe(3);
  });

  it('frees everything on dispose', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    const layer = new UnitLayer();
    layer.update(world, 0);
    layer.dispose();
    expect(layer.object.children).toHaveLength(0);
  });
});

describe('HealthBars', () => {
  it('shows one bar per damaged unit and damaged building, none while all are whole', () => {
    const world = combatWorld();
    const keep = place(world, ObjectKind.Keep, 10, 10);
    const units = new UnitLayer();
    const bars = new HealthBars(units);
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    bars.update(world, 0);
    expect(mesh(bars.object, 'health-back').count).toBe(0);
    world.spawnUnit(RAIDERS, UnitKind.Archer, 15, 20); // attacks the Keep, then fights the Spearman
    runUntil(world, () => world.buildingHitPoints(keep.id)!.current < 600, 300);
    units.update(world, 0);
    bars.update(world, 0);
    expect(mesh(bars.object, 'health-back').count).toBeGreaterThanOrEqual(1);
    bars.dispose();
    expect(bars.object.children).toHaveLength(0);
  });
});

describe('ArrowFlights', () => {
  it('shows no arrow when an archer strikes the keep with a knife', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 10, 10);
    const archer = world.spawnUnit(RAIDERS, UnitKind.Archer, 12, 14);
    runUntil(world, () => archer.lastStrikeTick >= 0, 100);
    const arrows = new ArrowFlights();
    arrows.update(world, 0);
    expect(arrows.inFlight).toBe(0);
    arrows.dispose();
  });

  it('looses an arrow against a soldier and drops it once landed', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 10, 10);
    world.spawnUnit(0, UnitKind.Spearman, 15, 16);
    world.spawnUnit(RAIDERS, UnitKind.Archer, 15, 20);
    const arrows = new ArrowFlights();
    runUntil(world, () => {
      arrows.update(world, 0);
      return arrows.inFlight > 0;
    }, 300);
    expect(mesh(arrows.object, 'arrows').count).toBe(1);
    run(world, 5);
    arrows.update(world, 0);
    expect(arrows.inFlight).toBe(0);
    arrows.dispose();
  });
});
