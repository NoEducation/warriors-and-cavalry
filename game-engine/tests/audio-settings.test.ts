import { describe, expect, it } from 'vitest';
import { AUDIO_CONFIG } from '../src/audio/audio-config';
import { AUDIO_SETTINGS_KEY, loadAudioSettings, saveAudioSettings } from '../src/audio/audio-settings';

const DEFAULTS = { muted: false, music: AUDIO_CONFIG.defaultMusic, effects: AUDIO_CONFIG.defaultEffects };

/** A storage stand-in holding one value. */
function storage(value: string | null): Storage {
  const items = new Map<string, string>(value === null ? [] : [[AUDIO_SETTINGS_KEY, value]]);
  return { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) } as Storage;
}

describe('audio settings', () => {
  it('start at the defaults with no storage, nothing saved, or a malformed value', () => {
    expect(loadAudioSettings(null)).toEqual(DEFAULTS);
    expect(loadAudioSettings(storage(null))).toEqual(DEFAULTS);
    expect(loadAudioSettings(storage('{bad'))).toEqual(DEFAULTS);
  });

  it('start at the defaults when the browser blocks storage and reading throws', () => {
    const blocked = { getItem: () => { throw new Error('SecurityError'); } };
    expect(loadAudioSettings(blocked)).toEqual(DEFAULTS);
    expect(() => saveAudioSettings({ setItem: () => { throw new Error('SecurityError'); } }, DEFAULTS)).not.toThrow();
  });

  it('keep volumes within 0..1 and fill what is missing from the defaults', () => {
    expect(loadAudioSettings(storage('{"music": 3, "effects": -1}'))).toEqual({ muted: false, music: 1, effects: 0 });
    expect(loadAudioSettings(storage('{"muted": true}'))).toEqual({ ...DEFAULTS, muted: true });
  });

  it('round-trip through storage', () => {
    const store = storage(null);
    saveAudioSettings(store, { muted: true, music: 0.25, effects: 0.6 });
    expect(loadAudioSettings(store)).toEqual({ muted: true, music: 0.25, effects: 0.6 });
  });
});
