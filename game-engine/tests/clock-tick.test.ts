import { describe, expect, it } from 'vitest';
import { clockTick } from '../src/game/clock-tick';
import { darknessAt, hourAt } from '../src/sim/daylight';

const at = (hour: number, minute = 0): number => clockTick(new Date(2026, 11, 29, hour, minute));

describe('clockTick', () => {
  it('sets the game clock to the local time', () => {
    for (const [hour, minute] of [[0, 0], [5, 30], [6, 0], [13, 45], [23, 59]]) {
      expect(hourAt(at(hour, minute))).toBeCloseTo(hour + minute / 60);
    }
  });

  it('is night in the evening and before dawn, and day at noon', () => {
    expect(darknessAt(at(23))).toBe(1);
    expect(darknessAt(at(2))).toBe(1);
    expect(darknessAt(at(12))).toBe(0);
    expect(darknessAt(at(20))).toBeCloseTo(0.5);
  });
});
