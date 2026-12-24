import { describe, expect, it } from 'vitest';
import { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { productionAt } from '../src/sim/production-levels';
import { RESOURCE_KINDS, ResourceKind, resources } from '../src/sim/resource-kind';
import { blowPercent, hitPointsAt } from '../src/sim/structure-levels';
import { trainingPercent } from '../src/sim/training';
import { TECHNOLOGIES, TECHNOLOGY_LIST, Technology } from '../src/sim/technology';
import { UnitKind } from '../src/sim/unit-kind';
import { unitStats } from '../src/sim/unit-levels';
import { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { RAIDERS } from '../src/sim/owner';
import { run } from './combat-world';
import { flatMatchMap, matchWorld, warWorld } from './match-world';

/** A flat world with an upgraded keep at (22, 22) and full stores. */
function researchWorld(): World {
  const world = new World(flatMatchMap(), new Economy(resources(100, 100, 100)));
  const keep = world.spawn(ObjectKind.Keep, 22, 22);
  world.apply({ type: 'upgradeKeep', objectId: keep.id });
  fill(world);
  return world;
}

/** Fills slot 0's stores to capacity. */
function fill(world: World): void {
  const economy = world.economy as Economy;
  for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
}

/** Researches `list` one after the other. */
function finish(world: World, ...list: Technology[]): void {
  for (const technology of list) {
    fill(world);
    expect(world.apply({ type: 'research', technology })).toEqual({ ok: true, technology });
    run(world, TECHNOLOGIES[technology].ticks);
  }
}

describe('the technology tree', () => {
  it('can be paid from the stores of an upgraded keep, and every need comes earlier on the same path', () => {
    const world = researchWorld();
    for (const id of TECHNOLOGY_LIST) {
      const { cost, needs, path, column } = TECHNOLOGIES[id];
      for (const kind of RESOURCE_KINDS) expect(cost[kind]).toBeLessThanOrEqual(world.economy.capacity(kind));
      if (needs === null) continue;
      expect(TECHNOLOGIES[needs].path).toBe(path);
      expect(TECHNOLOGIES[needs].column).toBeLessThan(column);
    }
  });

  it('has a place of its own for every technology', () => {
    const places = TECHNOLOGY_LIST.map((id) => `${TECHNOLOGIES[id].path} ${TECHNOLOGIES[id].row} ${TECHNOLOGIES[id].column}`);
    expect(new Set(places).size).toBe(TECHNOLOGY_LIST.length);
  });

  it('makes every building level yield more per tick, stand longer, shrug off more or train faster', () => {
    for (const id of TECHNOLOGY_LIST) {
      const { effect } = TECHNOLOGIES[id];
      if (effect.type !== 'building') continue;
      for (const kind of effect.kinds) {
        const [before, after] = [productionAt(kind, effect.level - 1), productionAt(kind, effect.level)];
        if (!before || !after) {
          const worth = (level: number): number => hitPointsAt(kind, level) / blowPercent(kind, level) / (kind === ObjectKind.Barracks ? trainingPercent(level) : 1);
          expect(worth(effect.level)).toBeGreaterThan(worth(effect.level - 1));
          continue;
        }
        expect(after.yield / after.cycleTicks).toBeGreaterThan(before.yield / before.cycleTicks);
      }
    }
  });
});

describe('research', () => {
  it('needs an upgraded keep', () => {
    const world = matchWorld(null);
    world.spawn(ObjectKind.Keep, 22, 22);
    expect(world.researchOf(0)?.open).toBe(false);
    expect(world.apply({ type: 'research', technology: Technology.SharpAxes })).toEqual({ ok: false, reason: 'NeedsUpgradedKeep' });
  });

  it('is paid at the start, runs one at a time and follows the branch', () => {
    const world = researchWorld();
    const wood = world.economy.amount(ResourceKind.Wood);
    expect(world.apply({ type: 'research', technology: Technology.Sawpit })).toEqual({ ok: false, reason: 'NeedsTechnology' });
    expect(world.apply({ type: 'research', technology: Technology.SharpAxes }).ok).toBe(true);
    expect(world.economy.amount(ResourceKind.Wood)).toBe(wood - 60);
    expect(world.apply({ type: 'research', technology: Technology.CropRotation })).toEqual({ ok: false, reason: 'ResearchBusy' });
    run(world, 299);
    expect(world.researchOf(0)).toMatchObject({ current: Technology.SharpAxes, progress: 299, finished: [] });
    run(world, 1);
    expect(world.researchOf(0)).toMatchObject({ current: null, progress: 0, finished: [Technology.SharpAxes] });
    expect(world.apply({ type: 'research', technology: Technology.SharpAxes })).toEqual({ ok: false, reason: 'AlreadyResearched' });
    expect(world.apply({ type: 'research', technology: Technology.Sawpit }).ok).toBe(true);
  });

  it('refuses what cannot be paid, unknown technologies, and the opening', () => {
    const world = new World(flatMatchMap(), new Economy(resources(100, 100, 100)));
    const keep = world.spawn(ObjectKind.Keep, 22, 22);
    world.apply({ type: 'upgradeKeep', objectId: keep.id });
    expect(world.apply({ type: 'research', technology: Technology.SharpAxes })).toEqual({ ok: false, reason: 'NotEnoughResources' });
    expect(world.apply({ type: 'research', technology: 99 } as never)).toEqual({ ok: false, reason: 'UnknownCommand' });
    expect(matchWorld().apply({ type: 'research', technology: Technology.SharpAxes })).toEqual({ ok: false, reason: 'NotDuringOpening' });
  });

  it('waits while the upgraded keep is gone and keeps what is finished', () => {
    const world = researchWorld();
    finish(world, Technology.SharpAxes);
    fill(world);
    world.apply({ type: 'research', technology: Technology.Sawpit });
    run(world, 10);
    world.apply({ type: 'demolish', objectId: world.objectAt(22, 22)!.id });
    run(world, 50);
    expect(world.researchOf(0)).toMatchObject({ open: false, current: Technology.Sawpit, progress: 10, finished: [Technology.SharpAxes] });
  });

  it('raises standing and future buildings, and tells the listeners', () => {
    const world = researchWorld();
    const hut = world.spawn(ObjectKind.WoodcutterHut, 40, 40);
    const farm = world.spawn(ObjectKind.WheatFarm, 50, 50);
    const upgraded: number[] = [];
    world.onChange((change) => { if (change.type === 'upgraded') upgraded.push(change.object.id); });
    finish(world, Technology.SharpAxes);
    expect(upgraded).toEqual([hut.id]);
    expect(world.objectById(hut.id)?.level).toBe(1);
    expect(world.objectById(farm.id)?.level).toBeUndefined();
    expect(world.spawn(ObjectKind.WoodcutterHut, 60, 40).level).toBe(1);
  });

  it('makes the forge finish sooner without losing its cycle', () => {
    const world = researchWorld();
    const forge = world.spawn(ObjectKind.Blacksmith, 40, 40);
    expect(world.productionState(forge.id)?.cycleTicks).toBe(300);
    finish(world, Technology.DeepShafts, Technology.GreatBellows);
    expect(world.productionState(forge.id)?.cycleTicks).toBe(225);
  });

  it('brings in more food from an improved farm', () => {
    const harvest = (technologies: Technology[]): number => {
      const world = researchWorld();
      world.spawn(ObjectKind.WheatFarm, 27, 22);
      finish(world, ...technologies);
      const economy = world.economy as Economy;
      economy.spend(resources(0, 0, economy.amount(ResourceKind.Food)));
      const before = economy.collected;
      run(world, 1500);
      return economy.collected - before;
    };
    const plain = harvest([]);
    expect(plain).toBeGreaterThan(0);
    expect(harvest([Technology.CropRotation, Technology.HeavyPlough])).toBeGreaterThan(1.5 * plain);
  });

  it('raises living and future soldiers of its owner only', () => {
    const world = researchWorld();
    const hurt = world.spawnUnit(0, UnitKind.Archer, 60, 60) as { hitPoints: number; level: number; id: number };
    hurt.hitPoints = 20;
    finish(world, Technology.BodkinArrows);
    expect(hurt).toMatchObject({ level: 1, hitPoints: 25 });
    expect(world.spawnUnit(RAIDERS, UnitKind.Archer, 120, 120)).toMatchObject({ level: 0, hitPoints: 35 });
    expect(world.spawnUnit(0, UnitKind.Archer, 61, 60)).toMatchObject({ level: 1, hitPoints: 40 });
    expect(unitStats(UnitKind.Archer, 3)).toMatchObject({ damage: 10, hitPoints: 55, reach: 14 });
  });

  it('belongs to one realm', () => {
    const world = warWorld();
    world.apply({ type: 'upgradeKeep', objectId: world.objectAt(22, 22)!.id });
    expect(world.researchOf(0)?.open).toBe(true);
    expect(world.researchOf(1)?.open).toBe(false);
    expect(world.researchOf(2)).toBeNull();
  });

  it('is part of the checksum', () => {
    const [a, b] = [researchWorld(), researchWorld()];
    expect(worldChecksum(a)).toBe(worldChecksum(b));
    a.apply({ type: 'research', technology: Technology.SharpAxes });
    b.apply({ type: 'research', technology: Technology.CropRotation }); // the same price
    expect(worldChecksum(a)).not.toBe(worldChecksum(b));
  });
});
