import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { POPULATION_CONFIG } from '../src/sim/population-config';
import { SpawnFear } from '../src/sim/spawn-fear';
import { TileType } from '../src/sim/tiles';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import { World } from '../src/sim/world';

function flatMap(size: number): GameMap {
  const tiles = new Uint8Array(size * size).fill(TileType.Grass);
  return new GameMap(size, size, 1, new Float32Array((size + 1) * (size + 1)), tiles);
}

function ticks(target: { tick(): void }, n: number): void {
  for (let i = 0; i < n; i++) target.tick();
}

const SPAWN = { tx: 4, ty: 6 };
const NONE: UnitView[] = [];

/** A unit of `owner` at (tx, ty) with `hitPoints`; only the fields the fear reads. */
const unit = (owner: number, tx: number, ty: number, hitPoints = 10): UnitView => ({ owner, tx, ty, hitPoints }) as UnitView;

describe('POPULATION_CONFIG fear', () => {
  it('holds the fear values', () => {
    expect(POPULATION_CONFIG.fearTicksPerDeath).toBe(150);
    expect(POPULATION_CONFIG.maxFearTicks).toBe(1200);
    expect(POPULATION_CONFIG.fearRadius).toBe(8);
  });
});

describe('SpawnFear', () => {
  it('is calm at first', () => {
    expect(new SpawnFear(0).blocks(SPAWN, NONE)).toBe(false);
  });

  it('blocks fearTicksPerDeath for each killed peasant, added together', () => {
    const fear = new SpawnFear(0);
    fear.scare(2);
    fear.scare(1);
    ticks(fear, 3 * POPULATION_CONFIG.fearTicksPerDeath - 1);
    expect(fear.blocks(SPAWN, NONE)).toBe(true);
    fear.tick();
    expect(fear.blocks(SPAWN, NONE)).toBe(false);
  });

  it('never waits past maxFearTicks', () => {
    const fear = new SpawnFear(0);
    fear.scare(100);
    expect(fear.ticksLeft).toBe(POPULATION_CONFIG.maxFearTicks);
  });

  it('blocks while a living enemy stands within fearRadius of the spawn tile', () => {
    const fear = new SpawnFear(0);
    const r = POPULATION_CONFIG.fearRadius;
    expect(fear.blocks(SPAWN, [unit(1, SPAWN.tx + r, SPAWN.ty - r)])).toBe(true);
    expect(fear.blocks(SPAWN, [unit(255, SPAWN.tx, SPAWN.ty + 1)])).toBe(true);
    expect(fear.blocks(SPAWN, [unit(1, SPAWN.tx + r + 1, SPAWN.ty)])).toBe(false);
    expect(fear.blocks(SPAWN, [unit(0, SPAWN.tx, SPAWN.ty)])).toBe(false);
    expect(fear.blocks(SPAWN, [unit(1, SPAWN.tx, SPAWN.ty, 0)])).toBe(false);
  });
});

describe('World population: fear of the Keep', () => {
  it('sends no worker while an enemy soldier stands at the Keep', () => {
    const world = new World(flatMap(40));
    world.spawn(ObjectKind.Keep, 2, 2);
    world.spawnUnit(1, UnitKind.Spearman, 7, 7);
    world.spawn(ObjectKind.WoodcutterHut, 30, 30);
    ticks(world, 5);
    expect(world.populationOf(0)?.count ?? 0).toBe(0);
  });

  it('is not afraid of its own soldiers or of enemies far away', () => {
    const world = new World(flatMap(40));
    world.spawn(ObjectKind.Keep, 2, 2);
    world.spawnUnit(0, UnitKind.Spearman, 6, 6);
    world.spawnUnit(1, UnitKind.Spearman, 25, 3);
    world.spawn(ObjectKind.WoodcutterHut, 30, 30);
    ticks(world, 1);
    expect(world.populationOf(0)?.count).toBe(1);
  });

  it('waits after a worker is killed before sending the next', () => {
    const world = new World(flatMap(40));
    world.spawn(ObjectKind.Keep, 2, 2);
    world.spawn(ObjectKind.WoodcutterHut, 30, 30);
    ticks(world, 1);
    const worker = [...world.peasants()][0];
    // An enemy far from the Keep, beside the hut the worker walks to.
    world.spawnUnit(1, UnitKind.Knight, 29, 29);
    let killedAt = -1;
    for (let i = 0; i < 2000 && killedAt < 0; i++) {
      world.tick();
      if (!world.peasantById(worker.id)) killedAt = world.tickCount;
    }
    expect(killedAt).toBeGreaterThan(0);
    ticks(world, POPULATION_CONFIG.fearTicksPerDeath - 2);
    expect(world.populationOf(0)?.count).toBe(0);
    ticks(world, 3);
    expect(world.populationOf(0)?.count).toBe(1);
  });
});
