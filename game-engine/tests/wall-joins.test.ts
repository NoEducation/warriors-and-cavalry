import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingLayer } from '../src/render/building-layer';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { TOWER_WALL_GAP } from '../src/render/buildings/tower-shape';
import { wallJoins } from '../src/render/wall-joins';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

function flatWorld(): World {
  return new World(new GameMap(12, 12, 1, new Float32Array(13 * 13), new Uint8Array(12 * 12).fill(TileType.Grass)));
}

describe('wallJoins', () => {
  it('reaches a wall across the gap on each side that has a tower', () => {
    const world = flatWorld();
    world.spawn(ObjectKind.Tower, 5, 4);
    const wall = world.spawn(ObjectKind.Wall, 4, 4);
    expect(wallJoins(world, wall)).toEqual({ east: TOWER_WALL_GAP });
    expect(wallJoins(world, world.spawn(ObjectKind.Wall, 1, 1))).toEqual({});
  });

  it('joins a gate on its pier sides only', () => {
    const world = flatWorld();
    world.spawn(ObjectKind.Tower, 5, 4);
    world.spawn(ObjectKind.Wall, 3, 4);
    // A wall west of it: the gate passes north–south, so its piers are west and east and it joins the tower.
    const gate = world.spawn(ObjectKind.Gate, 4, 4);
    expect(gate.facing).toBe('north');
    expect(wallJoins(world, gate)).toEqual({ east: TOWER_WALL_GAP });
    // Facing east, the opening runs toward the tower: no join across it.
    expect(wallJoins(world, { ...gate, facing: 'east' })).toEqual({});
  });

  it('gives the wall mesh a block reaching into the tower footprint', () => {
    const plain = new THREE.Box3().setFromObject(new BuildingMeshFactory().create(ObjectKind.Wall));
    const joined = new THREE.Box3().setFromObject(new BuildingMeshFactory().create(ObjectKind.Wall, undefined, { east: 0.2 }, []));
    expect(plain.max.x).toBeCloseTo(1);
    expect(joined.max.x).toBeCloseTo(1.2);
  });

  it('remakes a wall beside a tower built after it, and again when the tower goes', () => {
    const world = flatWorld();
    const wall = world.spawn(ObjectKind.Wall, 4, 4);
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    const wallReach = (): number => {
      const mesh = layer.object.children.find((c) => c.position.x === wall.tx)!.getObjectByName('wall-masonry') as THREE.Mesh;
      mesh.geometry.computeBoundingBox();
      return mesh.geometry.boundingBox!.max.x;
    };
    const lone = 1;
    expect(wallReach()).toBeCloseTo(lone);
    const tower = world.spawn(ObjectKind.Tower, 5, 4);
    layer.update(world);
    expect(wallReach()).toBeCloseTo(1 + TOWER_WALL_GAP);
    world.apply({ type: 'demolish', objectId: tower.id });
    layer.update(world);
    expect(wallReach()).toBeCloseTo(lone);
    layer.dispose();
  });
});
