import { describe, expect, it } from 'vitest';
import { lockstepTicks } from '../src/multiplayer/lockstep-pace';

const PACE = { owed: 0, spare: 0, drain: 0, owedTicks: 3, slackTicks: 5, catchUpTicks: 20 };

describe('lockstepTicks', () => {
  it('runs what real time asks for when the gate allows it', () => {
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 6 })).toEqual({ ticks: 1, owed: 0, extra: 0 });
    expect(lockstepTicks({ ...PACE, wanted: 0, toGate: 10 })).toEqual({ ticks: 0, owed: 0, extra: 0 });
  });

  it('never runs past the gate, owing what it held back up to the cap', () => {
    expect(lockstepTicks({ ...PACE, wanted: 2, toGate: 1 })).toEqual({ ticks: 1, owed: 1, extra: 0 });
    expect(lockstepTicks({ ...PACE, wanted: 5, toGate: 0 })).toEqual({ ticks: 0, owed: 3, extra: 0 });
  });

  it('runs owed ticks once the gate opens', () => {
    expect(lockstepTicks({ ...PACE, wanted: 1, owed: 2, toGate: 5 })).toEqual({ ticks: 3, owed: 0, extra: 0 });
    expect(lockstepTicks({ ...PACE, wanted: 1, owed: 2, toGate: 2 })).toEqual({ ticks: 2, owed: 1, extra: 0 });
  });

  it('never gives a negative count', () => {
    expect(lockstepTicks({ ...PACE, wanted: 2, toGate: -1 }).ticks).toBe(0);
  });

  it('drains spare at the drain allowance, never beyond the spare', () => {
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 6, spare: 3, drain: 1 })).toEqual({ ticks: 2, owed: 0, extra: 1 });
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 6, spare: 1, drain: 2 })).toEqual({ ticks: 2, owed: 0, extra: 1 });
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 6, spare: 0, drain: 1 })).toEqual({ ticks: 1, owed: 0, extra: 0 });
  });

  it('catches up all the spare at once beyond the slack, bounded per frame', () => {
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 12, spare: 8 })).toEqual({ ticks: 9, owed: 0, extra: 8 });
    expect(lockstepTicks({ ...PACE, wanted: 1, toGate: 100, spare: 90 })).toEqual({ ticks: 21, owed: 0, extra: 20 });
  });
});
