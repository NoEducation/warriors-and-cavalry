import { describe, expect, it, vi } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { RaidSchedule, waveArchers, waveSize } from '../src/sim/raid-schedule';
import { RAID_STRENGTHS } from '../src/sim/raid-strength';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld, place, run, runUntil } from './combat-world';

const raiders = (world: World) => [...world.units()].filter((u) => u.owner === RAIDERS);

describe('raid schedule', () => {
  it('forms two separate forces on wave ten and releases both after assembly', () => {
    const world = combatWorld(192);
    place(world, ObjectKind.Keep, 96, 96);
    const tick = vi.spyOn(RaidSchedule.prototype, 'tick').mockReturnValueOnce(10);
    try {
      world.tick();
    } finally {
      tick.mockRestore();
    }
    const units = raiders(world);
    expect(units).toHaveLength(33);
    expect(new Set(units.map((u) => u.ty * 192 + u.tx)).size).toBe(33);
    const distance = () => [units[0], units[16]].map((u) => Math.abs(u.tx - 98) + Math.abs(u.ty - 98));
    const start = distance();
    expect(Math.abs(units[0].tx - units[16].tx) + Math.abs(units[0].ty - units[16].ty)).toBeGreaterThan(100);
    run(world, 70);
    expect(distance()).toEqual(start);
    run(world, 90);
    distance().forEach((d, i) => expect(d).toBeLessThan(start[i]));
  });

  it('sizes wave n at 3n + 3 raiders, floor(n / 2) of them Archers', () => {
    expect([1, 2, 3, 4, 5].map((n) => waveSize(n))).toEqual([6, 9, 12, 15, 18]);
    expect([1, 2, 3, 4, 5].map((n) => waveArchers(n))).toEqual([0, 1, 1, 2, 2]);
  });

  it('times a hard schedule from its strength: wave 1 on tick 2400, wave 2 1500 ticks later', () => {
    const schedule = new RaidSchedule(RAID_STRENGTHS.hard);
    schedule.keepBuilt();
    for (let t = 1; t < 2400; t++) expect(schedule.tick()).toBe(0);
    expect(schedule.tick()).toBe(1);
    for (let t = 1; t < 1500; t++) expect(schedule.tick()).toBe(0);
    expect(schedule.tick()).toBe(2);
  });

  it('sends no raiders while no Keep stands', () => {
    const world = combatWorld(128);
    expect(world.raids).toEqual({ wave: 0, ticksToNextWave: null, keepFallen: false, raidersAlive: 0 });
    run(world, 4000);
    expect(raiders(world)).toHaveLength(0);
  });

  it('sends wave 1 about 72 tiles from the Keep (outside its home area) 3000 ticks after it is placed, then a bigger one every 1800', () => {
    const world = combatWorld(200);
    place(world, ObjectKind.Keep, 96, 96);
    expect(world.raids.ticksToNextWave).toBe(3000);
    run(world, 2999);
    expect(raiders(world)).toHaveLength(0);
    run(world, 1);
    const first = raiders(world);
    expect(first.map((u) => u.kind)).toEqual([UnitKind.Berserker, UnitKind.Spearman, UnitKind.Spearman, UnitKind.Berserker, UnitKind.Spearman, UnitKind.Spearman]);
    expect(world.raids).toMatchObject({ wave: 1, ticksToNextWave: 1800, raidersAlive: 6 });
    const d = Math.max(Math.abs(first[0].tx - 98), Math.abs(first[0].ty - 98));
    expect(d).toBeGreaterThanOrEqual(64);
    expect(d).toBeLessThanOrEqual(80);
    for (let i = 0; i < 12; i++) world.spawnUnit(0, UnitKind.Knight, 95 + i % 4, 101); // defenders, so the Keep stands
    run(world, 1800);
    expect(raiders(world).filter((u) => u.id > first[5].id + 12).map((u) => u.kind)).toEqual([
      UnitKind.Berserker, UnitKind.Spearman, UnitKind.Spearman,
      UnitKind.Berserker, UnitKind.Spearman, UnitKind.Spearman,
      UnitKind.Berserker, UnitKind.Spearman,
      UnitKind.Archer,
    ]);
  });

  it('marks the Keep fallen when raiders wreck it, stops the timer, and refuses every subsequent order', () => {
    const world = combatWorld(64);
    const keep = place(world, ObjectKind.Keep, 20, 20);
    for (let i = 0; i < 8; i++) world.spawnUnit(RAIDERS, UnitKind.Spearman, 30, 18 + i);
    runUntil(world, () => world.objectById(keep.id) === undefined, 2000);
    expect(world.raids).toMatchObject({ ticksToNextWave: null, keepFallen: true });
    expect(world.finished).toBe(true);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 4, ty: 40 })).toEqual({ ok: false, reason: 'GameOver' });
    expect(world.apply({ type: 'orderMove', unitIds: [1], tx: 4, ty: 40 })).toEqual({ ok: false, reason: 'GameOver' });
  });

  it('does not count a demolished Keep as fallen', () => {
    const world = combatWorld(64);
    const keep = place(world, ObjectKind.Keep, 20, 20);
    world.apply({ type: 'demolish', objectId: keep.id });
    expect(world.raids).toMatchObject({ ticksToNextWave: null, keepFallen: false });
  });

  it('sends a wave to the same tile in two worlds of the same seed', () => {
    const tileOf = (seed: number): [number, number] => {
      const world = combatWorld(128, () => false, seed);
      place(world, ObjectKind.Keep, 60, 60);
      run(world, 3000);
      const [r] = raiders(world);
      return [r.tx, r.ty];
    };
    expect(tileOf(7)).toEqual(tileOf(7));
  });
});
