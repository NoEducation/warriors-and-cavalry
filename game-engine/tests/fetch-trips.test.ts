import { describe, expect, it } from 'vitest';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import type { PeasantView } from '../src/sim/peasant-view';
import { ResourceKind, resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

const SIZE = 32;
const IRON = ResourceKind.Iron;

function flatMap(): GameMap {
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  return new GameMap(SIZE, SIZE, 1, new Float32Array((SIZE + 1) * (SIZE + 1)), tiles);
}

interface Camp {
  readonly world: World;
  readonly economy: Economy;
  readonly keep: MapObject;
  readonly smith: MapObject;
}

/** A Keep at (2, 2) and a building of `kind` at (14, 14) on a flat map, the store holding `iron` iron. */
function camp(iron: number, kind: ObjectKind = ObjectKind.Blacksmith): Camp {
  const economy = new Economy(resources(50, 40, 50, iron));
  const world = new World(flatMap(), economy);
  const keep = world.spawn(ObjectKind.Keep, 2, 2);
  const smith = world.spawn(kind, 14, 14);
  return { world, economy, keep, smith };
}

const worker = (world: World, workplace: MapObject): PeasantView | undefined =>
  [...world.peasants()].find((p) => p.workplaceId === workplace.id);

/** Ticks until `done` holds, at most `limit` ticks; returns the ticks taken. Throws when it never holds. */
function tickUntil(world: World, done: () => boolean, limit = 3000): number {
  for (let i = 0; i < limit; i++) {
    if (done()) return i;
    world.tick();
  }
  throw new Error('condition never held');
}

describe('the fetch walk', () => {
  it('walks to storage, takes the iron there, and brings it back', () => {
    const { world, economy, smith } = camp(10);
    tickUntil(world, () => worker(world, smith)?.state === 'toFetch');
    expect(world.productionState(smith.id)?.status).toBe('workerFetching');
    while (!worker(world, smith)?.load) {
      expect(economy.amount(IRON)).toBe(10);
      world.tick();
    }
    expect(economy.amount(IRON)).toBe(8);
    expect(worker(world, smith)?.state).toBe('toWorkBack');
    expect(worker(world, smith)?.load).toEqual({ resource: IRON, amount: 2 });
    tickUntil(world, () => world.productionState(smith.id)?.holdsInput === true);
    expect(worker(world, smith)?.load).toBeNull();
    expect(economy.amount(IRON)).toBe(8);
  });

  it('forges a sword from the iron it fetched and credits it at the smithy', () => {
    const { world, economy, smith } = camp(10);
    tickUntil(world, () => world.productionState(smith.id)?.progress === 299);
    expect(economy.amount(ResourceKind.Swords)).toBe(0);
    tickUntil(world, () => economy.amount(ResourceKind.Swords) === 1);
    expect(economy.amount(IRON)).toBeLessThanOrEqual(8);
  });

  it('turns 3 iron into 1 armour at the Armourer', () => {
    const { world, economy } = camp(3, ObjectKind.Armourer);
    tickUntil(world, () => economy.amount(ResourceKind.Armour) === 1);
    expect(economy.amount(IRON)).toBe(0);
  });

  it('keeps the iron a worker carries back when swords fill up on the way, and forges it once there is room', () => {
    const { world, economy, smith } = camp(10);
    tickUntil(world, () => worker(world, smith)?.load?.resource === IRON);
    economy.add(ResourceKind.Swords, economy.capacity(ResourceKind.Swords));
    tickUntil(world, () => worker(world, smith)?.state === 'working');
    expect(world.productionState(smith.id)).toMatchObject({ status: 'storageFull', holdsInput: true });
    expect(economy.amount(IRON)).toBe(8);
    economy.spend(resources(0, 0, 0, 0, economy.capacity(ResourceKind.Swords)));
    tickUntil(world, () => economy.amount(ResourceKind.Swords) === 1);
    expect(economy.amount(IRON)).toBeLessThanOrEqual(8);
  });

  it('stays at work while the realm has too little iron', () => {
    const { world, economy, smith } = camp(1);
    tickUntil(world, () => worker(world, smith)?.state === 'working');
    for (let i = 0; i < 300; i++) {
      world.tick();
      expect(worker(world, smith)?.state).toBe('working');
    }
    expect(world.productionState(smith.id)?.status).toBe('noInput');
    expect(economy.amount(IRON)).toBe(1);
    economy.add(IRON, 1);
    tickUntil(world, () => worker(world, smith)?.state === 'toFetch', 10);
  });

  it('lets only one of two smiths take the last iron', () => {
    const economy = new Economy(resources(100, 40, 50, 2));
    const world = new World(flatMap(), economy);
    world.spawn(ObjectKind.Keep, 2, 2);
    const a = world.spawn(ObjectKind.Blacksmith, 14, 14);
    const b = world.spawn(ObjectKind.Blacksmith, 18, 14);
    tickUntil(world, () => world.productionState(a.id)?.holdsInput === true || world.productionState(b.id)?.holdsInput === true);
    tickUntil(world, () => worker(world, a)?.state === 'working' && worker(world, b)?.state === 'working', 2000);
    expect(economy.amount(IRON)).toBe(0);
    const holders = [a, b].filter((s) => world.productionState(s.id)?.holdsInput);
    expect(holders).toHaveLength(1);
    for (let i = 0; i < 500; i++) {
      world.tick();
      expect(economy.amount(IRON)).toBeGreaterThanOrEqual(0);
    }
  });

  it('loses the iron its carrier holds when the carrier dies with its workplace', () => {
    const { world, economy, smith } = camp(10);
    tickUntil(world, () => worker(world, smith)?.load?.resource === IRON);
    const wood = economy.amount(ResourceKind.Wood);
    world.apply({ type: 'demolish', objectId: smith.id });
    world.tick();
    expect(worker(world, smith)).toBeUndefined();
    expect(economy.amount(IRON)).toBe(8);
    expect(economy.amount(ResourceKind.Wood)).toBe(wood + 20);
  });

  it('loses held iron when the building is demolished: only half its cost comes back', () => {
    const { world, economy, smith } = camp(10);
    tickUntil(world, () => world.productionState(smith.id)?.holdsInput === true);
    const [wood, stone] = [economy.amount(ResourceKind.Wood), economy.amount(ResourceKind.Stone)];
    world.apply({ type: 'demolish', objectId: smith.id });
    expect(economy.amount(IRON)).toBe(8);
    expect(economy.amount(ResourceKind.Wood)).toBe(wood + 20);
    expect(economy.amount(ResourceKind.Stone)).toBe(stone + 5);
  });

  it('re-plans when its store falls mid-walk and takes the iron at another', () => {
    const { world, economy, smith } = camp(10);
    const secondKeep = world.spawn(ObjectKind.Keep, 20, 13);
    tickUntil(world, () => worker(world, smith)?.state === 'toFetch');
    expect(worker(world, smith)?.targetId).toBe(secondKeep.id);
    world.apply({ type: 'demolish', objectId: secondKeep.id });
    tickUntil(world, () => worker(world, smith)?.load?.resource === IRON);
    expect(economy.amount(IRON)).toBe(8);
  });

  it('waits at work when no store is reachable, and never takes iron', () => {
    const { world, economy, keep, smith } = camp(0);
    tickUntil(world, () => worker(world, smith)?.state === 'working');
    for (let t = keep.ty - 1; t <= keep.ty + 4; t++) {
      for (let s = keep.tx - 1; s <= keep.tx + 4; s++) {
        const ring = t === keep.ty - 1 || t === keep.ty + 4 || s === keep.tx - 1 || s === keep.tx + 4;
        if (ring) world.spawn(ObjectKind.Wall, s, t);
      }
    }
    economy.add(IRON, 10);
    for (let i = 0; i < 500; i++) {
      world.tick();
      expect(worker(world, smith)?.load ?? null).toBeNull();
    }
    expect(economy.amount(IRON)).toBe(10);
  });
});
