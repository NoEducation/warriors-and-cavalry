// The outdoor bed (wind, birds) looped quietly under everything while a world is shown. At night a filter takes the birds
// and leaves the wind.
import { AUDIO_CONFIG } from './audio-config';
import type { SoundBank } from './sound-bank';
import { AMBIENCE_FILE } from './sound-files';

export class Ambience {
  private source: AudioBufferSourceNode | null = null;
  private readonly hush: BiquadFilterNode;

  /** A silent bed playing `bank`'s ambience file into `bus` on `context` once started. */
  public constructor(
    private readonly context: AudioContext,
    private readonly bank: SoundBank,
    bus: GainNode,
  ) {
    this.hush = context.createBiquadFilter();
    this.hush.type = 'lowpass';
    this.hush.frequency.value = AUDIO_CONFIG.ambienceDayHz;
    this.hush.connect(bus);
  }

  /** True while the bed plays. */
  public get playing(): boolean {
    return this.source !== null;
  }

  /** Starts the loop if it is not playing and its file is decoded; call every frame of a match until it plays. */
  public start(): void {
    if (this.source) return;
    const buffer = this.bank.buffer(AMBIENCE_FILE);
    if (!buffer) return;
    this.source = this.context.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.connect(this.hush);
    this.source.start();
  }

  /** Fits the bed to how dark it is: 0 by day, 1 at night. Call every frame of a match. */
  public setDarkness(darkness: number): void {
    const { ambienceDayHz: day, ambienceNightHz: night } = AUDIO_CONFIG;
    this.hush.frequency.setTargetAtTime(day * (night / day) ** darkness, this.context.currentTime, 0.3);
  }

  /** Stops the loop (back to the menu). */
  public stop(): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = null;
  }
}
