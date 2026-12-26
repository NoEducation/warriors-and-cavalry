import { describe, expect, it } from 'vitest';
import { darknessAt, hourAt } from '../src/sim/daylight';
import { GAME_TIME_CONFIG } from '../src/sim/game-time';

/** The first tick at `hour` o'clock (6 or later) of day 1. */
const at = (hour: number): number => ((hour - GAME_TIME_CONFIG.startHour) * GAME_TIME_CONFIG.ticksPerDay) / 24;

describe('daylight', () => {
  it('reads the hour off the game clock, round and round', () => {
    expect(hourAt(0)).toBe(6);
    expect(hourAt(at(23.5))).toBeCloseTo(23.5);
    expect(hourAt(at(25))).toBeCloseTo(1);
    expect(hourAt(at(24 * 3 + 7))).toBeCloseTo(7);
  });

  it('is light from the start of a match until dusk, and dark all night', () => {
    for (const hour of [6, 12, 19]) expect(darknessAt(at(hour))).toBe(0);
    for (const hour of [21, 24, 28]) expect(darknessAt(at(hour))).toBe(1);
    expect(darknessAt(at(30))).toBe(0);
  });

  it('gets dark and light again steadily, without a jump', () => {
    for (let tick = at(18); tick < at(31); tick++) {
      const step = darknessAt(tick + 1) - darknessAt(tick);
      expect(Math.abs(step)).toBeLessThan(0.01);
      if (tick < at(24)) expect(step).toBeGreaterThanOrEqual(0);
      else expect(step).toBeLessThanOrEqual(0);
    }
  });
});
