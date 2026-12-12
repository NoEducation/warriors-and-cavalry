import { describe, expect, it } from 'vitest';
import { AI_CONFIG, type LevelProfile } from '../src/ai/ai-config';
import { Builder, type BuildRequest } from '../src/ai/builder';
import { readRealm } from '../src/ai/realm-snapshot';
import { SiteFinder } from '../src/ai/site-finder';
import type { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind, resources } from '../src/sim/resource-kind';
import { aiWorld } from './ai-world';
import { openSlot } from './match-world';

describe('Builder', () => {
  it('places a later request in the same think when an earlier one spends its share without a site', () => {
    const world = aiWorld({ quarryGround: false });
    openSlot(world, 1);
    const finder = new SiteFinder(1, 7);
    finder.newThink();
    const requests = [
      { kind: ObjectKind.Quarry, reason: 'opening' as const },
      { kind: ObjectKind.Hovel, reason: 'economy' as const },
    ];
    const commands = new Builder(finder).place(
      world, readRealm(world, 1), requests, world.economyOf(1)!, AI_CONFIG.levels.medium,
    );
    expect(commands.map((c) => (c.type === 'placeBuilding' ? c.kind : null))).toEqual([ObjectKind.Hovel]);
  });
});

describe('Builder wood reserve', () => {
  /** Slot 1 with its opening done, `huts` Woodcutter huts and 20 wood (one hut's price). */
  function withHuts(huts: number): ReturnType<typeof aiWorld> {
    const world = aiWorld();
    openSlot(world, 1);
    for (let i = 0; i < huts; i++) {
      expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 104 + 3 * i, ty: 112 }, 1).ok)
        .toBe(true);
    }
    const economy = world.economyOf(1) as Economy;
    expect(economy.spend(resources(economy.amount(ResourceKind.Wood) - 20, 0, 0))).toBe(true);
    return world;
  }

  /** The kinds `requests` places for slot 1 of `world` at `profile` (Medium by default). */
  function placed(
    world: ReturnType<typeof aiWorld>,
    requests: readonly BuildRequest[],
    profile: LevelProfile = AI_CONFIG.levels.medium,
  ): (ObjectKind | null)[] {
    const finder = new SiteFinder(1, 7);
    finder.newThink();
    const commands = new Builder(finder).place(
      world, readRealm(world, 1), requests, world.economyOf(1)!, profile,
    );
    return commands.map((c) => (c.type === 'placeBuilding' ? c.kind : null));
  }

  it('with 20 wood and no hut, a planned Hovel waits and the Woodcutter hut after it is placed', () => {
    const world = withHuts(0);
    const requests: BuildRequest[] = [
      { kind: ObjectKind.Hovel, reason: 'economy' },
      { kind: ObjectKind.WoodcutterHut, reason: 'opening' },
    ];
    expect(placed(world, requests)).toEqual([ObjectKind.WoodcutterHut]);
  });

  it('places the Hovel once the slot has as many huts as its opening asks', () => {
    const world = withHuts(AI_CONFIG.levels.medium.opening.filter((kind) => kind === ObjectKind.WoodcutterHut).length);
    expect(placed(world, [{ kind: ObjectKind.Hovel, reason: 'economy' }])).toEqual([ObjectKind.Hovel]);
  });

  it('keeps the reserve from minHuts, not the opening: Hard with its 2 opening huts still saves for a third', () => {
    const world = withHuts(2);
    const requests: BuildRequest[] = [
      { kind: ObjectKind.Hovel, reason: 'economy' },
      { kind: ObjectKind.WoodcutterHut, reason: 'economy' },
    ];
    expect(placed(world, requests, AI_CONFIG.levels.hard)).toEqual([ObjectKind.WoodcutterHut]);
  });

  it('places an affordable hut past an unaffordable Barracks, but nothing else past it', () => {
    const world = withHuts(0);
    const barracks: BuildRequest = { kind: ObjectKind.Barracks, reason: 'army' };
    expect(placed(world, [barracks, { kind: ObjectKind.WoodcutterHut, reason: 'economy' }])).toEqual([
      ObjectKind.WoodcutterHut,
    ]);
    const full = withHuts(2);
    expect(placed(full, [barracks, { kind: ObjectKind.Hovel, reason: 'economy' }])).toEqual([]);
  });
});
