// The outdoor bed (wind, birds) looped quietly under everything while a world is shown.
import type { SoundBank } from './sound-bank';
import { AMBIENCE_FILE } from './sound-files';

export class Ambience {
  private source: AudioBufferSourceNode | null = null;

  /** A silent bed playing `bank`'s ambience file into `bus` on `context` once started. */
  public constructor(
    private readonly context: AudioContext,
    private readonly bank: SoundBank,
    private readonly bus: GainNode,
  ) {}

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
    this.source.connect(this.bus);
    this.source.start();
  }

  /** Stops the loop (back to the menu). */
  public stop(): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = null;
  }
}
