import { describe, expect, it } from 'vitest';
import { AUDIO_CONFIG } from '../src/audio/audio-config';
import { musicMood } from '../src/audio/music-mood';

const calm = { inMatch: true, raidersAlive: 0, secondsSinceHomeStrike: Infinity };

describe('musicMood', () => {
  it('plays the menu music outside a match, whatever else holds', () => {
    expect(musicMood({ ...calm, inMatch: false, raidersAlive: 3 })).toBe('menu');
  });

  it('plays battle music while raiders are alive', () => {
    expect(musicMood({ ...calm, raidersAlive: 1 })).toBe('battle');
  });

  it('holds the battle music for a while after the home side struck, then returns to peace', () => {
    expect(musicMood({ ...calm, secondsSinceHomeStrike: AUDIO_CONFIG.battleHoldSeconds - 1 })).toBe('battle');
    expect(musicMood({ ...calm, secondsSinceHomeStrike: AUDIO_CONFIG.battleHoldSeconds + 1 })).toBe('peace');
  });
});
