import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/sim/combat-config';
import { RAID_STRENGTHS } from '../src/sim/raid-strength';
import { waveArchers, waveSize } from '../src/sim/raid-schedule';

describe('raid strengths', () => {
  it('medium sends 3n + 3 raiders, floor(n / 2) archers', () => {
    for (let n = 1; n <= 20; n++) {
      expect(waveSize(n, RAID_STRENGTHS.medium)).toBe(3 * n + 3);
      expect(waveArchers(n, RAID_STRENGTHS.medium)).toBe(Math.floor(n / 2));
    }
    expect(RAID_STRENGTHS.medium.firstWaveTicks).toBe(COMBAT_CONFIG.firstWaveTicks);
    expect(RAID_STRENGTHS.medium.waveIntervalTicks).toBe(COMBAT_CONFIG.waveIntervalTicks);
  });

  it('easy waves are later and smaller, hard ones earlier and larger', () => {
    expect([1, 3, 6].map((n) => waveSize(n, RAID_STRENGTHS.easy))).toEqual([4, 8, 14]);
    expect([1, 3, 6].map((n) => waveSize(n, RAID_STRENGTHS.hard))).toEqual([8, 16, 28]);
    expect([1, 3, 6].map((n) => waveArchers(n, RAID_STRENGTHS.hard))).toEqual([0, 2, 4]);
    expect(RAID_STRENGTHS.easy.firstWaveTicks).toBe(4200);
    expect(RAID_STRENGTHS.hard.waveIntervalTicks).toBe(1500);
  });

  it('is frozen', () => {
    expect(Object.isFrozen(RAID_STRENGTHS)).toBe(true);
    expect(Object.isFrozen(RAID_STRENGTHS.hard)).toBe(true);
  });
});
