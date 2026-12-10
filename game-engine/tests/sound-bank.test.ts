import { describe, expect, it } from '@effect/vitest';
import * as Effect from 'effect/Effect';
import { type BytesSource, type Decoder, SoundBank } from '../src/audio/sound-bank';

/** Stands in for the browser's AudioContext, which Node lacks: decodes bytes to a fake buffer named by its length. */
const decoder: Decoder = {
  decodeAudioData: (bytes: ArrayBuffer): Promise<AudioBuffer> => Promise.resolve({ duration: bytes.byteLength } as AudioBuffer),
};

/** Serves `/ok-N.ogg` as N bytes and fails every other URL, as a missing file would. */
const bytes: BytesSource = (url) => {
  const match = /ok-(\d+)/.exec(url);
  return match ? Effect.succeed(new ArrayBuffer(Number(match[1]))) : Effect.fail(new Error(`404 ${url}`));
};

describe('SoundBank', () => {
  it('picks nothing while no file is decoded', () => {
    const bank = new SoundBank(decoder, bytes);
    expect(bank.pick(['/ok-1.ogg'], () => 0)).toBeNull();
  });

  it.effect('skips a file that fails to load and picks among the decoded ones, never failing itself', () =>
    Effect.gen(function* () {
      const bank = new SoundBank(decoder, bytes);
      yield* bank.load(['/ok-3.ogg', '/missing.ogg', '/ok-5.ogg']);
      expect(bank.buffer('/missing.ogg')).toBeNull();
      expect(bank.pick(['/missing.ogg'], () => 0)).toBeNull();
      expect(bank.pick(['/ok-3.ogg', '/missing.ogg', '/ok-5.ogg'], () => 0)?.duration).toBe(3);
      expect(bank.pick(['/ok-3.ogg', '/missing.ogg', '/ok-5.ogg'], () => 0.99)?.duration).toBe(5);
    }),
  );
});
