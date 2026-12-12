import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { Builder } from '../src/ai/builder';
import { readRealm } from '../src/ai/realm-snapshot';
import { SiteFinder } from '../src/ai/site-finder';
import { ObjectKind } from '../src/sim/object-kind';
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
