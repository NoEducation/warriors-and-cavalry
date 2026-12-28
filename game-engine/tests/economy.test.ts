import { describe, expect, it } from 'vitest';
import { ECONOMY_CONFIG, Economy } from '../src/sim/economy';
import { NO_RESOURCES, RESOURCE_KINDS, ResourceKind, resources } from '../src/sim/resource-kind';
import { EN } from '../src/i18n/messages';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';

function expectSane(economy: Economy): void {
  for (const kind of RESOURCE_KINDS) {
    const amount = economy.amount(kind);
    expect(Number.isInteger(amount), `${EN.names.resources[kind]} is a whole number`).toBe(true);
    expect(amount).toBeGreaterThanOrEqual(0);
    expect(amount).toBeLessThanOrEqual(economy.capacity(kind));
  }
}

describe('ResourceKind', () => {
  it('lists wood, stone, food, iron, swords and armour in that order', () => {
    expect(RESOURCE_KINDS).toEqual([
      ResourceKind.Wood,
      ResourceKind.Stone,
      ResourceKind.Food,
      ResourceKind.Iron,
      ResourceKind.Swords,
      ResourceKind.Armour,
    ]);
    expect(RESOURCE_KINDS.map((k) => EN.names.resources[k])).toEqual(['wood', 'stone', 'food', 'iron', 'swords', 'armour']);
    expect(resources(1, 2, 3, 4, 5, 6)).toEqual({
      [ResourceKind.Wood]: 1,
      [ResourceKind.Stone]: 2,
      [ResourceKind.Food]: 3,
      [ResourceKind.Iron]: 4,
      [ResourceKind.Swords]: 5,
      [ResourceKind.Armour]: 6,
    });
    expect(resources(1, 2, 3)[ResourceKind.Iron]).toBe(0);
    expect(resources(1, 2, 3, 4)[ResourceKind.Swords]).toBe(0);
    expect(resources(1, 2, 3, 4)[ResourceKind.Armour]).toBe(0);
    expect(NO_RESOURCES).toEqual(resources(0, 0, 0, 0, 0, 0));
  });
});

describe('Economy', () => {
  it('starts at 100 wood, 40 stone, 50 food, no iron, swords or armour, with capacity 200 each, 100 iron, 20 swords, 20 armour', () => {
    const economy = new Economy();
    expect(RESOURCE_KINDS.map((k) => economy.amount(k))).toEqual([100, 40, 50, 0, 0, 0]);
    expect(RESOURCE_KINDS.map((k) => economy.capacity(k))).toEqual([200, 200, 200, 100, 20, 20]);
    expect(ECONOMY_CONFIG.refundDivisor).toBe(2);
    expect(Object.isFrozen(ECONOMY_CONFIG)).toBe(true);
  });

  it('stores only what fits and reports it', () => {
    const economy = new Economy(resources(200, 0, 0));
    expect(economy.add(ResourceKind.Wood, 30)).toBe(0);
    economy.addCapacity(resources(150, 150, 0));
    expect(economy.capacity(ResourceKind.Wood)).toBe(350);
    expect(economy.add(ResourceKind.Wood, 30)).toBe(30);
    expect(economy.add(ResourceKind.Wood, 500)).toBe(120);
    expect(economy.amount(ResourceKind.Wood)).toBe(350);
    expectSane(economy);
  });

  it('spends when it can and changes nothing when it cannot', () => {
    const economy = new Economy();
    expect(economy.spend(resources(40, 40, 0))).toBe(true);
    expect(RESOURCE_KINDS.map((k) => economy.amount(k))).toEqual([60, 0, 50, 0, 0, 0]);
    expect(economy.spend(resources(0, 1, 0))).toBe(false);
    expect(RESOURCE_KINDS.map((k) => economy.amount(k))).toEqual([60, 0, 50, 0, 0, 0]);
    expectSane(economy);
  });

  it('names the first missing resource', () => {
    const economy = new Economy();
    expect(economy.missing(resources(500, 500, 0))).toBe(ResourceKind.Wood);
    expect(economy.missing(resources(0, 500, 0))).toBe(ResourceKind.Stone);
    expect(economy.missing(resources(0, 0, 51))).toBe(ResourceKind.Food);
    expect(economy.missing(NO_RESOURCES)).toBeNull();
    expect(economy.canAfford(resources(100, 40, 50))).toBe(true);
    expect(economy.canAfford(resources(101, 0, 0))).toBe(false);
  });

  it('loses the excess when capacity drops', () => {
    const economy = new Economy();
    economy.addCapacity(resources(150, 150, 0));
    economy.add(ResourceKind.Wood, 500);
    expect(economy.amount(ResourceKind.Wood)).toBe(350);
    economy.removeCapacity(resources(150, 150, 0));
    expect(economy.amount(ResourceKind.Wood)).toBe(200);
    expect(economy.capacity(ResourceKind.Stone)).toBe(200);
    expect(economy.amount(ResourceKind.Stone)).toBe(40);
    expectSane(economy);
  });

  it('can start from other amounts, clamped to the base capacity', () => {
    const economy = new Economy(resources(5, 500, 0));
    expect(RESOURCE_KINDS.map((k) => economy.amount(k))).toEqual([5, 200, 0, 0, 0, 0]);
    expectSane(economy);
  });
});

describe('swords and armour', () => {
  it('get 40 more room each per Keep', () => {
    const economy = new Economy();
    economy.addCapacity(OBJECT_KINDS[ObjectKind.Keep].storage);
    expect(economy.capacity(ResourceKind.Swords)).toBe(60);
    expect(economy.capacity(ResourceKind.Armour)).toBe(60);
  });
});
