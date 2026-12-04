import { describe, expect, it } from 'vitest';
import { OPENING_DEFEAT_TEXT, OPENING_TITLE, openingClockText } from '../src/ui/opening-text';

describe('openingText', () => {
  it('shows the time left as minutes and seconds, rounding seconds up', () => {
    expect(openingClockText(1800)).toBe('3:00');
    expect(openingClockText(1610)).toBe('2:41');
    expect(openingClockText(5)).toBe('0:01');
    expect(openingClockText(0)).toBe('0:00');
  });

  it('names the stage and its defeat', () => {
    expect(OPENING_TITLE).toBe('Raise your castle');
    expect(OPENING_DEFEAT_TEXT).toBe('Your castle was not raised in time');
  });
});
