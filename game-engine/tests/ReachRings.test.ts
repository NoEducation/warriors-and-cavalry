import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { REACH_RING_CONFIG, ReachRings } from '../src/render/ReachRings';
import { UnitLayer } from '../src/render/UnitLayer';
import { ObjectKind } from '../src/sim/ObjectKind';
import { Side, UnitKind } from '../src/sim/UnitKind';
import { combatWorld, place } from './combatWorld';

/** The distance from (x, z) to the middle row of the first ring's first point. */
function radiusOf(rings: ReachRings, x: number, z: number): number {
  const p = (rings.object.geometry.getAttribute('position') as THREE.BufferAttribute).array;
  return Math.hypot(p[3] - x, p[5] - z);
}

describe('ReachRings', () => {
  it('rings only selected player Archers', () => {
    const world = combatWorld();
    const archer = world.spawnUnit(Side.Player, UnitKind.Archer, 5, 5).id;
    const spear = world.spawnUnit(Side.Player, UnitKind.Spearman, 8, 8).id;
    const units = new UnitLayer();
    units.update(world, 0);
    const rings = new ReachRings();
    rings.update(world, [spear], units, 0);
    expect(rings.object.visible).toBe(false);
    rings.update(world, [archer, spear], units, 0);
    expect(rings.object.visible).toBe(true);
    expect(rings.object.geometry.drawRange.count).toBe(REACH_RING_CONFIG.segments * 2 * 6);
  });

  it('is wider for an Archer on a tower than on the ground', () => {
    const world = combatWorld();
    place(world, ObjectKind.Tower, 10, 10);
    const onGround = world.spawnUnit(Side.Player, UnitKind.Archer, 2, 2).id;
    const onTower = world.spawnUnit(Side.Player, UnitKind.Archer, 10, 10).id;
    const units = new UnitLayer();
    units.update(world, 0);
    const rings = new ReachRings();
    const feet = new THREE.Vector3();
    rings.update(world, [onGround], units, 0);
    units.placeOf(world, world.unitById(onGround)!, 0, feet);
    const ground = radiusOf(rings, feet.x, feet.z);
    rings.update(world, [onTower], units, 0);
    units.placeOf(world, world.unitById(onTower)!, 0, feet);
    const tower = radiusOf(rings, feet.x, feet.z);
    expect(ground).toBeCloseTo(6.5);
    expect(tower).toBeCloseTo(12.5);
  });
});
