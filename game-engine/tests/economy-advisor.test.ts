import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { EconomyAdvisor } from '../src/ai/economy-advisor';
import { readRealm } from '../src/ai/realm-snapshot';
import type { EconomyView } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import type { ResourceAmounts, ResourceKind } from '../src/sim/resource-kind';
import { warWorld } from './match-world';

/** An economy with fixed amounts and capacities (wood, stone, food, iron); swords and armour are empty, with room. */
class FixedEconomy implements EconomyView {
  public constructor(private readonly amounts: number[], private readonly capacities: number[]) {}

  public amount(kind: ResourceKind): number {
    return this.amounts[kind] ?? 0;
  }

  public capacity(kind: ResourceKind): number {
    return this.capacities[kind] ?? 50;
  }

  public canAfford(cost: ResourceAmounts): boolean {
    return this.missing(cost) === null;
  }

  public missing(_cost: ResourceAmounts): ResourceKind | null {
    return null;
  }
}

describe('EconomyAdvisor', () => {
  const world = warWorld();
  const snapshot = readRealm(world, 1);
  const population = { count: 0, housing: 4 };
  const profile = AI_CONFIG.levels.medium;
  const nearlyFull = new FixedEconomy([95, 10, 290, 0], [100, 250, 300, 50]); // wood and food at 9 tenths and more

  it('on Hard keeps saving for an armourer while the blacksmith is using the iron', () => {
    const counts = new Map(snapshot.counts);
    counts.set(ObjectKind.WoodcutterHut, 4);
    for (const kind of [ObjectKind.Quarry, ObjectKind.Barracks, ObjectKind.IronMine, ObjectKind.Blacksmith]) {
      counts.set(kind, 1);
    }
    const economy = new FixedEconomy([25, 30, 50, 0], [250, 250, 300, 150]);
    expect(new EconomyAdvisor().wants({ ...snapshot, counts }, economy, population, AI_CONFIG.levels.hard))
      .toBe(ObjectKind.Armourer);
  });

  it('asks for storage of the first nearly full resource', () => {
    expect(new EconomyAdvisor().wants(snapshot, nearlyFull, population, profile)).toBe(ObjectKind.Stockpile);
  });

  it('asks for the next nearly full resource storage when the first storage kind is skipped', () => {
    const skipped = new Set([ObjectKind.Stockpile]);
    expect(new EconomyAdvisor().wants(snapshot, nearlyFull, population, profile, skipped)).toBe(ObjectKind.Granary);
  });

  it('asks for no more storage of a kind at its profile cap', () => {
    const counts = new Map([...snapshot.counts, [ObjectKind.Stockpile, profile.storage.stockpiles]]);
    const full = { ...snapshot, counts };
    expect(new EconomyAdvisor().wants(full, nearlyFull, population, profile)).toBe(ObjectKind.Granary);
    const both = { ...snapshot, counts: new Map([...counts, [ObjectKind.Granary, profile.storage.granaries]]) };
    const wanted = new EconomyAdvisor().wants(both, nearlyFull, population, profile);
    expect(wanted === ObjectKind.Stockpile || wanted === ObjectKind.Granary).toBe(false);
  });

  it('asks for a Woodcutter hut while the slot has fewer than minHuts, before the scarcest gatherer', () => {
    const hard = AI_CONFIG.levels.hard;
    const plain = new FixedEconomy([50, 10, 50, 0], [100, 250, 300, 50]); // stone scarcest, nothing nearly full
    const short = { ...snapshot, counts: new Map([...snapshot.counts, [ObjectKind.WoodcutterHut, hard.minHuts - 1]]) };
    expect(new EconomyAdvisor().wants(short, plain, population, hard)).toBe(ObjectKind.WoodcutterHut);
    const enough = { ...snapshot, counts: new Map([...snapshot.counts, [ObjectKind.WoodcutterHut, hard.minHuts]]) };
    expect(new EconomyAdvisor().wants(enough, plain, population, hard)).toBe(ObjectKind.Quarry);
  });
});
