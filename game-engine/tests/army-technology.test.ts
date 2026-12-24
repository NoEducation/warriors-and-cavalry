// Technologies for the whole army, the light cavalry, the drill yard and the keep.
import { describe, expect, it } from 'vitest';
import { unitStrength } from '../src/ai/strength';
import { skilled } from '../src/sim/army-skills';
import { Economy } from '../src/sim/economy';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { blowTaken } from '../src/sim/structure-levels';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import { trainTicksAt } from '../src/sim/training';
import { UNIT_KINDS, UnitKind } from '../src/sim/unit-kind';
import { unitStats } from '../src/sim/unit-levels';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { combatWorld, run, runUntil } from './combat-world';

function fill(world: World): void {
  const economy = world.economy as Economy;
  for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
}

/** A world with an upgraded keep at (4, 4), that keep, and full stores. */
function realm(): { world: World; keep: MapObject } {
  const world = combatWorld(48);
  const keep = world.spawn(ObjectKind.Keep, 4, 4);
  fill(world);
  world.apply({ type: 'upgradeKeep', objectId: keep.id });
  return { world, keep };
}

function research(world: World, ...list: Technology[]): void {
  for (const technology of list) {
    fill(world);
    expect(world.apply({ type: 'research', technology })).toEqual({ ok: true, technology });
    run(world, TECHNOLOGIES[technology].ticks);
  }
  fill(world);
}

describe('improvements for the whole army', () => {
  it('raise every soldier, living and future, on top of its own level, but no raider or siege engine', () => {
    const { world } = realm();
    const hurt = world.spawnUnit(0, UnitKind.Archer, 30, 30) as { hitPoints: number };
    hurt.hitPoints = 10;
    const ram = world.spawnUnit(0, UnitKind.BatteringRam, 32, 30);
    research(world, Technology.PaddedCollars);
    expect(hurt.hitPoints).toBe(10 + skilled(35, 1) - 35);
    expect(ram.hitPoints).toBe(UNIT_KINDS[UnitKind.BatteringRam].hitPoints);
    research(world, Technology.SteelShoulders, Technology.TemperedSpears);
    for (const [kind, hitPoints] of [[UnitKind.Spearman, 78], [UnitKind.Knight, 234], [UnitKind.LightCavalry, 124]] as const) {
      expect(world.spawnUnit(0, kind, 34, 30).hitPoints).toBe(hitPoints);
    }
    expect(world.spawnUnit(RAIDERS, UnitKind.Spearman, 46, 46).hitPoints).toBe(60);
  });

  it('makes even the smallest damage grow at each step', () => {
    const damage = [0, 1, 2].map((arms) => unitStats(UnitKind.Archer, 0, { toughness: 0, arms }).damage);
    expect(damage).toEqual([6, 7, 8]);
    expect(unitStats(UnitKind.Catapult, 0, { toughness: 2, arms: 2 })).toEqual(unitStats(UnitKind.Catapult, 0));
  });

  it('lands in the fight, in the computer\'s judgement and in the checksum', () => {
    const { world } = realm();
    const spearman = world.spawnUnit(0, UnitKind.Spearman, 30, 30);
    const [strength, checksum] = [unitStrength(spearman), worldChecksum(world)];
    (spearman as { skills: unknown }).skills = { toughness: 0, arms: 2 };
    expect(unitStrength(spearman)).toBeGreaterThan(strength);
    expect(worldChecksum(world)).not.toBe(checksum);
    const enemy = world.spawnUnit(RAIDERS, UnitKind.Berserker, 31, 30);
    run(world, 1);
    expect(enemy.hitPoints).toBe(115 - 13);
  });
});

describe('the drill yard', () => {
  it('trains a quarter faster, at once in a standing Barracks', () => {
    const { world } = realm();
    const barracks = world.spawn(ObjectKind.Barracks, 20, 20);
    research(world, Technology.DrillYard);
    expect(trainTicksAt(UnitKind.Spearman, 1)).toBe(75);
    world.apply({ type: 'trainUnit', barracksId: barracks.id, unitKind: UnitKind.Spearman });
    expect(world.trainingQueue(barracks.id)?.needed).toBe(75);
    run(world, 74);
    expect(world.soldiers.count).toBe(0);
    run(world, 1);
    expect(world.soldiers.count).toBe(1);
  });
});

describe('light cavalry', () => {
  it('branches off the spearmen and is trained at the Barracks', () => {
    const { world } = realm();
    const barracks = world.spawn(ObjectKind.Barracks, 20, 20);
    const train = { type: 'trainUnit', barracksId: barracks.id, unitKind: UnitKind.LightCavalry } as const;
    expect(world.apply(train)).toEqual({ ok: false, reason: 'NotResearched' });
    research(world, Technology.TemperedSpears, Technology.LightHorse);
    expect(world.apply(train).ok).toBe(true);
    const rider = world.spawnUnit(0, UnitKind.LightCavalry, 30, 30);
    research(world, Technology.VeteranRiders);
    expect(rider).toMatchObject({ level: 1, hitPoints: 125 });
  });

  it('outruns a spearman and stays off the walls', () => {
    const ticks = (kind: UnitKind): number => {
      const world = combatWorld();
      const unit = world.spawnUnit(0, kind, 2, 5);
      world.apply({ type: 'orderMove', unitIds: [unit.id], tx: 22, ty: 5 });
      return runUntil(world, () => unit.tx === 22);
    };
    expect(ticks(UnitKind.LightCavalry)).toBeLessThanOrEqual(ticks(UnitKind.Spearman) / 2 + 1);
    const world = combatWorld();
    world.spawn(ObjectKind.Wall, 10, 10);
    world.spawn(ObjectKind.Stairs, 10, 11);
    const rider = world.spawnUnit(0, UnitKind.LightCavalry, 10, 14);
    world.apply({ type: 'orderMove', unitIds: [rider.id], tx: 10, ty: 10 });
    run(world, 100);
    expect([rider.tx, rider.ty]).not.toEqual([10, 10]);
  });
});

describe('a stronger keep', () => {
  it('gains health twice, then takes a quarter less from every blow', () => {
    const { world, keep } = realm();
    research(world, Technology.KeepWalls);
    expect(world.buildingHitPoints(keep.id)).toEqual({ current: 900, max: 900 });
    research(world, Technology.KeepCladding);
    expect(world.buildingHitPoints(keep.id)).toEqual({ current: 1200, max: 1200 });
    expect(world.objectById(keep.id)).toMatchObject({ upgraded: true, level: 2 });
    expect(blowTaken(ObjectKind.Keep, 2, 90)).toBe(90);
    research(world, Technology.IronboundKeep);
    const raider = world.spawnUnit(RAIDERS, UnitKind.Berserker, 8, 5);
    runUntil(world, () => raider.lastStrikeTick >= 0);
    expect(world.buildingHitPoints(keep.id)?.current).toBe(1200 - 14);
    expect(blowTaken(ObjectKind.Keep, 3, 1)).toBe(1);
  });
});
