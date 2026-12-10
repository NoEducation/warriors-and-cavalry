import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';

describe('TextScope', () => {
  it('sets bound text now and again after a change', () => {
    const translator = new Translator('en');
    const el = { textContent: '' as string | null };
    translator.scope().bind(el, (m) => m.menu.title);
    expect(el.textContent).toBe('Warriors and Cavalry');
    translator.setLanguage('pl');
    expect(el.textContent).toBe('Wojownicy');
  });

  it('replaces an earlier binding of the same element', () => {
    const translator = new Translator('en');
    const texts = translator.scope();
    const el = { textContent: '' as string | null };
    texts.bind(el, (m) => m.menu.title);
    texts.bind(el, (m) => m.menu.tagline);
    translator.setLanguage('pl');
    expect(el.textContent).toBe(PL.menu.tagline);
  });

  it('sets attributes', () => {
    const translator = new Translator('en');
    const set: [string, string][] = [];
    translator.scope().bindAttribute({ setAttribute: (n, v) => set.push([n, v]) }, 'title', (m) => m.menu.random);
    translator.setLanguage('pl');
    expect(set).toEqual([['title', EN.menu.random], ['title', PL.menu.random]]);
  });

  it('stops rewriting after dispose', () => {
    const translator = new Translator('en');
    const texts = translator.scope();
    const el = { textContent: '' as string | null };
    texts.bind(el, (m) => m.menu.title);
    texts.dispose();
    translator.setLanguage('pl');
    expect(el.textContent).toBe('Warriors and Cavalry');
  });

  it('leaves text that has not changed alone', () => {
    const translator = new Translator('en');
    let writes = 0;
    let text: string | null = '';
    const el = {
      get textContent(): string | null {
        return text;
      },
      set textContent(value: string | null) {
        writes += 1;
        text = value;
      },
    };
    const texts = translator.scope();
    texts.bind(el, (m) => m.menu.title);
    texts.bind(el, (m) => m.menu.title);
    expect(writes).toBe(1);
  });

  it('reads the current messages', () => {
    const translator = new Translator('en');
    const texts = translator.scope();
    translator.setLanguage('pl');
    expect(texts.messages).toBe(PL);
  });
});
