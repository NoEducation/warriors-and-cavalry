import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GRASS_VIEW_CONFIG, GrassLayer } from '../src/render/grass/grass-layer';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

/** A flat meadow of `width` x `height` tiles whose first four columns are sand. */
function meadow(width = 24, height = 20): World {
  const tiles = new Uint8Array(width * height).map((_, i) => (i % width < 4 ? TileType.Sand : TileType.Grass));
  return new World(new GameMap(width, height, 5, new Float32Array((width + 1) * (height + 1)).fill(1), tiles));
}

/** Where every plant stands once all blocks in reach are planted. */
function plants(layer: GrassLayer, world: World): THREE.Vector3[] {
  for (let i = 0; i < 20; i++) layer.update(world, 0);
  const matrix = new THREE.Matrix4();
  return layer.object.children.flatMap((mesh) => {
    const instanced = mesh as THREE.InstancedMesh;
    return Array.from({ length: instanced.count }, (_, i) => {
      instanced.getMatrixAt(i, matrix);
      return new THREE.Vector3().setFromMatrixPosition(matrix);
    });
  });
}

const on = (points: readonly THREE.Vector3[], tx: number, ty: number): number =>
  points.filter((p) => Math.floor(p.x) === tx && Math.floor(p.z) === ty).length;

describe('GrassLayer', () => {
  it('grows on grass tiles only, never outside the map, also with the camera at its edge', () => {
    const world = meadow();
    const layer = new GrassLayer(world);
    layer.look(23.9, 0, 10);
    const all = plants(layer, world);
    expect(all.length).toBeGreaterThan(500);
    for (const p of all) expect(world.map.tileAt(Math.floor(p.x), Math.floor(p.z))).toBe(TileType.Grass);
    layer.dispose();
    expect(layer.object.children).toHaveLength(0);
  });

  it('gives the same plants for the same world', () => {
    const [a, b] = [meadow(), meadow()].map((world) => {
      const layer = new GrassLayer(world);
      layer.look(12, 10, 10);
      return plants(layer, world);
    });
    expect(a).toEqual(b);
  });

  it('clears the tiles under a building that reaches into the next block', () => {
    const world = meadow();
    const layer = new GrassLayer(world);
    layer.look(12, 10, 10);
    // The building reaches over the border between two blocks (at x = 16).
    const tiles = [[14, 6], [15, 7], [16, 6], [17, 7]] as const;
    const before = plants(layer, world);
    const grassy = tiles.filter(([x, y]) => on(before, x, y) > 0);
    expect(grassy.length).toBeGreaterThan(0);
    world.spawn(ObjectKind.Keep, 14, 6);
    const during = plants(layer, world);
    for (const [x, y] of tiles) expect(on(during, x, y)).toBe(0);
  });

  it('grows back on the tiles of a wall that is torn down', () => {
    const world = meadow();
    world.spawn(ObjectKind.Keep, 6, 12);
    const layer = new GrassLayer(world);
    layer.look(14, 6, 10);
    const [tx, ty] = [13, 4];
    const before = on(plants(layer, world), tx, ty);
    const wall = world.spawn(ObjectKind.Wall, tx, ty);
    expect(on(plants(layer, world), tx, ty)).toBe(0);
    expect(world.apply({ type: 'demolish', objectId: wall.id }).ok).toBe(true);
    expect(on(plants(layer, world), tx, ty)).toBe(before);
    expect(before).toBeGreaterThan(0);
  });

  it('thins as the camera rises and draws nothing from far away', () => {
    const world = meadow();
    const layer = new GrassLayer(world);
    layer.look(12, 10, 10);
    const near = plants(layer, world).length;
    layer.look(12, 10, GRASS_VIEW_CONFIG.fullDistance);
    expect(plants(layer, world).length).toBeLessThan(near * 0.8);
    layer.look(12, 10, GRASS_VIEW_CONFIG.maxDistance + 1);
    layer.update(world, 0);
    expect(layer.object.visible).toBe(false);
  });
});
