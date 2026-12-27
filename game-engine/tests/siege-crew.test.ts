// The people drawn at the siege engines, and the moving parts they work.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { armAngle, logOffset, SIEGE_MOTION_CONFIG, stoneShown } from '../src/render/siege-motion';
import { UnitLayer } from '../src/render/unit-layer';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld, run } from './combat-world';

function mesh(layer: UnitLayer, part: string): THREE.InstancedMesh {
  return layer.object.getObjectByName(`unit-${part}`) as THREE.InstancedMesh;
}

/** Where every person `layer` shows stands. */
function people(layer: UnitLayer): THREE.Vector3[] {
  const torsos = mesh(layer, 'torso');
  const at = new THREE.Matrix4();
  return Array.from({ length: torsos.count }, (_, i) => {
    torsos.getMatrixAt(i, at);
    return new THREE.Vector3().setFromMatrixPosition(at);
  });
}

function drawn(world: World): UnitLayer {
  const layer = new UnitLayer();
  layer.update(world, 0);
  return layer;
}

describe('the crew of a siege engine', () => {
  it.each([UnitKind.Catapult, UnitKind.BatteringRam])('of kind %i is two people, or four at its first level, each in their own place beside it', (kind) => {
    const world = combatWorld();
    const engine = world.spawnUnit(0, kind, 10, 10) as { level: number };
    const layer = drawn(world);
    expect(people(layer)).toHaveLength(2);
    engine.level = 1;
    layer.update(world, 0);
    const crew = people(layer);
    expect(crew).toHaveLength(4);
    for (const [i, person] of crew.entries()) {
      for (const other of crew.slice(i + 1)) expect(person.distanceTo(other)).toBeGreaterThan(0.4);
    }
    expect(mesh(layer, 'spear').count).toBe(0);
    layer.dispose();
  });

  it('has room to be drawn for a whole army of engines', () => {
    const world = combatWorld();
    for (let i = 0; i < 60; i++) (world.spawnUnit(0, UnitKind.BatteringRam, i % 30, 10) as { level: number }).level = 2;
    const layer = drawn(world);
    expect(people(layer)).toHaveLength(240);
    expect(mesh(layer, 'torso').instanceMatrix.count).toBeGreaterThanOrEqual(240);
    layer.dispose();
  });

  it('falls where it stood when the engine is destroyed', () => {
    const world = combatWorld();
    const engine = world.spawnUnit(0, UnitKind.Catapult, 10, 10) as { hitPoints: number };
    run(world, 1);
    const layer = drawn(world);
    engine.hitPoints = 0;
    run(world, 1);
    layer.update(world, 0);
    expect(layer.object.getObjectByName('catapult')).toBeUndefined();
    expect(people(layer)).toHaveLength(2);
    layer.dispose();
  });
});

describe('the moving parts', () => {
  it('bring the arm down and a new stone into the cup before the next shot', () => {
    expect(armAngle(0)).toBe(SIEGE_MOTION_CONFIG.armUp);
    expect(armAngle(1)).toBeCloseTo(SIEGE_MOTION_CONFIG.armDown);
    expect([stoneShown(0.3), stoneShown(1)]).toEqual([false, true]);
  });

  it('draw the log back and swing it in time for the next blow, or let it hang when the work is done', () => {
    for (const reload of [20, 14]) {
      expect(logOffset(0, reload, true)).toBeCloseTo(SIEGE_MOTION_CONFIG.strike);
      expect(logOffset(reload - SIEGE_MOTION_CONFIG.swingTicks, reload, true)).toBeCloseTo(-SIEGE_MOTION_CONFIG.drawBack);
      expect(logOffset(reload - 0.01, reload, true)).toBeCloseTo(SIEGE_MOTION_CONFIG.strike, 1);
      expect(logOffset(10, reload, false)).toBe(0);
    }
    expect(logOffset(Infinity, 20, true)).toBe(0);
  });
});
