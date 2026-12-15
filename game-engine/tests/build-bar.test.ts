import { warWorld } from './match-world';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpeningView } from '../src/sim/opening';
import { Translator } from '../src/i18n/translator';
import { BuildBar } from '../src/ui/build-bar';

/** Just enough of an HTML element for the build bar; every one made is kept in `made`. */
class FakeElement extends EventTarget {
  public textContent = '';
  public title = '';
  public dataFree = '';
  public className = '';
  public type = '';
  public hidden = false;
  public disabled = false;
  public readonly childElementCount = 0;
  public readonly classList = { add: (): void => {}, toggle: (): void => {}, contains: (): boolean => false };

  public appendChild<T>(child: T): T {
    return child;
  }

  public insertAdjacentHTML(): void {}

  public blur(): void {}

  public setAttribute(name: string, value: string): void {
    if (name === 'title') this.title = value;
    if (name === 'data-free') this.dataFree = value;
  }
}

let made: FakeElement[] = [];

function button(name: string): FakeElement {
  const found = made.find((e) => e.title.startsWith(`${name} (`));
  if (!found) throw new Error(`no ${name} button`);
  return found;
}

function opening(placed: boolean[]): OpeningView {
  return { phase: 'opening', ticksLeft: 100, placed };
}

describe('BuildBar during the opening', () => {
  beforeEach(() => {
    made = [];
    vi.stubGlobal('document', {
      createElement: (): FakeElement => {
        const element = new FakeElement();
        made.push(element);
        return element;
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the tab of the next building to place when that changes', () => {
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, new Translator('en').scope(), () => {});
    bar.setAllowed(opening([false, false, false]));
    expect(button('Keep').hidden).toBe(false);
    bar.setAllowed(opening([true, false, false]));
    expect(button('Granary').hidden).toBe(false);
    expect(button('Keep').hidden).toBe(true);
    bar.setAllowed(opening([true, true, false]));
    expect(button('Stockpile').hidden).toBe(false);
  });

  it('locks the buildings the opening does not allow', () => {
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, new Translator('en').scope(), () => {});
    bar.setAllowed(opening([true, false, false]));
    expect(button('Keep').disabled).toBe(true);
    expect(button('Hovel').disabled).toBe(true);
    expect(button('Granary').disabled).toBe(false);
  });

  it('refreshes limits across upgrades, language changes and fresh worlds', () => {
    const world = warWorld();
    const translator = new Translator('en');
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, translator.scope(), () => {});
    const base = world.buildingLimits;
    world.apply({ type: 'upgradeKeep', objectId: world.objectAt(22, 22)!.id });
    bar.setLimits(world.buildingLimits);
    translator.setLanguage('pl');
    expect(button('Chata drwala').title).toMatch(/Limit 14$/);
    bar.setLimits(base);
    expect(button('Chata drwala').title).toMatch(/Limit 10$/);
  });

  it('names its buttons in Polish once the language changes', () => {
    const translator = new Translator('en');
    new BuildBar(new FakeElement() as unknown as HTMLElement, translator.scope(), () => {});
    translator.setLanguage('pl');
    expect(button('Twierdza').title).toBe('Twierdza (1): 50 drewna, 40 kamienia · Limit 1');
    expect(button('Chata drwala').title).toMatch(/^Chata drwala \(3\): \d+ drewna/);
    expect(made.some((e) => e.textContent === 'Zamek')).toBe(true);
    expect(made.some((e) => e.dataFree === 'za darmo')).toBe(true);
  });
});
