import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpeningView } from '../src/sim/opening';
import { BuildBar } from '../src/ui/build-bar';

/** Just enough of an HTML element for the build bar; every one made is kept in `made`. */
class FakeElement extends EventTarget {
  public textContent = '';
  public title = '';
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
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, () => {});
    bar.setAllowed(opening([false, false, false]));
    expect(button('Keep').hidden).toBe(false);
    bar.setAllowed(opening([true, false, false]));
    expect(button('Granary').hidden).toBe(false);
    expect(button('Keep').hidden).toBe(true);
    bar.setAllowed(opening([true, true, false]));
    expect(button('Stockpile').hidden).toBe(false);
  });

  it('locks the buildings the opening does not allow', () => {
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, () => {});
    bar.setAllowed(opening([true, false, false]));
    expect(button('Keep').disabled).toBe(true);
    expect(button('Hovel').disabled).toBe(true);
    expect(button('Granary').disabled).toBe(false);
  });
});
