import { describe, expect, it } from 'vitest';
import type { Language } from '../src/i18n/language';
import { Translator } from '../src/i18n/translator';

describe('Translator', () => {
  it('starts with the given language and its messages', () => {
    const translator = new Translator('pl');
    expect(translator.language).toBe('pl');
    expect(translator.messages.menu.title).toBe('Wojownicy');
  });

  it('tells listeners about a change once, and not when the language stays', () => {
    const translator = new Translator('en');
    const seen: Language[] = [];
    const stop = translator.onChange((language) => seen.push(language));
    translator.setLanguage('pl');
    translator.setLanguage('pl');
    stop();
    translator.setLanguage('en');
    expect(seen).toEqual(['pl']);
    expect(translator.messages.menu.title).toBe('Warriors and Cavalry');
  });
});
