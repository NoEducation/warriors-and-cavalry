import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/game/game-config';
import { lockstepCatchUp, lockstepRate, lockstepTicks } from '../src/multiplayer/lockstep-pace';

const PACING = GAME_CONFIG.lockstepPacing;
const TICKS = { owed: 0, catchUp: 0, owedTicks: 3 };

describe('lockstepTicks', () => {
  it('runs what the clock asks for when the gate allows it', () => {
    expect(lockstepTicks({ ...TICKS, wanted: 1, toGate: 6 })).toEqual({ ticks: 1, owed: 0, extra: 0 });
    expect(lockstepTicks({ ...TICKS, wanted: 0, toGate: 10 })).toEqual({ ticks: 0, owed: 0, extra: 0 });
  });

  it('never runs past the gate, owing what it held back up to the cap', () => {
    expect(lockstepTicks({ ...TICKS, wanted: 2, toGate: 1 })).toEqual({ ticks: 1, owed: 1, extra: 0 });
    expect(lockstepTicks({ ...TICKS, wanted: 5, toGate: 0 })).toEqual({ ticks: 0, owed: 3, extra: 0 });
  });

  it('runs owed ticks once the gate opens', () => {
    expect(lockstepTicks({ ...TICKS, wanted: 1, owed: 2, toGate: 5 })).toEqual({ ticks: 3, owed: 0, extra: 0 });
    expect(lockstepTicks({ ...TICKS, wanted: 1, owed: 2, toGate: 2 })).toEqual({ ticks: 2, owed: 1, extra: 0 });
  });

  it('runs the catch-up on top, never past the gate, never negative', () => {
    expect(lockstepTicks({ ...TICKS, wanted: 1, toGate: 30, catchUp: 20 })).toEqual({ ticks: 21, owed: 0, extra: 20 });
    expect(lockstepTicks({ ...TICKS, wanted: 1, toGate: 8, catchUp: 20 })).toEqual({ ticks: 8, owed: 0, extra: 7 });
    expect(lockstepTicks({ ...TICKS, wanted: 2, toGate: -1 }).ticks).toBe(0);
  });
});

describe('lockstepCatchUp', () => {
  it('catches up nothing within the slack or before any reading', () => {
    expect(lockstepCatchUp(null, PACING)).toBe(0);
    expect(lockstepCatchUp(PACING.slackTicks, PACING)).toBe(0);
  });

  it('beyond the slack runs the whole ticks down to the target margin, bounded per frame', () => {
    expect(lockstepCatchUp(8, PACING)).toBe(7);
    expect(lockstepCatchUp(100, PACING)).toBe(PACING.catchUpTicks);
  });
});

describe('lockstepRate', () => {
  it('runs at real time before any reading and at the target margin', () => {
    expect(lockstepRate(null, PACING)).toBe(1);
    expect(lockstepRate(PACING.targetMargin, PACING)).toBe(1);
  });

  it('speeds up with margin to spare and slows down below the target, within the limits', () => {
    expect(lockstepRate(PACING.targetMargin + 1, PACING)).toBeCloseTo(1 + PACING.rateGain);
    expect(lockstepRate(PACING.targetMargin - 0.5, PACING)).toBeCloseTo(1 - PACING.rateGain / 2);
    expect(lockstepRate(50, PACING)).toBe(PACING.maxRate);
    expect(lockstepRate(-50, PACING)).toBe(PACING.minRate);
  });
});
