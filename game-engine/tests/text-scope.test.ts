import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { TextScope } from '../src/i18n/text-scope';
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
    texts.bind(el, (m) => m.menu.seedHint);
    translator.setLanguage('pl');
    expect(el.textContent).toBe(PL.menu.seedHint);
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
  it('forgets an unbound element and keeps the others', () => {
    const translator = new Translator('en');
    const texts = translator.scope();
    const gone = { textContent: '' as string | null };
    const kept = { textContent: '' as string | null };
    texts.bind(gone, (m) => m.menu.title);
    texts.bind(kept, (m) => m.menu.title);
    texts.unbind(gone);
    translator.setLanguage('pl');
    expect(gone.textContent).toBe('Warriors and Cavalry');
    expect(kept.textContent).toBe('Wojownicy');
  });

  it('stays disposed: a binding after dispose neither writes nor listens', () => {
    let listeners = 0;
    const source = { messages: EN, onChange: (): (() => void) => (listeners++, () => listeners--) };
    const texts = new TextScope(source);
    texts.bind({ textContent: '' }, (m) => m.menu.title);
    texts.dispose();
    const late = { textContent: '' as string | null };
    texts.bind(late, (m) => m.menu.title);
    texts.bindAttribute({ setAttribute: () => { throw new Error('written after dispose'); } }, 'title', (m) => m.menu.random);
    expect(late.textContent).toBe('');
    expect(listeners).toBe(0);
  });
});
