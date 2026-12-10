import { describe, expect, it } from 'vitest';
import { AUDIO_CONFIG } from '../src/audio/audio-config';
import { VoiceCue } from '../src/audio/sound-cue';
import { VOICE_FILES } from '../src/audio/sound-files';
import { Voices } from '../src/audio/voices';
import { Language } from '../src/i18n/language';
import { UnitKind } from '../src/sim/unit-kind';

/** Voices with a hand-moved clock, recording what was played. */
function voices(): { voices: Voices; played: (readonly string[])[]; clock: { now: number } } {
  const played: (readonly string[])[] = [];
  const clock = { now: 0 };
  return { voices: new Voices((urls) => played.push(urls), () => clock.now), played, clock };
}

describe('Voices', () => {
  it('says one line, then nothing more until the cooldown is over', () => {
    const v = voices();
    v.voices.speak(UnitKind.Archer, VoiceCue.Select, Language.En);
    v.clock.now = AUDIO_CONFIG.voiceCooldownSeconds / 2;
    v.voices.speak(UnitKind.Archer, VoiceCue.Attack, Language.En);
    expect(v.played).toHaveLength(1);
    v.clock.now = AUDIO_CONFIG.voiceCooldownSeconds + 0.01;
    v.voices.speak(UnitKind.Archer, VoiceCue.Attack, Language.En);
    expect(v.played).toHaveLength(2);
  });

  it('falls back to the wordless lines of the kind and cue when the language has no spoken lines', () => {
    const v = voices();
    v.voices.speak(UnitKind.Spearman, VoiceCue.Move, Language.Pl);
    expect(v.played).toEqual([VOICE_FILES.spearman.move]);
  });
});
