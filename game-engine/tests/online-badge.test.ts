import { describe, expect, it } from 'vitest';
import { onlineBadgeText } from '../src/ui/online-badge';

describe('onlineBadgeText', () => {
  it('shows the player counting from 1, and the ping once known', () => {
    expect(onlineBadgeText({ slot: 0, pingMs: null, waiting: false })).toBe('Online · Player 1');
    expect(onlineBadgeText({ slot: 1, pingMs: 23.6, waiting: false })).toBe('Online · Player 2 · 24 ms');
  });

  it('says the game waits for the server while turns are late', () => {
    expect(onlineBadgeText({ slot: 1, pingMs: 20, waiting: true })).toBe('Waiting for server…');
  });
});
