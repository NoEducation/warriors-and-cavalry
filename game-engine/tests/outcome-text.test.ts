import { describe, expect, it } from 'vitest';
import { outcomeBanner } from '../src/ui/outcome-text';

describe('outcomeBanner', () => {
  it('victory for the winner', () => {
    expect(outcomeBanner({ phase: 'ended', winner: 0, out: [1] }, 0)).toEqual({ text: 'Victory! The rival keep has fallen', kind: 'victory' });
  });

  it('defeat for a slot out', () => {
    expect(outcomeBanner({ phase: 'ended', winner: 1, out: [0] }, 0)).toEqual({ text: 'Defeat', kind: 'defeat' });
    expect(outcomeBanner({ phase: 'playing', winner: null, out: [0] }, 0)).toEqual({ text: 'Defeat', kind: 'defeat' });
  });

  it('draw', () => {
    expect(outcomeBanner({ phase: 'ended', winner: null, out: [0, 1] }, 0)).toEqual({ text: 'Draw: no castle stands', kind: 'defeat' });
  });

  it('nothing while playing', () => {
    expect(outcomeBanner({ phase: 'playing', winner: null, out: [] }, 0)).toBeNull();
    expect(outcomeBanner({ phase: 'playing', winner: null, out: [2] }, 0)).toBeNull();
  });
});
