// Which music fits the moment: the menu's, calm peace, or battle while raiders are about or the player's soldiers fight.
import { AUDIO_CONFIG } from './audio-config';

/** The kinds of music. */
export type MusicMood = 'menu' | 'peace' | 'battle';

/** What the music depends on. */
export interface MoodInput {
  /** True while a match is shown, false on the start menu and in the lobby. */
  readonly inMatch: boolean;
  readonly raidersAlive: number;
  /** Seconds of game time since the player's soldiers last struck; Infinity when they never did. */
  readonly secondsSinceHomeStrike: number;
}

/**
 * The music for `input`: `menu` outside a match; `battle` while raiders are alive or for `battleHoldSeconds` after the
 * player's soldiers struck, so it does not flip back and forth; else `peace`.
 */
export function musicMood(input: MoodInput): MusicMood {
  if (!input.inMatch) return 'menu';
  if (input.raidersAlive > 0 || input.secondsSinceHomeStrike < AUDIO_CONFIG.battleHoldSeconds) return 'battle';
  return 'peace';
}
