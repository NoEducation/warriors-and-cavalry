import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameMenuInput } from '../src/game/game-menu-input';
import { SimulationRunner } from '../src/game/simulation-runner';
import { EN, PL } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import { FakeElement, installFakeDocument, keyEvent } from './fake-dom';

describe('the in-game menu', () => {
  let made: FakeElement[];
  let runner: SimulationRunner;
  let translator: Translator;
  let exits: number;
  const dialog = (): FakeElement => made.find((e) => e.tagName === 'dialog')!;
  const press = (label: string): void => {
    made.find((e) => e.tagName === 'button' && e.textContent === label)!.dispatchEvent(new Event('click'));
  };
  const escape = (): Event => Object.assign(keyEvent('Escape'), { code: 'Escape' });
  const create = (): GameMenuInput => new GameMenuInput(
    new FakeElement('main') as unknown as HTMLElement, runner, translator.scope(), () => { exits++; },
  );
  beforeEach(() => {
    made = installFakeDocument();
    runner = new SimulationRunner(10);
    translator = new Translator('en');
    exits = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('opens only for an unhandled Escape and preserves speed on resume', () => {
    const menu = create();
    runner.faster();
    const handled = escape();
    handled.preventDefault();
    menu.onKeyDown(handled);
    menu.onKeyDown(Object.assign(escape(), { repeat: true }));
    expect(dialog().open).toBe(false);
    menu.onKeyDown(escape());
    expect(dialog().open).toBe(true);
    expect(runner.ticksFor(1)).toBe(0);
    expect(made.some((e) => e.textContent === EN.match.menu.online)).toBe(false);
    press(EN.match.menu.resume);
    expect(dialog().open).toBe(false);
    expect(runner.ticksFor(0.1)).toBe(2);
  });

  it('backs out of exit confirmation on Escape, and preserves a manual pause on close', () => {
    runner.togglePause();
    create().onKeyDown(escape());
    press(EN.match.menu.end);
    dialog().dispatchEvent(escape());
    expect(dialog().open).toBe(true);
    dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(dialog().open).toBe(false);
    expect(runner.paused).toBe(true);
    expect(exits).toBe(0);
  });

  it('ends a local game only on confirmation, in the current language', () => {
    create().onKeyDown(escape());
    press(EN.match.menu.end);
    expect(exits).toBe(0);
    translator.setLanguage('pl');
    expect(made.some((e) => e.textContent === PL.match.menu.warning)).toBe(true);
    press(PL.match.backToMenu);
    expect(exits).toBe(1);
  });

  it('keeps online time running and dismisses the dialog when the match ends', () => {
    runner.lockToRealTime();
    const menu = create();
    menu.onKeyDown(escape());
    expect(runner.ticksFor(0.1)).toBe(1);
    expect(made.some((e) => e.textContent === EN.match.menu.online)).toBe(true);
    press(EN.match.menu.leave);
    menu.stop();
    menu.onKeyDown(escape());
    expect(dialog().open).toBe(false);
    expect(exits).toBe(0);
  });
});
