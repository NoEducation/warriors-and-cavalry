import { describe, expect, it } from 'vitest';
import { VariantPicker } from '../src/audio/variant-picker';

/** A bank holding only `urls`, each buffer named by its file. */
const bankOf = (...urls: string[]): { buffer: (url: string) => AudioBuffer | null } => {
  const buffers = new Map(urls.map((url) => [url, { url } as unknown as AudioBuffer]));
  return { buffer: (url) => buffers.get(url) ?? null };
};

describe('VariantPicker', () => {
  it('never plays the same recording twice in a row while another is ready', () => {
    const urls = ['a', 'b', 'c'];
    const picker = new VariantPicker(bankOf(...urls));
    let last: AudioBuffer | null = null;
    for (let i = 0; i < 50; i++) {
      const next = picker.pick(urls, () => (i * 0.37) % 1);
      expect(next).not.toBeNull();
      expect(next).not.toBe(last);
      last = next;
    }
  });

  it('repeats the only one ready, and picks nothing when none is', () => {
    const urls = ['a', 'b'];
    const picker = new VariantPicker(bankOf('b'));
    expect(picker.pick(urls, () => 0)).toBe(picker.pick(urls, () => 0.99));
    expect(new VariantPicker(bankOf()).pick(urls, () => 0)).toBeNull();
  });
});
