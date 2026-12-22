import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { POPULATION_CONFIG } from '../src/sim/population-config';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import type { WorldChange } from '../src/sim/world-command';
import { combatWorld, place, run, runUntil } from './combat-world';

const hp = (world: World, id: number): number | undefined => world.buildingHitPoints(id)?.current;

describe('raiders', () => {
  it('march on the Keep and strike it', () => {
    const world = combatWorld();
    const keep = place(world, ObjectKind.Keep, 10, 10);
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, 24, 11).id;
    runUntil(world, () => hp(world, keep.id)! < 600, 400);
    expect(hp(world, keep.id)).toBe(590);
    const r = world.unitById(raider)!;
    expect(r.target).toEqual({ type: 'building', id: keep.id });
    expect(Math.max(Math.abs(r.tx - 13), 0)).toBeLessThanOrEqual(1);
  });

  it('march on the nearest building when no Keep stands', () => {
    const world = combatWorld();
    const hovel = place(world, ObjectKind.Hovel, 4, 4);
    const barracks = place(world, ObjectKind.Barracks, 20, 20);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 28, 28);
    runUntil(world, () => hp(world, barracks.id)! < 200, 400);
    expect(hp(world, hovel.id)).toBe(80);
  });

  it('kill a worker in 2 strikes; no new worker comes while the fear lasts', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 2, 2);
    const farm = place(world, ObjectKind.WheatFarm, 12, 2);
    runUntil(world, () => [...world.peasants()].some((p) => p.state === 'working'), 400);
    const worker = [...world.peasants()][0];
    world.spawnUnit(RAIDERS, UnitKind.Spearman, worker.tx + 3, worker.ty + 3);
    runUntil(world, () => world.population.count === 0, 200);
    expect(worker.hitPoints).toBeLessThanOrEqual(0);
    for (let i = 0; i < POPULATION_CONFIG.fearTicksPerDeath - 1; i++) world.tick();
    expect(world.population.count).toBe(0);
    expect(world.productionState(farm.id)?.status).toBe('noWorker');
  });

  it('kill a player Spearman, who fights back while it stands', () => {
    const world = combatWorld();
    const soldier = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    const raiders = [world.spawnUnit(RAIDERS, UnitKind.Spearman, 9, 5).id, world.spawnUnit(RAIDERS, UnitKind.Spearman, 9, 6).id];
    runUntil(world, () => world.unitById(soldier) === undefined, 400);
    const left = raiders.map((id) => world.unitById(id)?.hitPoints ?? 0);
    expect(left.some((h) => h < 60)).toBe(true);
  });

  it('wreck a Keep at 0 hit points: it is removed and the listeners hear of it', () => {
    const world = combatWorld();
    const keep = place(world, ObjectKind.Keep, 10, 10);
    const removed: WorldChange[] = [];
    world.onChange((c) => c.type === 'removed' && removed.push(c));
    for (let i = 0; i < 6; i++) world.spawnUnit(RAIDERS, UnitKind.Spearman, 20, 8 + i);
    runUntil(world, () => world.objectById(keep.id) === undefined, 2000);
    expect(removed.map((c) => c.object.id)).toEqual([keep.id]);
    expect(world.buildingHitPoints(keep.id)).toBeNull();
  });

  it('pick a new target when the worker they chase dies with its demolished building', () => {
    const world = combatWorld();
    const keep = place(world, ObjectKind.Keep, 2, 2);
    const farm = place(world, ObjectKind.WheatFarm, 16, 2);
    runUntil(world, () => [...world.peasants()].some((p) => p.state === 'working'), 400);
    const worker = [...world.peasants()][0];
    const raider = world.spawnUnit(RAIDERS, UnitKind.Spearman, worker.tx + 5, worker.ty + 5).id;
    runUntil(world, () => world.unitById(raider)?.target?.type === 'peasant', 20);
    world.apply({ type: 'demolish', objectId: farm.id });
    run(world, 5);
    expect(world.unitById(raider)?.target).toEqual({ type: 'building', id: keep.id });
  });
});
