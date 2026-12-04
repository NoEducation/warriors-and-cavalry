import { describe, expect, it } from 'vitest';
import { isPlayerSlot, RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import { matchWorld } from './match-world';

describe('Owner', () => {
  it('accepts the player slots 0 to 3', () => {
    expect(isPlayerSlot(0)).toBe(true);
    expect(isPlayerSlot(3)).toBe(true);
  });

  it('rejects anything else, the raiders included', () => {
    for (const value of [4, -1, 1.5, RAIDERS, '1']) expect(isPlayerSlot(value)).toBe(false);
  });

  it('spawns a raider that is owned by the raiders', () => {
    expect(matchWorld().spawnUnit(RAIDERS, UnitKind.Spearman, 5, 5).owner).toBe(RAIDERS);
  });
});
