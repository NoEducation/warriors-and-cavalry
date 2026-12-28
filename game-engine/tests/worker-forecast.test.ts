import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/sim/game-map';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { UnitKind } from '../src/sim/unit-kind';
import { World } from '../src/sim/world';

const SIZE = 48;

function flatWorld(water: (tx: number, ty: number) => boolean = () => false): World {
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  for (let i = 0; i < tiles.length; i++) if (water(i % SIZE, Math.floor(i / SIZE))) tiles[i] = TileType.Water;
  return new World(new GameMap(SIZE, SIZE, 1, new Float32Array((SIZE + 1) * (SIZE + 1)), tiles));
}

/** A Keep and `n` woodcutter's huts in a row. */
function hutCamp(n: number): { world: World; huts: MapObject[] } {
  const world = flatWorld();
  world.spawn(ObjectKind.Keep, 2, 2);
  return { world, huts: Array.from({ length: n }, (_, i) => world.spawn(ObjectKind.WoodcutterHut, 2 + 3 * i, 14)) };
}

/** Ticks until `done`; fails after 3000. */
function ticksUntil(world: World, done: () => boolean): number {
  for (let n = 1; n <= 3000; n++) {
    world.tick();
    if (done()) return n;
  }
  throw new Error('never happened');
}

const hasWorker = (world: World, id: number): boolean => [...world.peasants()].some((p) => p.workplaceId === id);

describe('World.workerWaits', () => {
  it('tells every building in the queue when its worker sets out', () => {
    for (let i = 0; i < 4; i++) {
      const { world, huts } = hutCamp(4);
      world.tick();
      world.tick();
      if (i === 0) continue; // the first came at once
      const wait = world.workerWaits.get(huts[i].id)!;
      expect(wait.reason).toBe('coming');
      expect(ticksUntil(world, () => hasWorker(world, huts[i].id))).toBe(wait.ticks);
    }
  });

  it('says one tick when a worker is ready to come at once', () => {
    const { world, huts } = hutCamp(1);
    expect(world.workerWaits.get(huts[0].id)).toEqual({ reason: 'coming', ticks: 1 });
  });

  it('counts the walk down to the arrival, then says nothing', () => {
    const { world, huts } = hutCamp(1);
    world.tick();
    const wait = world.workerWaits.get(huts[0].id)!;
    expect(wait.reason).toBe('onTheWay');
    const arrived = (): boolean => world.productionState(huts[0].id)?.status !== 'workerOnTheWay';
    expect(ticksUntil(world, arrived)).toBe(wait.ticks);
    expect(world.workerWaits.has(huts[0].id)).toBe(false);
  });

  it('names missing housing for the buildings beyond the room', () => {
    const { world, huts } = hutCamp(6);
    world.tick();
    const reasons = huts.map((hut) => world.workerWaits.get(hut.id)?.reason);
    expect(reasons).toEqual(['onTheWay', 'coming', 'coming', 'coming', 'noHousing', 'noHousing']);
    expect(world.workerWaits.get(huts[5].id)?.ticks).toBeNull();
  });

  it('names a missing Keep', () => {
    const world = flatWorld();
    const hut = world.spawn(ObjectKind.WoodcutterHut, 14, 14);
    world.tick();
    expect(world.workerWaits.get(hut.id)).toEqual({ reason: 'noKeep', ticks: null });
  });

  it('names an enemy at the Keep', () => {
    const { world, huts } = hutCamp(2);
    world.spawnUnit(1, UnitKind.Knight, 10, 7);
    world.tick();
    expect(world.workerWaits.get(huts[0].id)).toEqual({ reason: 'unsafe', ticks: null });
  });

  it('names a blocked way and counts to the next try', () => {
    const moat = (tx: number, ty: number): boolean =>
      tx >= 20 && tx <= 28 && ty >= 20 && ty <= 28 && (tx === 20 || tx === 28 || ty === 20 || ty === 28);
    const world = flatWorld(moat);
    world.spawn(ObjectKind.Keep, 2, 2);
    const hut = world.spawn(ObjectKind.WoodcutterHut, 23, 23);
    world.tick();
    expect(world.workerWaits.get(hut.id)).toEqual({ reason: 'cutOff', ticks: 200 });
  });

  it('counts to the next worker of a building whose worker was killed', () => {
    const world = flatWorld();
    world.spawn(ObjectKind.Keep, 2, 2);
    const hut = world.spawn(ObjectKind.WoodcutterHut, 20, 20);
    world.spawnUnit(1, UnitKind.Knight, 19, 19);
    ticksUntil(world, () => world.happiness.deaths > 0);
    const wait = world.workerWaits.get(hut.id)!;
    expect(wait.reason).toBe('dangerous');
    expect(ticksUntil(world, () => hasWorker(world, hut.id))).toBe(wait.ticks);
  });
});
