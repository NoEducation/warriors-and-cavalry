import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { REACH_RING_CONFIG, ReachRings } from '../src/render/ReachRings';
import { reachOutline } from '../src/render/reachOutline';
import { UnitLayer } from '../src/render/UnitLayer';
import { GameMap } from '../src/sim/GameMap';
import { ObjectKind } from '../src/sim/ObjectKind';
import { TileType } from '../src/sim/tiles';
import { Side, UnitKind } from '../src/sim/UnitKind';
import { World } from '../src/sim/World';
import { combatWorld, place } from './combatWorld';

const MIDDLE = REACH_RING_CONFIG.rows.findIndex((row) => row.offset === 0);
const ROWS = REACH_RING_CONFIG.rows.length;

/** The distance from (x, z) to the reach row of the first band's direction `s`. */
function radiusOf(rings: ReachRings, x: number, z: number, s = 0): number {
  const p = (rings.object.geometry.getAttribute('position') as THREE.BufferAttribute).array;
  const i = (s * ROWS + MIDDLE) * 3;
  return Math.hypot(p[i] - x, p[i + 2] - z);
}

describe('ReachRings', () => {
  it('bands only selected player Archers', () => {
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
    expect(rings.object.geometry.drawRange.count).toBe(REACH_RING_CONFIG.segments * (ROWS - 1) * 6);
  });

  it('fades out at both edges of the band and is faint at its middle', () => {
    const { rows, opacity } = REACH_RING_CONFIG;
    expect(rows[0].alpha).toBe(0);
    expect(rows[ROWS - 1].alpha).toBe(0);
    expect(opacity).toBeLessThan(0.25);
  });

  it('is wider for an Archer on a tower than on the ground', () => {
    const world = combatWorld(48);
    place(world, ObjectKind.Tower, 20, 20);
    const onGround = world.spawnUnit(Side.Player, UnitKind.Archer, 20, 4).id;
    const onTower = world.spawnUnit(Side.Player, UnitKind.Archer, 20, 20).id;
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
    expect(ground).toBeGreaterThan(12);
    expect(ground).toBeLessThan(14.5);
    expect(tower).toBeGreaterThan(24);
    expect(tower).toBeLessThan(27);
  });
});

describe('reachOutline', () => {
  it('reaches farther down a slope than up it', () => {
    // Ground falling away toward +x: corner height 3 at x = 0 down to 0 at x = 30.
    const heights = new Float32Array(41 * 41);
    for (let cy = 0; cy <= 40; cy++) for (let cx = 0; cx <= 40; cx++) heights[cy * 41 + cx] = Math.max(0, 3 - cx / 10);
    const world = new World(new GameMap(40, 40, 1, heights, new Uint8Array(40 * 40).fill(TileType.Grass)));
    const radii = new Float32Array(8);
    reachOutline(world, 15, 20, radii);
    expect(radii[0]).toBeGreaterThan(radii[4] + 2); // +x downhill against -x uphill
  });
});
