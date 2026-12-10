import { describe, expect, it } from 'vitest';
import { chooseLanguage, LANGUAGE_NAMES, LANGUAGES } from '../src/i18n/language';

describe('chooseLanguage', () => {
  it('keeps a stored choice', () => {
    expect(chooseLanguage('pl', 'en-US')).toBe('pl');
    expect(chooseLanguage('en', 'pl-PL')).toBe('en');
  });

  it('follows the browser when nothing valid is stored', () => {
    expect(chooseLanguage(null, 'pl-PL')).toBe('pl');
    expect(chooseLanguage(null, 'PL')).toBe('pl');
    expect(chooseLanguage('de', 'pl')).toBe('pl');
    expect(chooseLanguage('', 'en-GB')).toBe('en');
  });

  it('falls back to English', () => {
    expect(chooseLanguage(null, 'de-DE')).toBe('en');
    expect(chooseLanguage('garbage', '')).toBe('en');
  });
});

describe('LANGUAGE_NAMES', () => {
  it('names each language in its own language, in menu order', () => {
    expect(LANGUAGES.map((language) => LANGUAGE_NAMES[language])).toEqual(['English', 'Polski']);
  });
});
