import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { menuEntries, type GameType, usualSeats } from '../src/game/game-type';
import type { Language } from '../src/i18n/language';
import { EN, PL } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import type { Level } from '../src/sim/level';
import type { SetupChoice } from '../src/ui/setup-panel';
import { StartMenu } from '../src/ui/start-menu';
import { FakeElement, installFakeDocument, keyEvent } from './fake-dom';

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
const seedField = (): FakeElement => all('input').filter((e) => e.inputMode === 'numeric').at(-1)!;
const dice = (): FakeElement => all('button').find((e) => e.className === 'dice')!;
/** The lobby row `button` is in. */
const lobbyRow = (button: FakeElement): number =>
  all('li').findIndex((row) => row.children.some((part) => part.children.includes(button)));
const panel = (name: string): FakeElement | undefined =>
  all('form').find((e) => e.className.startsWith(name) && !e.removed);
const press = (text: string): void => {
  all('button').findLast((e) => e.textContent === text)!.dispatchEvent(new Event('click'));
};

interface Built {
  readonly start: StartMenu<GameType>;
  readonly root: FakeElement;
  readonly started: [GameType, SetupChoice | null][];
  readonly chosen: Language[];
  readonly sounds: { muted: boolean; music: number; effects: number }[];
}

interface Extra {
  readonly online?: boolean;
  readonly focused?: GameType;
  readonly openSetup?: GameType | null;
  readonly level?: Level;
}

function menu(translator: Translator, extra: Extra = {}): Built {
  const root = new FakeElement('div');
  const started: [GameType, SetupChoice | null][] = [];
  const chosen: Language[] = [];
  const sounds: { muted: boolean; music: number; effects: number }[] = [];
  const start = new StartMenu<GameType>(root as unknown as HTMLElement, {
    initialSeed: 7,
    parseSeed: (text) => (/^\d+$/.test(text) ? Number(text) : null),
    randomSeed: () => 99,
    entries: menuEntries(extra.online ?? true),
    initialLevel: extra.level ?? 'medium',
    seats: (level) => usualSeats('computer', level),
    charts: () => {},
    focused: extra.focused ?? 'computer',
    openSetup: extra.openSetup ?? null,
    onStart: (type, choice) => started.push([type, choice]),
    texts: translator.scope(),
    newScope: () => translator.scope(),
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
    made = installFakeDocument();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('offers only solo games and leaves server status empty without a server', () => {
    menu(new Translator('en'), { online: false });
    expect(all('button').filter((e) => e.name === 'type').map((e) => e.value)).toEqual(['computer', 'raiders', 'peaceful']);
    expect(all('div').find((e) => e.className === 'server-status')?.textContent).toBe('');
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

  it('has no seed line on the main panel', () => {
    menu(new Translator('en'));
    expect(all('label').filter((e) => e.className === 'seed-line' && !e.removed)).toHaveLength(0);
    expect(panel('setup-panel')).toBeUndefined();
  });

  it.each(['computer', 'raiders', 'peaceful'] as const)('opens %s by click when the host blocks form submission', (mode) => {
    const { started } = menu(new Translator('en'), { online: false });
    entry(mode).dispatchEvent(new Event('click'));
    expect(panel('setup-panel')).toBeDefined();
    press(EN.menu.setup.start);
    expect(started).toMatchObject([[mode, { seed: 7, level: 'medium' }]]);
  });

  it('switches modes from the sidebar and keeps edits in a single settings panel', () => {
    const { started } = menu(new Translator('en'), { openSetup: 'computer' });
    expect(entry('computer').attributes['aria-current']).toBe('true');
    seedField().value = '123';
    all('button').find((e) => e.textContent === EN.menu.setup.levels.hard && lobbyRow(e) === 1)!.dispatchEvent(new Event('click'));
    entry('raiders').dispatchEvent(new Event('click'));
    expect(entry('computer').attributes['aria-current']).toBe('false');
    expect(entry('raiders').attributes['aria-current']).toBe('true');
    expect(all('form').filter((e) => !e.removed)).toHaveLength(2);
    press(EN.menu.setup.start);
    expect(started).toEqual([['raiders', { seed: 123, level: 'hard' }]]);
  });

  it('computer opens its setup', () => {
    const { started, root } = menu(new Translator('en'));
    submit(entry('computer'));
    expect(panel('start-panel')!.hidden).toBe(false);
    expect(panel('setup-panel')).toBeDefined();
    expect(root.hidden).toBe(false);
    press(EN.menu.setup.start);
    expect(started).toEqual([['computer', { seed: 7, level: 'medium', seats: usualSeats('computer', 'medium') }]]);
    expect(root.hidden).toBe(true);
  });

  it('online starts at once', () => {
    const { started } = menu(new Translator('en'));
    submit(entry('online'));
    expect(started).toEqual([['online', null]]);
    expect(panel('setup-panel')).toBeUndefined();
  });

  it('Back returns to the menu, keeping the typed seed and the level', () => {
    const { started } = menu(new Translator('en'));
    submit(entry('raiders'));
    seedField().value = '55';
    press(EN.menu.setup.levels.hard);
    press(EN.menu.setup.back);
    expect(panel('setup-panel')).toBeUndefined();
    expect(panel('start-panel')!.hidden).toBe(false);
    expect(entry('raiders').focused).toBe(true);
    submit(entry('computer'));
    expect(seedField().value).toBe('55');
    press(EN.menu.setup.start);
    expect(started).toEqual([['computer', { seed: 55, level: 'hard', seats: usualSeats('computer', 'hard') }]]);
  });

  it('a link opens the setup', () => {
    const { started } = menu(new Translator('en'), { openSetup: 'raiders', level: 'hard' });
    expect(panel('start-panel')!.hidden).toBe(false);
    press(EN.menu.setup.start);
    expect(started).toEqual([['raiders', { seed: 7, level: 'hard' }]]);
  });

  it('an invalid seed in the setup starts nothing', () => {
    const { started } = menu(new Translator('en'));
    submit(entry('raiders'));
    seedField().value = 'abc';
    press(EN.menu.setup.start);
    expect(started).toEqual([]);
    expect(seedField().focused).toBe(true);
  });

  it('hiding the menu while a setup is open removes it', () => {
    const { start } = menu(new Translator('en'));
    submit(entry('computer'));
    start.hide();
    expect(panel('setup-panel')).toBeUndefined();
  });

  it('Escape in the setup goes back', () => {
    menu(new Translator('en'));
    submit(entry('computer'));
    panel('setup-panel')!.dispatchEvent(keyEvent('Escape'));
    expect(panel('setup-panel')).toBeUndefined();
  });

  it('a disabled entry cannot be started, and Enter opens the first enabled one instead', () => {
    const { start, started } = menu(new Translator('en'), { focused: 'online' });
    start.setChoiceEnabled('online', false);
    expect(entry('online').disabled).toBe(true);
    submit(null);
    expect(started).toEqual([]);
    expect(panel('setup-panel')).toBeDefined();
  });

  it('Enter opens the setup of the focused entry', () => {
    const { started } = menu(new Translator('en'), { focused: 'raiders' });
    submit(null);
    expect(started).toEqual([]);
    expect(panel('setup-panel')).toBeDefined();
    expect(all('h2').find((e) => e.textContent === EN.menu.entries.raiders)).toBeDefined();
  });

  it('the focused entry gets the focus back when it is enabled again', () => {
    const { start } = menu(new Translator('en'), { focused: 'online' });
    start.setChoiceEnabled('online', false);
    expect(entry('online').focused).toBe(false);
    start.setChoiceEnabled('online', true);
    expect(entry('online').focused).toBe(true);
  });

  it('the dice rolls a new seed', () => {
    menu(new Translator('en'), { openSetup: 'computer' });
    dice().dispatchEvent(new Event('click'));
    expect(seedField().value).toBe('99');
  });

  it('the focused entry has the keyboard focus', () => {
    menu(new Translator('en'), { focused: 'online' });
    expect(entry('online').focused).toBe(true);
  });

  it('every zone follows the language, keeping what the player typed', () => {
    const translator = new Translator('en');
    const { start } = menu(translator, { openSetup: 'computer' });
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
