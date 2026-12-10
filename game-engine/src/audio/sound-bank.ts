// The decoded sound files, by URL: loaded in the background once sound is unlocked, and picked from at random so
// repeats vary. A file that fails to load or decode is logged and left out; its cue plays its other variants.
import * as Effect from 'effect/Effect';

/** What decoding needs of an `AudioContext`. */
export type Decoder = Pick<BaseAudioContext, 'decodeAudioData'>;

/** Fetches a file's bytes; the browser's `fetch` by default. */
export type BytesSource = (url: string) => Effect.Effect<ArrayBuffer, unknown>;

/** Reads `url` with the browser's `fetch`, failing on an HTTP error. */
const fetchBytes: BytesSource = (url) =>
  Effect.tryPromise(() => fetch(url)).pipe(
    Effect.flatMap((response) => (response.ok ? Effect.succeed(response) : Effect.fail(new Error(`HTTP ${response.status}`)))),
    Effect.flatMap((response) => Effect.tryPromise(() => response.arrayBuffer())),
  );

export class SoundBank {
  private readonly buffers = new Map<string, AudioBuffer>();

  /** An empty bank decoding with `decoder` (the page's `AudioContext`) the bytes `bytes` gives. */
  public constructor(
    private readonly decoder: Decoder,
    private readonly bytes: BytesSource = fetchBytes,
  ) {}

  /** Loads and decodes every one of `urls` not loaded yet, a few at a time; a failure is logged and skipped. */
  public load(urls: readonly string[]): Effect.Effect<void> {
    const todo = urls.filter((url) => !this.buffers.has(url));
    return Effect.forEach(todo, (url) => this.loadOne(url), { concurrency: 4, discard: true });
  }

  /** The decoded `url`; null until it is decoded, or when it failed. */
  public buffer(url: string): AudioBuffer | null {
    return this.buffers.get(url) ?? null;
  }

  /** One of the decoded among `urls`, chosen by `random` (0..1); null when none is decoded. */
  public pick(urls: readonly string[], random: () => number): AudioBuffer | null {
    const ready = urls.flatMap((url) => this.buffers.get(url) ?? []);
    return ready.length === 0 ? null : ready[Math.min(ready.length - 1, Math.floor(random() * ready.length))];
  }

  private loadOne(url: string): Effect.Effect<void> {
    return this.bytes(url).pipe(
      Effect.flatMap((bytes) => Effect.tryPromise(() => this.decoder.decodeAudioData(bytes))),
      Effect.match({
        onFailure: (error) => console.warn(`Sound ${url} not loaded:`, error),
        onSuccess: (buffer) => void this.buffers.set(url, buffer),
      }),
    );
  }
}
