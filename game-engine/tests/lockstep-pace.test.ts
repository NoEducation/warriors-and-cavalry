import { describe, expect, it } from 'vitest';
import { lockstepTicks } from '../src/multiplayer/lockstep-pace';

const PACE = { steadyBehind: 6, slackTicks: 4, catchUpTicks: 20 };

describe('lockstepTicks', () => {
  it('runs what real time asks for inside the normal buffer', () => {
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 6 })).toBe(1);
    expect(lockstepTicks({ ...PACE, wanted: 0, toGate: 10 })).toBe(0);
  });

  it('never runs past the gate', () => {
    expect(lockstepTicks({ ...PACE, wanted: 5, toGate: 3 })).toBe(3);
    expect(lockstepTicks({ ...PACE, wanted: 5, toGate: 0 })).toBe(0);
  });

  it('never gives a negative count', () => {
    expect(lockstepTicks({ ...PACE, wanted: 2, toGate: -1 })).toBe(0);
  });

  it('does not catch up within the slack', () => {
    expect(lockstepTicks({ ...PACE, wanted: 0, toGate: 10 })).toBe(0);
  });

  it('catches up to the normal buffer when further behind than the slack', () => {
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 12 })).toBe(1 + 5);
  });

  it('limits the catch-up per frame', () => {
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 100 })).toBe(1 + 20);
  });
});
