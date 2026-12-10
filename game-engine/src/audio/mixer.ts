// Plays sounds through one Web Audio graph: a master gain feeding the music, effects and ambience buses. Each effect
// is placed for the listener (fade and pan), varied in pitch and kept within the budget.
import { AUDIO_CONFIG } from './audio-config';
import type { AudioSettingsValue } from './audio-settings';
import type { SoundBank } from './sound-bank';
import { SoundBudget } from './sound-budget';
import type { SoundEvent } from './sound-event';
import { SFX_FILES } from './sound-files';
import { type Listener, placeSound } from './sound-math';

/** Below this a sound is not worth starting. */
const AUDIBLE = 0.02;

export class Mixer {
  /** Music plays into this. */
  public readonly music: GainNode;
  /** Effects and voices play into this. */
  public readonly effects: GainNode;
  /** The ambience bed plays into this. */
  public readonly ambience: GainNode;
  private readonly master: GainNode;
  private readonly budget = new SoundBudget();
  private readonly sources = new Map<number, AudioBufferSourceNode>();

  /** Builds the buses on `context`, playing buffers from `bank`. */
  public constructor(
    private readonly context: AudioContext,
    private readonly bank: SoundBank,
  ) {
    this.master = context.createGain();
    this.master.connect(context.destination);
    this.music = this.bus();
    this.effects = this.bus();
    this.ambience = this.bus();
  }

  /** Plays `event` placed for `listener`, unless it is out of earshot, not decoded yet or over the budget. */
  public play(event: SoundEvent, listener: Listener): void {
    const { gain, pan } = placeSound(event.at, listener);
    if (gain < AUDIBLE) return;
    const buffer = this.bank.pick(SFX_FILES[event.cue], Math.random);
    if (!buffer) return;
    const admission = this.budget.admit(event.cue, gain);
    if (!admission.ok) return;
    if (admission.evict !== null) this.stop(admission.evict);
    this.start(admission.id, buffer, gain, pan, event.delaySeconds);
  }

  /** Plays one of `urls` full and centred (a voice), when one is decoded. */
  public playVoice(urls: readonly string[]): void {
    const buffer = this.bank.pick(urls, Math.random);
    if (buffer) this.start(0, buffer, 1, 0, 0);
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

  /** Starts `buffer` as sound `id` (0: outside the budget) at `gain` and `pan`, `delay` seconds from now. */
  private start(id: number, buffer: AudioBuffer, gain: number, pan: number, delay: number): void {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * AUDIO_CONFIG.pitchJitter;
    const level = this.context.createGain();
    level.gain.value = gain;
    const panner = this.context.createStereoPanner();
    panner.pan.value = pan;
    source.connect(level).connect(panner).connect(this.effects);
    source.onended = (): void => {
      source.disconnect();
      level.disconnect();
      panner.disconnect();
      if (id === 0) return;
      this.sources.delete(id);
      this.budget.end(id);
    };
    if (id !== 0) this.sources.set(id, source);
    source.start(this.context.currentTime + delay);
  }

  private stop(id: number): void {
    this.sources.get(id)?.stop();
    this.sources.delete(id);
  }
}
