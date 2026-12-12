import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { LEVELS } from '../src/sim/level';

describe('AI_CONFIG', () => {
  it('is frozen all the way down', () => {
    expect(Object.isFrozen(AI_CONFIG)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium.opening)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium.gatherers)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium.mix)).toBe(true);
  });

  it('wants an army its Barracks have room for', () => {
    for (const level of LEVELS) {
      const profile = AI_CONFIG.levels[level];
      expect(profile.wantedArmy).toBeLessThanOrEqual(profile.barracks * 8);
    }
  });

  it('rebuilds slowly only on easy', () => {
    const { easy, medium, hard } = AI_CONFIG.levels;
    expect(easy.rebuildDelayTicks).toBeGreaterThan(medium.rebuildDelayTicks);
    expect(medium.rebuildDelayTicks).toBe(0);
    expect(hard.rebuildDelayTicks).toBe(0);
  });

  it('opens with a Keep first', () => {
    for (const level of LEVELS) expect(AI_CONFIG.levels[level].opening[0]).toBe(2);
  });
});
