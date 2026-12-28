import { describe, expect, it } from 'vitest';
import { burning, burnTimes, collapsed, FALL_CONFIG, ruinHeight } from '../src/render/castle-fall/fall-timeline';

describe('the fall of a building', () => {
  const times = burnTimes(7, 10, 100);

  it('catches after the Keep, stands in flames, then comes down', () => {
    expect(burnTimes(3, 0, 100)).toEqual({ from: 100, falls: 100 + FALL_CONFIG.keepStand });
    expect(times.from).toBeGreaterThan(100);
    expect(times.falls).toBeGreaterThanOrEqual(times.from + FALL_CONFIG.stand);
    expect(burning(times, times.from)).toBe(0);
    expect(burning(times, times.falls)).toBe(1);
    expect(collapsed(times, times.falls)).toBe(0);
    expect(collapsed(times, times.falls + FALL_CONFIG.collapse)).toBe(1);
  });

  it('never keeps the far end of a castle waiting long', () => {
    expect(burnTimes(7, 500, 100).from).toBeLessThanOrEqual(100 + FALL_CONFIG.spreadMost + FALL_CONFIG.spreadChance);
  });

  it('leaves a ruin that burns out before it sinks away', () => {
    expect(ruinHeight(times, times.falls)).toBe(0);
    expect(ruinHeight(times, times.falls + FALL_CONFIG.collapse)).toBe(1);
    expect(burning(times, times.from + FALL_CONFIG.flamesOut)).toBe(0);
    expect(ruinHeight(times, times.from + FALL_CONFIG.flamesOut)).toBe(1);
    expect(ruinHeight(times, times.from + FALL_CONFIG.gone)).toBe(0);
  });
});
