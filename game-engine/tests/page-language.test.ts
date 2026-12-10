import { describe, expect, it } from 'vitest';
import { followPageLanguage, pageStorage, savedLanguage } from '../src/game/page-language';
import { Translator } from '../src/i18n/translator';

describe('followPageLanguage', () => {
  it('sets lang and title at once, then follows and saves every change', () => {
    const saved: string[] = [];
    const page = { root: { lang: '' }, title: '', storage: { setItem: (k: string, v: string): void => void saved.push(`${k}=${v}`) } };
    const translator = new Translator('en');
    followPageLanguage(translator, page);
    expect([page.root.lang, page.title, saved]).toEqual(['en', 'Warriors and Cavalry', []]);
    translator.setLanguage('pl');
    expect([page.root.lang, page.title, saved]).toEqual(['pl', 'Wojownicy', ['wac.language=pl']]);
  });

  it('keeps going when the browser refuses to save', () => {
    const page = { root: { lang: '' }, title: '', storage: { setItem: (): void => { throw new Error('quota'); } } };
    const translator = new Translator('en');
    followPageLanguage(translator, page);
    translator.setLanguage('pl');
    expect(page.root.lang).toBe('pl');
  });
});

describe('savedLanguage', () => {
  it('reads the saved choice, or null when the browser refuses', () => {
    expect(savedLanguage({ getItem: (key: string) => (key === 'wac.language' ? 'pl' : null) })).toBe('pl');
    expect(savedLanguage({ getItem: (): string | null => { throw new Error('denied'); } })).toBeNull();
  });
});

describe('pageStorage', () => {
  it('is null when the browser blocks site data, so the game still starts', () => {
    const blocked = (): Storage => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    expect(pageStorage(blocked)).toBeNull();
    expect(savedLanguage(null)).toBeNull();
    const translator = new Translator('en');
    const page = { root: { lang: '' }, title: '', storage: null };
    followPageLanguage(translator, page);
    translator.setLanguage('pl');
    expect(page.root.lang).toBe('pl');
  });
});
