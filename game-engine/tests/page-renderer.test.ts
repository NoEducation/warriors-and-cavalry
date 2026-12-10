import { describe, expect, it } from 'vitest';
import { PageRenderer } from '../src/game/page-renderer';
import type { PixelRenderer } from '../src/render/pixel-renderer';

describe('PageRenderer', () => {
  it('returns the same renderer on every call', () => {
    let made = 0;
    const stand = {} as PixelRenderer;
    const page = new PageRenderer(() => {
      made++;
      return stand;
    });
    expect(page.get()).toBe(stand);
    expect(page.get()).toBe(stand);
    expect(made).toBe(1);
  });

  it('throws the creation error on every call', () => {
    let tries = 0;
    const page = new PageRenderer(() => {
      tries++;
      throw new Error('no webgl');
    });
    expect(() => page.get()).toThrow('no webgl');
    expect(() => page.get()).toThrow('no webgl');
    expect(tries).toBe(1);
  });
});
