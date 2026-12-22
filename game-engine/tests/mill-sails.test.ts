import * as THREE from 'three';
import { expect, it } from 'vitest';
import { MillSails } from '../src/render/mill-sails';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

it('turns a set of sails inside every farm, stands still while the game does, and follows demolishing', () => {
  const world = new World(new GameMap(16, 16, 1, new Float32Array(17 * 17), new Uint8Array(256).fill(TileType.Grass)));
  const farm = world.spawn(ObjectKind.WheatFarm, 1, 1);
  const layer = new MillSails(world);
  world.spawn(ObjectKind.Hovel, 8, 8);
  layer.update(world, 0);
  expect(layer.object.children).toHaveLength(1);
  const sails = layer.object.children[0];
  const start = sails.rotation.z;
  layer.update(world, 0);
  expect(sails.rotation.z).toBe(start);
  for (let i = 0; i < 40; i++) {
    world.tick();
    layer.update(world, 0.5);
    const box = new THREE.Box3().setFromObject(sails, true);
    expect(box.min.x).toBeGreaterThanOrEqual(1);
    expect(box.max.x).toBeLessThanOrEqual(5);
    expect(box.max.z).toBeLessThanOrEqual(5);
    expect(box.min.y).toBeGreaterThan(0.6); // clear of the ripe crop
  }
  expect(sails.rotation.z).not.toBe(start);
  world.apply({ type: 'demolish', objectId: farm.id });
  layer.update(world, 0);
  expect(layer.object.children).toHaveLength(0);
  layer.dispose();
});
