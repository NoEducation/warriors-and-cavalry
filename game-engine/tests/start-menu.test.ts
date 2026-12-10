import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Language } from '../src/i18n/language';
import { PL } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import { StartMenu } from '../src/ui/start-menu';

/** Just enough of an HTML element for the start menu; every one made is kept in `made`. */
class FakeElement extends EventTarget {
  public textContent: string | null = '';
  public className = '';
  public type = '';
  public name = '';
  public value = '';
  public checked = false;
  public disabled = false;
  public hidden = true;
  public inputMode = '';
  public autocomplete = '';
  public spellcheck = true;
  public readonly dataset: Record<string, string> = {};
  public readonly children: FakeElement[] = [];
  public readonly classList = { add: (): void => {}, toggle: (): void => {} };
  public focused = false;

  public constructor(public readonly tagName: string) {
    super();
  }

  public appendChild<T>(child: T): T {
    this.children.push(child as FakeElement);
    return child;
  }

  public replaceChildren(): void {}
  public focus(): void {
    this.focused = true;
  }
  public select(): void {}
  public setAttribute(): void {}
}

let made: FakeElement[] = [];
const all = (tag: string): FakeElement[] => made.filter((e) => e.tagName === tag);
const radio = (name: string, value: string): FakeElement => {
  const found = all('input').find((e) => e.type === 'radio' && e.name === name && e.value === value);
  if (!found) throw new Error(`no ${name} radio ${value}`);
  return found;
};

function menu(translator: Translator, chosen: Language[] = []): StartMenu<'raiders' | 'computer' | 'online'> {
  return new StartMenu(new FakeElement('div') as unknown as HTMLElement, {
    initialSeed: 7,
    parseSeed: (text) => Number(text),
    randomSeed: () => 1,
    gameTypes: (['raiders', 'computer', 'online'] as const).map((value) => ({
      value,
      label: (m) => m.menu.gameTypes[value].label,
      description: (m) => m.menu.gameTypes[value].description,
    })),
    initialGameType: 'raiders',
    onStart: () => {},
    texts: translator.scope(),
    language: { current: translator.language, choose: (language) => chosen.push(language) },
  });
}

describe('StartMenu languages', () => {
  beforeEach(() => {
    made = [];
    vi.stubGlobal('document', {
      createElement: (tag: string): FakeElement => {
        const element = new FakeElement(tag);
        made.push(element);
        return element;
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rewrites its text when the language changes, keeping what the player typed and chose', () => {
    const translator = new Translator('en');
    const start = menu(translator);
    const seed = all('input').find((e) => e.inputMode === 'numeric')!;
    seed.value = '123';
    const computer = radio('game-type', 'computer');
    computer.checked = true;
    computer.dispatchEvent(new Event('change'));
    start.setChoiceEnabled('online', false);
    start.setServerStatus((m) => m.menu.server.checking, 'checking');
    const count = made.length;

    translator.setLanguage('pl');

    expect(all('h1')[0].textContent).toBe('Wojownicy');
    expect(all('legend').map((e) => e.textContent)).toEqual([PL.menu.opponent, PL.menu.language]);
    expect(made.some((e) => e.textContent === PL.menu.gameTypes.computer.description)).toBe(true);
    expect(made.some((e) => e.textContent === PL.menu.server.checking)).toBe(true);
    expect(seed.value).toBe('123');
    expect(computer.checked).toBe(true);
    expect(radio('game-type', 'online').disabled).toBe(true);
    expect(made.length).toBe(count);
  });

  it('names the languages in themselves, checks the current one and chooses from its switch', () => {
    const chosen: Language[] = [];
    menu(new Translator('en'), chosen);
    expect(radio('language', 'en').checked).toBe(true);
    expect(made.filter((e) => e.textContent === 'English' || e.textContent === 'Polski')).toHaveLength(2);
    const polski = radio('language', 'pl');
    polski.checked = true;
    polski.dispatchEvent(new Event('change'));
    expect(chosen).toEqual(['pl']);
  });
});
