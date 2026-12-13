import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import type { Level } from '../src/sim/level';
import { LevelSwitch } from '../src/ui/level-switch';
import { type SetupChoice, SetupPanel } from '../src/ui/setup-panel';
import { type FakeElement, installFakeDocument, keyEvent } from './fake-dom';

let made: FakeElement[] = [];
const all = (tag: string): FakeElement[] => made.filter((e) => e.tagName === tag);
const seedField = (): FakeElement => all('input').find((e) => e.inputMode === 'numeric')!;
const levelButton = (text: string): FakeElement => all('button').find((e) => e.textContent === text)!;

interface Built {
  readonly started: SetupChoice[];
  readonly backs: string[];
  readonly panel: SetupPanel;
}

function build(translator: Translator, level: Level = 'medium', seedText = '5'): Built {
  const started: SetupChoice[] = [];
  const backs: string[] = [];
  const panel = new SetupPanel(document.createElement('div') as unknown as HTMLElement, {
    title: (m) => m.menu.entries.computer,
    levelLabel: (m) => m.menu.setup.computerLevel,
    hints: (m) => m.menu.setup.computerHints,
    level,
    seedText,
    parseSeed: (text) => (/^\d+$/.test(text) ? Number(text) : null),
    randomSeed: () => 99,
    texts: translator.scope(),
    onStart: (choice) => started.push(choice),
    onBack: (text) => backs.push(text),
  });
  return { started, backs, panel };
}

describe('SetupPanel', () => {
  beforeEach(() => {
    made = installFakeDocument();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts with the chosen level and seed', () => {
    const { started } = build(new Translator('en'), 'hard', '482913');
    levelButton(EN.menu.setup.start).dispatchEvent(new Event('click'));
    expect(started).toEqual([{ seed: 482913, level: 'hard' }]);
  });

  it('an invalid seed shows the hint and does not start', () => {
    const { started } = build(new Translator('en'), 'medium', 'abc');
    levelButton(EN.menu.setup.start).dispatchEvent(new Event('click'));
    expect(started).toEqual([]);
    const hint = all('div').find((e) => e.className === 'hint')!;
    expect(hint.textContent).toBe(EN.menu.seedHint);
    expect(seedField().focused).toBe(true);
  });

  it('Back hands back the typed seed', () => {
    const { backs } = build(new Translator('en'));
    seedField().value = '77';
    all('form')[0].dispatchEvent(keyEvent('Escape'));
    expect(backs).toEqual(['77']);
  });

  it('follows the language', () => {
    const translator = new Translator('en');
    build(translator);
    translator.setLanguage('pl');
    expect(levelButton(PL.menu.setup.levels.hard)).toBeDefined();
    expect(made.map((e) => e.textContent)).toContain(PL.menu.entries.computer);
  });
});

describe('LevelSwitch', () => {
  beforeEach(() => {
    made = installFakeDocument();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('arrow keys move the level', () => {
    const translator = new Translator('en');
    const parent = document.createElement('div') as unknown as HTMLElement;
    const levels = new LevelSwitch(
      parent,
      translator.scope(),
      (m) => m.menu.setup.computerLevel,
      (m) => m.menu.setup.computerHints,
      'medium',
    );
    const group = all('div').find((e) => e.attributes.role === 'radiogroup')!;
    group.dispatchEvent(keyEvent('ArrowRight'));
    expect(levels.value).toBe('hard');
    group.dispatchEvent(keyEvent('ArrowRight'));
    expect(levels.value).toBe('hard');
    group.dispatchEvent(keyEvent('ArrowLeft'));
    group.dispatchEvent(keyEvent('ArrowLeft'));
    expect(levels.value).toBe('easy');
  });
});

describe('SetupPanel details', () => {
  beforeEach(() => {
    made = installFakeDocument();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts only once however it is pressed', () => {
    const { started } = build(new Translator('en'));
    seedField().dispatchEvent(keyEvent('Enter'));
    levelButton(EN.menu.setup.start).dispatchEvent(new Event('click'));
    expect(started).toHaveLength(1);
  });

  it('typing in the seed field clears the hint', () => {
    build(new Translator('en'), 'medium', 'abc');
    levelButton(EN.menu.setup.start).dispatchEvent(new Event('click'));
    const hint = all('div').find((e) => e.className === 'hint')!;
    expect(hint.textContent).toBe(EN.menu.seedHint);
    seedField().dispatchEvent(new Event('input'));
    expect(hint.textContent).toBe('');
  });

  it('the Back button hands back the typed seed', () => {
    const { backs } = build(new Translator('en'));
    seedField().value = '31';
    levelButton(EN.menu.setup.back).dispatchEvent(new Event('click'));
    expect(backs).toEqual(['31']);
  });
});
