import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { openingClockText } from '../src/ui/opening-text';

describe('openingText', () => {
  it('shows the time left as minutes and seconds, rounding seconds up', () => {
    expect(openingClockText(1800)).toBe('3:00');
    expect(openingClockText(1610)).toBe('2:41');
    expect(openingClockText(5)).toBe('0:01');
    expect(openingClockText(0)).toBe('0:00');
  });

  it('names the stage and its defeat', () => {
    expect(EN.hud.opening).toEqual({ title: 'Raise your castle', lost: 'Your castle was not raised in time' });
    expect(PL.hud.opening).toEqual({ title: 'Wznieś swój zamek', lost: 'Twój zamek nie powstał na czas' });
  });
});
