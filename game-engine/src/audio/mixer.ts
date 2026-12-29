// Plays sounds through one Web Audio graph: a master gain feeding the music, effects and ambience buses. Each effect
// is brought to its cue's loudness, placed for the listener, varied a little and kept within the budget.
import { AUDIO_CONFIG } from './audio-config';
import type { AudioSettingsValue } from './audio-settings';
import { decibels, gainToReach } from './loudness';
import type { SoundBank } from './sound-bank';
import { SoundBudget } from './sound-budget';
import { SOUND_CHARACTER, VOICE_LOUDNESS } from './sound-character';
import type { SoundEvent } from './sound-event';
import { SFX_FILES } from './sound-files';
import { type Listener, placeSound } from './sound-math';
import { VariantPicker } from './variant-picker';

/** Below this a sound is not worth starting. */
const AUDIBLE = 0.02;

/** How one sound is played. */
interface Play {
  readonly gain: number;
  readonly pan: number;
  readonly cutoffHz: number;
  readonly pitchJitter: number;
  /** Seconds from now. */
  readonly delay: number;
}

/** A budgeted sound playing now. */
interface Started {
  readonly source: AudioBufferSourceNode;
  readonly level: GainNode;
}

export class Mixer {
  /** Music plays into this. */
  public readonly music: GainNode;
  /** Effects and voices play into this. */
  public readonly effects: GainNode;
  /** The ambience bed plays into this. */
  public readonly ambience: GainNode;
  private readonly master: GainNode;
  private readonly budget = new SoundBudget();
  private readonly started = new Map<number, Started>();
  private readonly picker: VariantPicker;

  /** Builds the buses on `context`, playing buffers from `bank`. */
  public constructor(
    private readonly context: AudioContext,
    bank: SoundBank,
  ) {
    this.picker = new VariantPicker(bank);
    this.master = context.createGain();
    this.master.connect(context.destination);
    this.music = this.bus();
    this.effects = this.bus();
    this.ambience = this.bus();
  }

  /** Plays `event` placed for `listener`, unless it is out of earshot, not decoded yet or over the budget. */
  public play(event: SoundEvent, listener: Listener): void {
    const { gain, pan, cutoffHz } = placeSound(event.at, listener);
    if (gain < AUDIBLE) return;
    const buffer = this.picker.pick(SFX_FILES[event.cue], Math.random);
    if (!buffer) return;
    const admission = this.budget.admit(event.cue, gain);
    if (!admission.ok) return;
    if (admission.evict !== null) this.stop(admission.evict);
    const { loudness, softer, pitchJitter, lateSeconds } = SOUND_CHARACTER[event.cue];
    this.start(admission.id, buffer, {
      gain: gain * gainToReach(buffer, loudness - Math.random() * softer),
      pan,
      cutoffHz,
      pitchJitter,
      delay: event.delaySeconds + Math.random() * lateSeconds,
    });
  }

  /** Plays one of `urls` close by and centred (a voice), when one is decoded. */
  public playVoice(urls: readonly string[]): void {
    const buffer = this.picker.pick(urls, Math.random);
    if (!buffer) return;
    const { nearHz: cutoffHz, voicePitchJitter: pitchJitter } = AUDIO_CONFIG;
    this.start(0, buffer, { gain: gainToReach(buffer, VOICE_LOUDNESS), pan: 0, cutoffHz, pitchJitter, delay: 0 });
  }

  /** Applies the player's settings to the buses at once. */
  public setVolumes(settings: AudioSettingsValue): void {
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(settings.muted ? 0 : 1, now, 0.05);
    this.music.gain.setTargetAtTime(settings.music, now, 0.05);
    this.effects.gain.setTargetAtTime(settings.effects, now, 0.05);
    this.ambience.gain.setTargetAtTime(settings.effects * AUDIO_CONFIG.ambienceGain, now, 0.05);
  }

  private bus(): GainNode {
    const gain = this.context.createGain();
    gain.connect(this.master);
    return gain;
  }

  /** Starts `buffer` as sound `id` (0: outside the budget), played as `play` says. */
  private start(id: number, buffer: AudioBuffer, play: Play): void {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * play.pitchJitter;
    const air = this.context.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = play.cutoffHz;
    air.Q.value = -3; // No bump at the cutoff.
    const level = this.context.createGain();
    level.gain.value = play.gain;
    const panner = this.context.createStereoPanner();
    panner.pan.value = play.pan;
    source.connect(air).connect(level).connect(panner).connect(this.effects);
    source.onended = (): void => {
      for (const node of [source, air, level, panner]) node.disconnect();
      if (id === 0) return;
      this.started.delete(id);
      this.budget.end(id);
    };
    if (id !== 0) this.started.set(id, { source, level });
    source.start(this.context.currentTime + play.delay);
  }

  /** Fades sound `id` out quickly, making room for a louder one. */
  private stop(id: number): void {
    const sound = this.started.get(id);
    if (!sound) return;
    const now = this.context.currentTime;
    sound.level.gain.setTargetAtTime(0, now, AUDIO_CONFIG.cutSeconds / 4);
    sound.source.stop(now + AUDIO_CONFIG.cutSeconds);
    this.started.delete(id);
  }
}
