import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ArmyAdvisor } from '../src/ai/army-advisor';
import { readRealm } from '../src/ai/realm-snapshot';
import type { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind, resources } from '../src/sim/resource-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { aiWorld } from './ai-world';
import { openSlot } from './match-world';

/** Slot 1 with its opening done, a Barracks, `huts` Woodcutter huts and `wood` wood. */
function armyWorld(huts: number, wood: number): World {
  const world = aiWorld();
  openSlot(world, 1);
  expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: 104, ty: 104 }, 1).ok).toBe(true);
  for (let i = 0; i < huts; i++) {
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 104 + 3 * i, ty: 112 }, 1).ok)
      .toBe(true);
  }
  const economy = world.economyOf(1) as Economy;
  economy.add(ResourceKind.Wood, 1000);
  expect(economy.spend(resources(economy.amount(ResourceKind.Wood) - wood, 0, 0))).toBe(true);
  return world;
}

/** How many soldiers Hard's army advisor trains in `world` this think. */
function trained(world: World): number {
  const hard = AI_CONFIG.levels.hard;
  return new ArmyAdvisor().train(world, readRealm(world, 1), world.economyOf(1)!, hard).length;
}

describe('ArmyAdvisor wood reserve', () => {
  it('while short of minHuts, trains only with wood beyond the price of one hut', () => {
    const huts = AI_CONFIG.levels.hard.minHuts - 1;
    expect(trained(armyWorld(huts, 24))).toBe(0); // a Spearman (5 wood) would leave 19
    expect(trained(armyWorld(huts, 25))).toBe(1);
  });

  it('reserves construction wood after mustering an attack force but still trains with surplus', () => {
    const hard = AI_CONFIG.levels.hard;
    const world = armyWorld(hard.minHuts, 40);
    for (let i = 0; i < hard.attackMinSoldiers; i++) world.spawnUnit(1, UnitKind.Spearman, 95, 95);
    expect(trained(world)).toBe(0);
    (world.economyOf(1) as Economy).add(ResourceKind.Wood, 20);
    expect(trained(world)).toBe(1);
  });

  it('with minHuts standing, spends its last wood on training', () => {
    expect(trained(armyWorld(AI_CONFIG.levels.hard.minHuts, 5))).toBe(1);
  });
});
