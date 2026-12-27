import { describe, expect, it } from 'vitest';
import { LossMemory } from '../src/ai/loss-memory';
import type { RealmSnapshot } from '../src/ai/realm-snapshot';
import { ObjectKind } from '../src/sim/object-kind';

/** A snapshot at `tick` holding only `count` Woodcutter huts. */
function huts(tick: number, count: number): RealmSnapshot {
  const counts = new Map<ObjectKind, number>(count > 0 ? [[ObjectKind.WoodcutterHut, count]] : []);
  return {
    slot: 1, tick, keep: null, counts, buildings: [], soldiers: [], enemyUnits: [],
  rivalUnits: [], enemyBuildings: [], enemyKeep: null,
  };
}

describe('LossMemory', () => {
  it('holds a lost kind for the delay after its count fell, then lets it go', () => {
    const memory = new LossMemory();
    memory.look(huts(900, 3));
    memory.look(huts(1000, 2));
    expect(memory.held(ObjectKind.WoodcutterHut, 1000 + 1199, 1200)).toBe(true);
    expect(memory.held(ObjectKind.WoodcutterHut, 1000 + 1200, 1200)).toBe(false);
    expect(memory.held(ObjectKind.WheatFarm, 1000 + 1199, 1200)).toBe(false);
  });

  it('holds a kind whose last building was lost', () => {
    const memory = new LossMemory();
    memory.look(huts(900, 1));
    memory.look(huts(1000, 0));
    expect(memory.held(ObjectKind.WoodcutterHut, 1100, 1200)).toBe(true);
  });

  it('holds nothing while no count falls', () => {
    const memory = new LossMemory();
    for (let tick = 0; tick <= 3000; tick += 100) {
      memory.look(huts(tick, 1 + tick / 1000));
      expect(memory.held(ObjectKind.WoodcutterHut, tick, 1200)).toBe(false);
    }
  });

  it('holds nothing with a delay of 0', () => {
    const memory = new LossMemory();
    memory.look(huts(900, 3));
    memory.look(huts(1000, 2));
    expect(memory.held(ObjectKind.WoodcutterHut, 1000, 0)).toBe(false);
  });

  it('lets a kind go once its count is back to the most', () => {
    const memory = new LossMemory();
    memory.look(huts(900, 3));
    memory.look(huts(1000, 2));
    memory.look(huts(1100, 3));
    expect(memory.held(ObjectKind.WoodcutterHut, 1100, 1200)).toBe(false);
  });
});
