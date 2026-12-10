import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { onlineBadgeText } from '../src/ui/online-badge';

describe('onlineBadgeText', () => {
  it('shows the player counting from 1, and the ping once known', () => {
    expect(onlineBadgeText({ slot: 0, pingMs: null, waiting: false })(EN)).toBe('Online · Player 1');
    expect(onlineBadgeText({ slot: 1, pingMs: 23.6, waiting: false })(EN)).toBe('Online · Player 2 · 24 ms');
    expect(onlineBadgeText({ slot: 1, pingMs: 23.6, waiting: false })(PL)).toBe('Online · Gracz 2 · 24 ms');
  });

  it('says the game waits for the server while turns are late', () => {
    expect(onlineBadgeText({ slot: 1, pingMs: 20, waiting: true })(EN)).toBe('Waiting for server…');
    expect(onlineBadgeText({ slot: 1, pingMs: 20, waiting: true })(PL)).toBe('Czekam na serwer…');
  });
});
