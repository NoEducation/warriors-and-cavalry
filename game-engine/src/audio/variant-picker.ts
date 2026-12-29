// Picks which recording of a sound to play: at random, but never the one just played while another is ready.
import type { SoundBank } from './sound-bank';

export class VariantPicker {
  /** The file last picked from each list. */
  private readonly last = new Map<readonly string[], string>();

  /** Picks among the files `bank` has decoded. */
  public constructor(private readonly bank: Pick<SoundBank, 'buffer'>) {}

  /** One of the decoded among `urls`, chosen by `random` (0..1); null when none is decoded. Call once per play. */
  public pick(urls: readonly string[], random: () => number): AudioBuffer | null {
    const ready = urls.filter((url) => this.bank.buffer(url) !== null);
    const fresh = ready.length > 1 ? ready.filter((url) => url !== this.last.get(urls)) : ready;
    if (fresh.length === 0) return null;
    const url = fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
    this.last.set(urls, url);
    return this.bank.buffer(url);
  }
}
