import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import type { OutcomeView } from '../src/sim/world-command';
import { outcomeBanner } from '../src/ui/outcome-text';

/** The banner for slot 0 in `outcome`, read in English and Polish. */
function banner(outcome: OutcomeView): { en: string; pl: string; kind: string } | null {
  const shown = outcomeBanner(outcome, 0);
  return shown && { en: shown.text(EN), pl: shown.text(PL), kind: shown.kind };
}

describe('outcomeBanner', () => {
  it('victory for the winner', () => {
    expect(banner({ phase: 'ended', winner: 0, out: [1] })).toEqual({
      en: 'Victory! The rival keep has fallen',
      pl: 'Zwycięstwo! Twierdza rywala upadła',
      kind: 'victory',
    });
  });

  it('defeat for a slot out', () => {
    expect(banner({ phase: 'ended', winner: 1, out: [0] })).toEqual({ en: 'Defeat', pl: 'Porażka', kind: 'defeat' });
    expect(banner({ phase: 'playing', winner: null, out: [0] })?.en).toBe('Defeat');
  });

  it('draw', () => {
    expect(banner({ phase: 'ended', winner: null, out: [0, 1] })).toEqual({
      en: 'Draw: no castle stands',
      pl: 'Remis: nie stoi żaden zamek',
      kind: 'defeat',
    });
  });

  it('nothing while playing', () => {
    expect(banner({ phase: 'playing', winner: null, out: [] })).toBeNull();
    expect(banner({ phase: 'playing', winner: null, out: [2] })).toBeNull();
  });
});
