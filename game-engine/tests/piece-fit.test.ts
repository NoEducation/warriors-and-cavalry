import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingLayer } from '../src/render/building-layer';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { pieceFit } from '../src/render/piece-fit';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import { combatWorld } from './combat-world';
import { knowWalls } from './know-walls';

const { ThinWall, LowWall, Wall, GreatWall, Stairs, Tower } = ObjectKind;

/** Which neighbours the thin wall on (5, 5) runs to, as `dx,dy`. */
function runs(world: World): string[] {
  return (pieceFit(world, world.objectAt(5, 5)!).arms ?? []).map(({ dx, dy }) => `${dx},${dy}`);
}

function box(layer: BuildingLayer, tx: number, ty: number): THREE.Box3 {
  return new THREE.Box3().setFromObject(layer.object.children.find((o) => o.position.x === tx && o.position.z === ty)!);
}

describe('pieceFit', () => {
  it('runs a thin wall to its neighbours, and to a corner only where nothing else leads there', () => {
    const world = combatWorld();
    world.spawn(ThinWall, 5, 5);
    expect(runs(world)).toEqual([]);
    world.spawn(ThinWall, 6, 6);
    expect(runs(world)).toEqual(['1,1']);
    world.spawn(Wall, 6, 5);
    expect(runs(world)).toEqual(['1,0']);
    world.spawn(ObjectKind.WheatFarm, 1, 5); // a field has no wall to meet
    world.spawn(ObjectKind.Tree, 5, 4);
    expect(runs(world)).toEqual(['1,0']);
  });

  it('reaches a tower across the strip it stands back by', () => {
    const world = combatWorld();
    world.spawn(ThinWall, 5, 5);
    world.spawn(Tower, 6, 5);
    expect(pieceFit(world, world.objectAt(5, 5)!).arms![0].reach).toBeGreaterThan(0);
  });

  it('shows stone where a wall steps down to a lower one, and none the other way', () => {
    const world = combatWorld();
    const high = world.spawn(GreatWall, 5, 5);
    const low = world.spawn(LowWall, 6, 5);
    expect(pieceFit(world, high)).toEqual({ steps: ['east'] });
    expect(pieceFit(world, low)).toEqual({});
  });

  it('lifts stairs to the wall they lean on', () => {
    const world = combatWorld();
    world.spawn(LowWall, 5, 5);
    expect(pieceFit(world, world.spawn(Stairs, 5, 6))).toEqual({ rise: 0.7 });
    world.spawn(Wall, 8, 5);
    expect(pieceFit(world, world.spawn(Stairs, 8, 6))).toEqual({});
  });
});

describe('BuildingLayer with the new walls', () => {
  it('draws a thin wall narrow, and turns it to a neighbour placed later', () => {
    const world = combatWorld();
    world.spawn(ThinWall, 5, 5);
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    const lone = box(layer, 5, 5).getSize(new THREE.Vector3());
    expect(lone.x).toBeCloseTo(1, 1);
    expect(lone.z).toBeLessThan(0.35);
    world.spawn(ThinWall, 5, 6);
    world.spawn(ThinWall, 5, 4);
    layer.update(world);
    const turned = box(layer, 5, 5).getSize(new THREE.Vector3());
    expect(turned.x).toBeLessThan(0.35);
    expect(turned.z).toBeCloseTo(1, 1);
    layer.dispose();
  });

  it('redraws a raised wall and the stairs beside it', () => {
    const world = knowWalls(combatWorld());
    world.spawn(LowWall, 5, 5);
    world.spawn(Stairs, 5, 6);
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    const [wall, stairs] = [box(layer, 5, 5).max.y, box(layer, 5, 6).max.y];
    expect(world.apply({ type: 'placeWallLine', kind: GreatWall, fromTx: 5, fromTy: 5, toTx: 5, toTy: 5 }).ok).toBe(true);
    layer.update(world);
    expect(box(layer, 5, 5).max.y).toBeGreaterThan(wall + 0.9);
    expect(box(layer, 5, 6).max.y).toBeCloseTo(stairs + 1, 1);
    expect(layer.buildingCount).toBe(2);
    layer.dispose();
  });
});
