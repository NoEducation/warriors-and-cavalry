import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingLayer } from '../src/render/building-layer';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { BATTLEMENT_SIZES } from '../src/render/buildings/battlements';
import { WALL_SIZES } from '../src/render/buildings/castle-parts';
import { wallParapets } from '../src/render/wall-parapets';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

function flatWorld(): World {
  return new World(new GameMap(12, 12, 1, new Float32Array(13 * 13), new Uint8Array(12 * 12).fill(TileType.Grass)));
}

/** The highest point of the mesh's geometry within `x0..x1` (model space), across the whole tile depth. */
function topIn(mesh: THREE.Mesh, x0: number, x1: number): number {
  const position = mesh.geometry.getAttribute('position');
  let top = -Infinity;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    if (x > x0 && x < x1) top = Math.max(top, position.getY(i));
  }
  return top;
}

describe('wallParapets', () => {
  it('leaves out the sides where the walk goes on into another wall, gate, tower or stairs', () => {
    const world = flatWorld();
    const wall = world.spawn(ObjectKind.Wall, 4, 4);
    expect(wallParapets(world, wall)).toEqual(['north', 'east', 'south', 'west']);
    world.spawn(ObjectKind.Wall, 5, 4);
    world.spawn(ObjectKind.Stairs, 4, 5);
    expect(wallParapets(world, wall)).toEqual(['north', 'west']);
    world.spawn(ObjectKind.Tower, 2, 3);
    expect(wallParapets(world, wall)).toEqual(['north']);
    expect(wallParapets(world, world.spawn(ObjectKind.Hovel, 8, 8))).toEqual([]);
  });

  it('builds capped merlons, two to a side, that stand above the walk with a gap between them', () => {
    const mesh = new BuildingMeshFactory().create(ObjectKind.Wall, undefined, {}, ['north', 'south']);
    const { breastwork, merlonHeight, cap } = BATTLEMENT_SIZES;
    const merlonTop = WALL_SIZES.walkHeight + breastwork + merlonHeight + cap;
    expect(topIn(mesh, 0.05, 0.45)).toBeCloseTo(merlonTop);
    expect(topIn(mesh, 0.55, 0.95)).toBeCloseTo(merlonTop);
    // Nothing rises above the breastwork in the crenel between the two merlons.
    expect(topIn(mesh, 0.43, 0.57)).toBeLessThanOrEqual(WALL_SIZES.walkHeight + breastwork + 1e-6);
  });

  it('remakes a wall when the wall beside it is built, dropping the battlements across the walk', () => {
    const world = flatWorld();
    const wall = world.spawn(ObjectKind.Wall, 4, 4);
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    const vertices = (): number => {
      const mesh = layer.object.children.find((c) => c.position.x === wall.tx && c.position.z === wall.ty)!.getObjectByName('wall-masonry') as THREE.Mesh;
      return mesh.geometry.getAttribute('position').count;
    };
    const lone = vertices();
    world.spawn(ObjectKind.Wall, 5, 4);
    layer.update(world);
    expect(vertices()).toBeLessThan(lone);
    layer.dispose();
  });
});
