import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingLayer } from '../src/render/building-layer';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import { standHeight } from '../src/sim/stand-height';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { playingWorld, warWorld } from './match-world';
import { knowWalls } from './know-walls';

const SIZE = 16;

function flatWorld(): World {
  const heights = new Float32Array((SIZE + 1) * (SIZE + 1));
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  return new World(new GameMap(SIZE, SIZE, 1, heights, tiles));
}

/** The banners drawn in `layer`. */
function banners(layer: BuildingLayer): THREE.Object3D[] {
  const found: THREE.Object3D[] = [];
  layer.object.traverse((o) => o.name === 'owner-banner' && found.push(o));
  return found;
}

describe('BuildingLayer', () => {
  it('lowers only the attacked span and its walk, keeping it blocked until breached', () => {
    const world = knowWalls(warWorld(), 1);
    for (const tx of [98, 99]) {
      expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Wall, tx, ty: 89 }, 1).ok).toBe(true);
    }
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    const height = (tx: number): number => {
      const wall = layer.object.children.find(o => o.position.x === tx && o.position.z === 89)!;
      return new THREE.Box3().setFromObject(wall).max.y;
    };
    const goal = world.objectAt(98, 89)!;
    const unitIds = Array.from({ length: 10 }, () => world.spawnUnit(0, UnitKind.Spearman, 98, 88).id);
    const top = height(98);
    const neighbour = height(99);
    const walk = standHeight(world, 98, 89);
    world.apply({ type: 'orderAttack', unitIds, targetObjectId: goal.id });
    world.tick();
    layer.update(world);
    expect(world.buildingHitPoints(goal.id)?.current).toBe(148);
    const chipped = height(98);
    expect(chipped).toBeLessThan(top);
    for (let i = 0; i < 300; i++) world.tick();
    layer.update(world);
    expect(height(98)).toBeLessThan(chipped);
    expect(height(99)).toBe(neighbour);
    expect(standHeight(world, 98, 89)).toBeLessThan(walk);
    expect(world.isWalkable(98, 89)).toBe(false);
    for (let i = 0; i < 500; i++) world.tick();
    layer.update(world);
    expect(world.isWalkable(98, 89)).toBe(true);
    layer.dispose();
  });

  it('replaces the keep hall with a taller, more detailed model in place', () => {
    const world = warWorld();
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    const mesh = (): THREE.Mesh => layer.object.children.find((o) => o.position.x === 22 && o.position.z === 22) as THREE.Mesh;
    const hall = mesh();
    const height = new THREE.Box3().setFromObject(hall).max.y;
    world.apply({ type: 'upgradeKeep', objectId: world.objectAt(22, 22)!.id });
    layer.update(world);
    expect(layer.buildingCount).toBe(2);
    expect(new THREE.Box3().setFromObject(mesh()).max.y).toBeGreaterThan(height + 1);
    expect(mesh().geometry.getAttribute('position').count).toBeGreaterThan(hall.geometry.getAttribute('position').count);
    expect(banners(layer)).toHaveLength(2);
    layer.dispose();
  });

  it('buildings carry a banner in a war match only', () => {
    const war = warWorld();
    war.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 34, fromTy: 34, toTx: 36, toTy: 34 });
    const layer = new BuildingLayer(war, new BuildingMeshFactory());
    expect(banners(layer)).toHaveLength(2); // Keep of each slot; no wall
    const raids = new BuildingLayer(playingWorld(), new BuildingMeshFactory());
    expect(banners(raids)).toHaveLength(0);
    layer.dispose();
    expect(banners(layer)).toHaveLength(0);
    raids.dispose();
  });

  it('sets each building on an earth bank of its own', () => {
    const world = flatWorld();
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 4, ty: 4 });
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    const [building] = layer.object.children;
    const bank = building.children.find((child) => child instanceof THREE.Mesh && child.geometry.getAttribute('color'));
    expect(bank).toBeDefined();
    layer.dispose();
  });

  it('follows buildings placed and demolished in the world', () => {
    const world = flatWorld();
    world.spawn(ObjectKind.Tree, 1, 1);
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    expect(layer.buildingCount).toBe(0);

    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 4, ty: 4 });
    expect(layer.buildingCount).toBe(0); // shown at the next update
    layer.update(world);
    expect(layer.buildingCount).toBe(1);
    expect(layer.object.children).toHaveLength(1);

    if (!placed.ok) throw new Error('placement failed');
    world.apply({ type: 'demolish', objectId: placed.object.id });
    layer.update(world);
    expect(layer.buildingCount).toBe(0);
    expect(layer.object.children).toHaveLength(0);

    layer.dispose();
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 8, ty: 8 });
    layer.update(world);
    expect(layer.buildingCount).toBe(0);
  });

  it('shows buildings that already exist and puts the floor at the highest footprint corner', () => {
    const world = flatWorld();
    world.map.heights[5 * (SIZE + 1) + 6] = 0.4; // corner (6, 5) of a Hovel at (4, 4)
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 4, ty: 4 });
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    expect(layer.buildingCount).toBe(1);
    const mesh = layer.object.children[0];
    expect(mesh.position.x).toBe(4);
    expect(mesh.position.z).toBe(4);
    expect(mesh.position.y).toBeCloseTo(0.4);
    layer.dispose();
  });

  it('turns a new Gate between two walls to the west and east of it north-south', () => {
    const world = flatWorld();
    world.apply({ type: 'placeBuilding', kind: ObjectKind.LowWall, tx: 4, ty: 5 });
    world.apply({ type: 'placeBuilding', kind: ObjectKind.LowWall, tx: 6, ty: 5 });
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Gate, tx: 5, ty: 5 });
    layer.update(world);
    const gate = layer.object.children[2] as THREE.Mesh;
    gate.updateMatrixWorld();
    const along = (origin: THREE.Vector3, direction: THREE.Vector3): number =>
      new THREE.Raycaster(origin, direction).intersectObject(gate).length;
    expect(along(new THREE.Vector3(5.5, 0.5, 4), new THREE.Vector3(0, 0, 1))).toBe(0);
    expect(along(new THREE.Vector3(5.5, 0.5, 5.5), new THREE.Vector3(1, 0, 0))).toBeGreaterThan(0);
    layer.dispose();
  });

  it('turns a lone Gate east-west', () => {
    const world = flatWorld();
    const layer = new BuildingLayer(world, new BuildingMeshFactory());
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Gate, tx: 5, ty: 5 });
    layer.update(world);
    const gate = layer.object.children[0] as THREE.Mesh;
    gate.updateMatrixWorld();
    const ray = new THREE.Raycaster(new THREE.Vector3(4, 0.5, 5.5), new THREE.Vector3(1, 0, 0));
    expect(ray.intersectObject(gate)).toHaveLength(0);
    layer.dispose();
  });
});
