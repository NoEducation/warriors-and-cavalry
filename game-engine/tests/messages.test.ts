import { describe, expect, it } from 'vitest';
import { EN, messagesFor, PL } from '../src/i18n/messages';

/** Where `en` and `pl` differ in shape, or hold empty text; `path` names the place. */
function differences(en: unknown, pl: unknown, path: string): string[] {
  if (typeof en === 'string') return typeof pl === 'string' && en !== '' && pl !== '' ? [] : [`${path}: empty or not text`];
  if (typeof en === 'function') {
    return typeof pl === 'function' && pl.length === en.length ? [] : [`${path}: not the same function shape`];
  }
  if (typeof en !== 'object' || en === null || typeof pl !== 'object' || pl === null) return [`${path}: not an object`];
  const enKeys = Object.keys(en).sort();
  const plKeys = Object.keys(pl).sort();
  if (enKeys.join() !== plKeys.join()) return [`${path}: keys ${enKeys.join()} vs ${plKeys.join()}`];
  return enKeys.flatMap((key) =>
    differences((en as Record<string, unknown>)[key], (pl as Record<string, unknown>)[key], `${path}.${key}`),
  );
}

describe('messages', () => {
  it('gives Polish the same shape as English, with no empty text', () => {
    expect(differences(EN, PL, 'm')).toEqual([]);
  });

  it('finds a difference when there is one', () => {
    expect(differences({ a: 'x' }, { a: '' }, 'm')).toEqual(['m.a: empty or not text']);
    expect(differences({ a: (n: number) => `${n}` }, { a: () => '' }, 'm')).toEqual(['m.a: not the same function shape']);
  });

  it('picks the messages of a language', () => {
    expect(messagesFor('en')).toBe(EN);
    expect(messagesFor('pl')).toBe(PL);
  });
});
