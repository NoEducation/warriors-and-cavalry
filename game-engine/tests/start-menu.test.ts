import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Language } from '../src/i18n/language';
import { EN, PL } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import { type MenuEntry, StartMenu } from '../src/ui/start-menu';

/** Just enough of an HTML element for the start menu; every one made is kept in `made`. */
class FakeElement extends EventTarget {
  public textContent: string | null = '';
  public className = '';
  public type = '';
  public name = '';
  public value = '';
  public checked = false;
  private isDisabled = false;
  public hidden = true;
  public inputMode = '';
  public autocomplete = '';
  public spellcheck = true;
  public readonly dataset: Record<string, string> = {};
  public readonly children: FakeElement[] = [];
  public readonly classList = { add: (): void => {}, toggle: (): void => {} };
  public focused = false;

  /** Like a browser, a control that becomes disabled loses the keyboard focus. */
  public get disabled(): boolean {
    return this.isDisabled;
  }
  public set disabled(value: boolean) {
    this.isDisabled = value;
    if (value) this.focused = false;
  }

  public constructor(public readonly tagName: string) {
    super();
  }

  public appendChild<T>(child: T): T {
    this.children.push(child as FakeElement);
    return child;
  }

  public innerHTML = '';
  public title = '';
  public readonly attributes: Record<string, string> = {};

  public replaceChildren(): void {}
  public focus(): void {
    this.focused = true;
  }
  public select(): void {}
  public setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }
}

let made: FakeElement[] = [];
const all = (tag: string): FakeElement[] => made.filter((e) => e.tagName === tag);
const radio = (name: string, value: string): FakeElement => {
  const found = all('input').find((e) => e.type === 'radio' && e.name === name && e.value === value);
  if (!found) throw new Error(`no ${name} radio ${value}`);
  return found;
};
const entry = (value: string): FakeElement => {
  const found = all('button').find((e) => e.name === 'type' && e.value === value);
  if (!found) throw new Error(`no entry ${value}`);
  return found;
};
const seedField = (): FakeElement => all('input').find((e) => e.inputMode === 'numeric')!;
const dice = (): FakeElement => all('button').find((e) => e.name !== 'type')!;

type Type = 'raiders' | 'computer' | 'online';
const ENTRIES: readonly MenuEntry<Type>[] = [
  { value: 'computer', label: (m) => m.menu.entries.computer, icon: 'play', primary: true },
  { value: 'raiders', label: (m) => m.menu.entries.raiders, icon: 'swords', primary: false },
  { value: 'online', label: (m) => m.menu.entries.online, icon: 'globe', primary: false },
];

interface Built {
  readonly start: StartMenu<Type>;
  readonly root: FakeElement;
  readonly started: [number, Type][];
  readonly chosen: Language[];
  readonly sounds: { muted: boolean; music: number; effects: number }[];
}

function menu(translator: Translator, focused: Type = 'computer'): Built {
  const root = new FakeElement('div');
  const started: [number, Type][] = [];
  const chosen: Language[] = [];
  const sounds: { muted: boolean; music: number; effects: number }[] = [];
  const start = new StartMenu<Type>(root as unknown as HTMLElement, {
    initialSeed: 7,
    parseSeed: (text) => (/^\d+$/.test(text) ? Number(text) : null),
    randomSeed: () => 99,
    entries: ENTRIES,
    focused,
    onStart: (seed, type) => started.push([seed, type]),
    texts: translator.scope(),
    language: { current: translator.language, choose: (language) => chosen.push(language) },
    playerName: (m) => m.lobby.defaultPlayer,
    sound: { current: { muted: false, music: 0.5, effects: 0.8 }, change: (settings) => sounds.push({ ...settings }) },
  });
  return { start, root, started, chosen, sounds };
}

function submit(by: FakeElement | null): void {
  const form = all('form')[0];
  const event = new Event('submit', { cancelable: true });
  Object.defineProperty(event, 'submitter', { value: by });
  form.dispatchEvent(event);
}

describe('StartMenu', () => {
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

  it('has a sound control whose mute switch and sliders report the new settings', () => {
    const { sounds } = menu(new Translator('pl'));
    const button = all('button').find((e) => e.className === 'sound-button')!;
    const panel = all('div').find((e) => e.className === 'sound-panel')!;
    expect(button.attributes['aria-label']).toBe(PL.menu.sound.button);
    expect(panel.hidden).toBe(true);
    button.dispatchEvent(new Event('click'));
    expect(panel.hidden).toBe(false);
    const inputs = all('input');
    const mute = inputs.find((e) => e.type === 'checkbox')!;
    const [music, effects] = inputs.filter((e) => e.type === 'range');
    expect([music.value, effects.value]).toEqual(['50', '80']);
    mute.checked = true;
    mute.dispatchEvent(new Event('change'));
    music.value = '20';
    music.dispatchEvent(new Event('input'));
    expect(sounds).toEqual([
      { muted: true, music: 0.5, effects: 0.8 },
      { muted: true, music: 0.2, effects: 0.8 },
    ]);
  });

  it('pressing an entry starts its game type with the typed seed', () => {
    const { started, root } = menu(new Translator('en'));
    seedField().value = '42';
    submit(entry('computer'));
    expect(started).toEqual([[42, 'computer']]);
    expect(root.hidden).toBe(true);
  });

  it('an invalid seed starts nothing and shows the hint until the field is edited', () => {
    const { started } = menu(new Translator('en'));
    seedField().value = 'abc';
    submit(entry('raiders'));
    expect(started).toEqual([]);
    const hint = all('div').find((e) => e.className === 'hint')!;
    expect(hint.textContent).toBe(EN.menu.seedHint);
    seedField().dispatchEvent(new Event('input'));
    expect(hint.textContent).toBe('');
  });

  it('a disabled entry cannot be started, and Enter starts the first enabled one instead', () => {
    const { start, started } = menu(new Translator('en'), 'online');
    start.setChoiceEnabled('online', false);
    expect(entry('online').disabled).toBe(true);
    submit(null);
    expect(started).toEqual([[7, 'computer']]);
  });

  it('Enter in the seed field starts the focused entry', () => {
    const { started } = menu(new Translator('en'), 'raiders');
    submit(null);
    expect(started).toEqual([[7, 'raiders']]);
  });

  it('Enter in the seed field starts the focused entry, not the first button', () => {
    const { started } = menu(new Translator('en'), 'raiders');
    const enter = new Event('keydown', { cancelable: true });
    Object.defineProperty(enter, 'key', { value: 'Enter' });
    seedField().dispatchEvent(enter);
    expect(started).toEqual([[7, 'raiders']]);
    expect(enter.defaultPrevented).toBe(true);
  });

  it('the focused entry gets the focus back when it is enabled again', () => {
    const { start } = menu(new Translator('en'), 'online');
    start.setChoiceEnabled('online', false);
    expect(entry('online').focused).toBe(false);
    start.setChoiceEnabled('online', true);
    expect(entry('online').focused).toBe(true);
  });

  it('the dice rolls a new seed', () => {
    menu(new Translator('en'));
    dice().dispatchEvent(new Event('click'));
    expect(seedField().value).toBe('99');
  });

  it('the focused entry has the keyboard focus', () => {
    menu(new Translator('en'), 'online');
    expect(entry('online').focused).toBe(true);
  });

  it('every zone follows the language, keeping what the player typed', () => {
    const translator = new Translator('en');
    const { start } = menu(translator);
    seedField().value = '123';
    start.setServerStatus((m) => m.menu.server.checking, 'checking');
    const count = made.length;

    translator.setLanguage('pl');

    const texts = made.map((e) => e.textContent);
    for (const label of Object.values(PL.menu.entries)) expect(texts).toContain(label);
    expect(texts).toContain(PL.menu.chronicle.title);
    expect(texts).toContain(PL.lobby.defaultPlayer);
    expect(texts).toContain(PL.menu.guest);
    expect(texts).toContain(PL.menu.server.checking);
    expect(dice().attributes['aria-label']).toBe(PL.menu.rollSeed);
    expect(seedField().value).toBe('123');
    expect(made.length).toBe(count);
  });

  it('names the languages in themselves, checks the current one and chooses from its switch', () => {
    const { chosen } = menu(new Translator('en'));
    expect(radio('language', 'en').checked).toBe(true);
    expect(made.filter((e) => e.textContent === 'English' || e.textContent === 'Polski')).toHaveLength(2);
    const polski = radio('language', 'pl');
    polski.checked = true;
    polski.dispatchEvent(new Event('change'));
    expect(chosen).toEqual(['pl']);
  });
});
