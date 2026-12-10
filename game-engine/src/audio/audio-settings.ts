// The player's sound settings: mute, music and effects volume, kept in the browser between visits like the language.
import { AUDIO_CONFIG } from './audio-config';

/** Sound settings; volumes 0..1. Voices and ambience follow the effects volume. */
export interface AudioSettingsValue {
  readonly muted: boolean;
  readonly music: number;
  readonly effects: number;
}

/** The `localStorage` key that remembers the settings. */
export const AUDIO_SETTINGS_KEY = 'wac.sound';

/**
 * The saved settings in `storage` (null when the browser blocks site data), each missing, malformed or unreadable
 * value replaced by its default and volumes kept within 0..1. Call at start-up.
 */
export function loadAudioSettings(storage: Pick<Storage, 'getItem'> | null): AudioSettingsValue {
  let saved: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(AUDIO_SETTINGS_KEY) ?? '{}');
    if (parsed && typeof parsed === 'object') saved = parsed as Record<string, unknown>;
  } catch {
    // Unreadable or malformed: the defaults.
  }
  return {
    muted: typeof saved.muted === 'boolean' ? saved.muted : false,
    music: volume(saved.music, AUDIO_CONFIG.defaultMusic),
    effects: volume(saved.effects, AUDIO_CONFIG.defaultEffects),
  };
}

/** Remembers `value` in `storage`; does nothing when the browser blocks it. Call on every change. */
export function saveAudioSettings(storage: Pick<Storage, 'setItem'> | null, value: AudioSettingsValue): void {
  try {
    storage?.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(value));
  } catch {
    // Blocked: the settings last for this visit only.
  }
}

/** `value` as a volume within 0..1, or `fallback` when it is not a number. */
function volume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
}
