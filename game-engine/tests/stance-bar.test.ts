import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EN } from '../src/i18n/messages';
import { TextScope } from '../src/i18n/text-scope';
import { Translator } from '../src/i18n/translator';
import { STANCES, type Stance } from '../src/sim/stance';
import { StanceBar } from '../src/ui/stance-bar';
import { FakeElement, installFakeDocument } from './fake-dom';

describe('StanceBar', () => {
  let made: FakeElement[];
  beforeEach(() => void (made = installFakeDocument()));
  afterEach(() => vi.unstubAllGlobals());

  it('has a button for each stance, lights the shared one and describes the one pointed at', () => {
    const picked: Stance[] = [];
    const bar = new StanceBar(new FakeElement('div') as unknown as HTMLElement, new TextScope(new Translator('en')), (stance) => picked.push(stance));
    const buttons = made.filter((el) => el.tagName === 'button');
    const name = made.find((el) => el.tagName === 'strong')!;
    expect(buttons).toHaveLength(STANCES.length);
    expect(name.textContent).toBe(EN.panel.stancesDiffer);
    bar.update('defensive');
    expect(buttons.map((b) => b.attributes['aria-pressed'])).toEqual(['false', 'true', 'false', 'false']);
    expect(name.textContent).toBe('Defensive');
    buttons[3].dispatchEvent(new Event('pointerenter'));
    expect(name.textContent).toBe('Raze buildings');
    buttons[3].dispatchEvent(new Event('pointerleave'));
    expect(name.textContent).toBe('Defensive');
    buttons[3].dispatchEvent(new Event('click'));
    expect(picked).toEqual(['raze']);
  });
});
