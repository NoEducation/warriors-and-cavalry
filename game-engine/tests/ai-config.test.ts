import { KEEP_CONFIG } from '../src/sim/keep-config';
import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { LEVELS } from '../src/sim/level';
import { ObjectKind } from '../src/sim/object-kind';

describe('AI_CONFIG', () => {
  it('is frozen all the way down', () => {
    expect(Object.isFrozen(AI_CONFIG)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium.opening)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium.gatherers)).toBe(true);
    expect(Object.isFrozen(AI_CONFIG.levels.medium.mix)).toBe(true);
  });

  it('wants an army within the base soldier limit', () => {
    for (const level of LEVELS) {
      const profile = AI_CONFIG.levels[level];
      expect(profile.wantedArmy).toBeLessThanOrEqual(KEEP_CONFIG.base.soldiers);
    }
  });

  it('rebuilds slowly only on easy', () => {
    const { easy, medium, hard } = AI_CONFIG.levels;
    expect(easy.rebuildDelayTicks).toBeGreaterThan(medium.rebuildDelayTicks);
    expect(medium.rebuildDelayTicks).toBe(0);
    expect(hard.rebuildDelayTicks).toBe(0);
  });

  it('keeps at least the Woodcutter huts of its opening, Hard one more', () => {
    const huts = (level: 'easy' | 'medium' | 'hard'): number =>
      AI_CONFIG.levels[level].opening.filter((kind) => kind === ObjectKind.WoodcutterHut).length;
    expect(AI_CONFIG.levels.easy.minHuts).toBe(huts('easy'));
    expect(AI_CONFIG.levels.medium.minHuts).toBe(huts('medium'));
    expect(AI_CONFIG.levels.hard.minHuts).toBe(3);
  });

  it('opens with a Keep first', () => {
    for (const level of LEVELS) expect(AI_CONFIG.levels[level].opening[0]).toBe(2);
  });
});
