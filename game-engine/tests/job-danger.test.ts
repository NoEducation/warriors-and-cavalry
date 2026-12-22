import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/sim/game-map';
import { JobDanger } from '../src/sim/job-danger';
import { ObjectKind } from '../src/sim/object-kind';
import { POPULATION_CONFIG as config } from '../src/sim/population-config';
import { TileType } from '../src/sim/tiles';
import { UnitKind } from '../src/sim/unit-kind';
import { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';

const HUT = 7;

function ticks(target: { tick(): void }, n: number): void {
  for (let i = 0; i < n; i++) target.tick();
}

/** Ticks until `HUT` stops waiting. */
function waited(danger: JobDanger): number {
  let n = 0;
  for (; danger.waits(HUT); n++) danger.tick();
  return n;
}

describe('JobDanger', () => {
  it('waits longer each time a worker dies at the same building, up to the last step', () => {
    const danger = new JobDanger();
    expect(danger.waits(HUT)).toBe(false);
    expect(danger.killed(HUT)).toBe(false);
    expect(waited(danger)).toBe(300);
    expect(danger.killed(HUT)).toBe(true);
    expect(waited(danger)).toBe(600);
    expect(danger.killed(HUT)).toBe(true);
    expect(waited(danger)).toBe(1200);
    expect(danger.killed(HUT)).toBe(true);
    expect(waited(danger)).toBe(1200);
  });

  it('remembers a building for a while after its wait, then forgets it', () => {
    const danger = new JobDanger();
    danger.killed(HUT);
    ticks(danger, 300 + config.dangerMemoryTicks - 1);
    expect(danger.view(HUT)).toEqual({ deaths: 1, wait: 0, memory: 1 });
    danger.tick();
    expect(danger.view(HUT)).toBeNull();
    expect(danger.killed(HUT)).toBe(false);
  });

  it('leaves waiting buildings out and puts remembered ones last', () => {
    const danger = new JobDanger();
    danger.killed(1);
    expect(danger.order([1, 2, 3])).toEqual([2, 3]);
    ticks(danger, 300);
    expect(danger.order([1, 2, 3])).toEqual([2, 3, 1]);
  });

  it('forgets a removed building', () => {
    const danger = new JobDanger();
    danger.killed(HUT);
    danger.forget(HUT);
    expect(danger.view(HUT)).toBeNull();
  });
});

/** A Keep with a far hut (the oldest building) beside an enemy Knight, and five huts near the Keep. */
function besieged(): { world: World; far: number } {
  const size = 48;
  const tiles = new Uint8Array(size * size).fill(TileType.Grass);
  const world = new World(new GameMap(size, size, 1, new Float32Array((size + 1) * (size + 1)), tiles));
  world.spawn(ObjectKind.Keep, 2, 2);
  world.spawn(ObjectKind.Hovel, 10, 2);
  const far = world.spawn(ObjectKind.WoodcutterHut, 17, 17).id;
  for (let i = 0; i < 5; i++) world.spawn(ObjectKind.WoodcutterHut, 2 + 3 * i, 10);
  world.spawnUnit(1, UnitKind.Knight, 16, 16);
  return { world, far };
}

describe('World population: a dangerous building', () => {
  it('shows that it waits, and staffs every other building meanwhile', () => {
    const { world, far } = besieged();
    for (let i = 0; i < 600 && world.happiness.deaths === 0; i++) world.tick();
    expect(world.happiness.deaths).toBe(1);
    expect(world.productionState(far)?.status).toBe('workplaceDangerous');
    ticks(world, 290);
    expect(world.population.count).toBe(5);
    expect([...world.peasants()].some((p) => p.workplaceId === far)).toBe(false);
  });

  it('keeps a realm happy and working through five minutes of deaths at one hut', () => {
    const { world } = besieged();
    ticks(world, 3000);
    expect(world.happiness.deaths).toBeLessThanOrEqual(5);
    expect(world.happiness.value).toBeGreaterThanOrEqual(90);
    expect(world.population.count).toBeGreaterThanOrEqual(5);
  });

  it('counts in the checksum', () => {
    const { world } = besieged();
    for (let i = 0; i < 600 && world.happiness.deaths === 0; i++) world.tick();
    const before = worldChecksum(world);
    Object.defineProperty(world, 'jobDanger', { value: () => null });
    expect(worldChecksum(world)).not.toBe(before);
  });
});
