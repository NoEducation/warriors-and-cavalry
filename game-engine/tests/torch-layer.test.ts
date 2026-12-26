import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { TorchLayer } from '../src/render/night/torch-layer';
import { TorchLights } from '../src/render/night/torch-lights';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { PlayerSight } from '../src/sim/player-sight';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { playingWorld, warWorld } from './match-world';

const NIGHT = 1600; // 22:00

function place(world: World, kind: ObjectKind, tx: number, ty: number): void {
  const result = world.apply({ type: 'placeBuilding', kind, tx, ty });
  if (!result.ok) throw new Error(result.reason);
}

function playTo(world: World, tick: number): void {
  while (world.tickCount < tick) world.tick();
}

const flames = (layer: TorchLayer): number => (layer.object.getObjectByName('torch-flames') as THREE.InstancedMesh | undefined)?.count ?? 0;

describe('TorchLayer', () => {
  it('hangs torches at the edge of each building, burning at night only', () => {
    const world = playingWorld();
    place(world, ObjectKind.Hovel, 30, 30);
    const lights = new TorchLights();
    const layer = new TorchLayer(world, new BuildingMeshFactory(), lights);
    const torches = layer.torches();
    for (const [kind, x, y] of [[ObjectKind.Keep, 22, 22], [ObjectKind.Hovel, 30, 30]] as const) {
      const { width, height } = OBJECT_KINDS[kind];
      const own = torches.filter((t) => t.x > x - 0.5 && t.x < x + width + 0.5 && t.z > y - 0.5 && t.z < y + height + 0.5);
      expect(own.length).toBeGreaterThan(0);
      for (const t of own) {
        const edge = Math.min(t.x - x, x + width - t.x, t.z - y, y + height - t.z);
        expect(edge).toBeLessThan(0.8);
      }
    }
    layer.update(world, 0);
    expect([lights.burning, flames(layer)]).toEqual([0, 0]);
    playTo(world, NIGHT);
    layer.update(world, 0);
    expect([lights.burning, flames(layer)]).toEqual([torches.length, torches.length]);
    playTo(world, 2400);
    layer.update(world, 0);
    expect([lights.burning, flames(layer)]).toEqual([0, 0]);
    layer.dispose();
  });

  it('follows what is built and torn down', () => {
    const world = playingWorld();
    const layer = new TorchLayer(world, new BuildingMeshFactory(), new TorchLights());
    const before = layer.torches().length;
    place(world, ObjectKind.Hovel, 30, 30);
    layer.update(world, 0);
    expect(layer.torches().length).toBeGreaterThan(before);
    world.apply({ type: 'demolish', objectId: world.objectAt(30, 30)!.id });
    layer.update(world, 0);
    expect(layer.torches()).toHaveLength(before);
    layer.dispose();
  });

  it('moves a wall torch off the side a new neighbour closes', () => {
    const world = playingWorld();
    place(world, ObjectKind.LowWall, 32, 32);
    const layer = new TorchLayer(world, new BuildingMeshFactory(), new TorchLights());
    const sides = (): string[] => layer.torches().filter((t) => t.wallId === world.objectAt(32, 32)!.id).map((t) => t.side);
    const [first] = sides();
    const [dx, dy] = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] }[first as 'north']!;
    place(world, ObjectKind.LowWall, 32 + dx, 32 + dy);
    layer.update(world, 0);
    expect(sides()).toHaveLength(1);
    expect(sides()[0]).not.toBe(first);
    layer.dispose();
  });

  it("does not give away an enemy's castle nobody has scouted", () => {
    const world = warWorld();
    const sight = new PlayerSight(world);
    const layer = new TorchLayer(world, new BuildingMeshFactory(), new TorchLights(), sight);
    const enemy = (): number => layer.torches().filter((t) => t.x > 80).length;
    expect(enemy()).toBe(0);
    world.spawnUnit(0, UnitKind.Spearman, 90, 90);
    for (let i = 0; i < 4; i++) world.tick();
    sight.refresh(world);
    layer.update(world, 0);
    expect(enemy()).toBeGreaterThan(0);
    layer.dispose();
  });
});

describe('TorchLights', () => {
  it('has room for any number of torches', () => {
    const lights = new TorchLights();
    for (let i = 0; i < 1000; i++) lights.add(i, 0, 0, 5, 1);
    expect(lights.burning).toBe(1000);
    lights.clear();
    expect(lights.burning).toBe(0);
    lights.dispose();
  });
});
