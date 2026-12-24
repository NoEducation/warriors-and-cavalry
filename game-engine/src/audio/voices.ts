// What soldiers say when selected and ordered: a spoken line in the player's language when there is one, else a
// wordless one; one voice at a time, with a pause after each.
import type { Language } from '../i18n/language';
import { UnitKind } from '../sim/unit-kind';
import { AUDIO_CONFIG } from './audio-config';
import type { VoiceCue } from './sound-cue';
import { VOICE_FILES, type VoicedKind } from './sound-files';

/** Spoken lines per language, kind and cue; none recorded yet. Add files here to give soldiers words. */
const SPOKEN_LINES: Partial<Record<Language, Readonly<Record<VoicedKind, Readonly<Record<VoiceCue, readonly string[]>>>>>> = {};

/** The voice set of each unit kind. */
const VOICED: Readonly<Record<UnitKind, VoicedKind>> = Object.freeze({
  [UnitKind.Spearman]: 'spearman',
  [UnitKind.Archer]: 'archer',
  [UnitKind.Catapult]: 'spearman',
  [UnitKind.BatteringRam]: 'spearman',
  [UnitKind.Berserker]: 'spearman', [UnitKind.Knight]: 'spearman',
  [UnitKind.Crossbowman]: 'archer', [UnitKind.MountedKnight]: 'spearman',
  [UnitKind.LightCavalry]: 'spearman',
});

export class Voices {
  private lastSpoke = -Infinity;

  /** Voices that play a line's files with `play` and read the time in seconds from `now`. */
  public constructor(
    private readonly play: (urls: readonly string[]) => void,
    private readonly now: () => number,
  ) {}

  /** A soldier of `kind` answers `cue` in `language`, unless a voice spoke less than the cooldown ago. */
  public speak(kind: UnitKind, cue: VoiceCue, language: Language): void {
    const now = this.now();
    if (now - this.lastSpoke < AUDIO_CONFIG.voiceCooldownSeconds) return;
    this.lastSpoke = now;
    const voiced = VOICED[kind];
    this.play(SPOKEN_LINES[language]?.[voiced][cue] ?? VOICE_FILES[voiced][cue]);
  }
}
