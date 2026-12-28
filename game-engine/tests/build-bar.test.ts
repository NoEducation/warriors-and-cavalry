import { warWorld } from './match-world';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpeningView } from '../src/sim/opening';
import { Translator } from '../src/i18n/translator';
import { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { BuildBar } from '../src/ui/build-bar';
import type { BuildTool } from '../src/ui/build-tool';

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
  public readonly classes = new Set<string>();
  public readonly classList = {
    toggle: (name: string, on: boolean): void => void (on ? this.classes.add(name) : this.classes.delete(name)),
  };
  private readonly children: unknown[] = [];

  public appendChild<T>(child: T): T {
    this.children.push(child);
    return child;
  }

  /** The child with class `className`. */
  public child(className: string): FakeElement {
    return this.children.find((c): c is FakeElement => c instanceof FakeElement && c.className === className)!;
  }

  public contains(target: unknown): boolean {
    return target === this || this.children.some((child) => child instanceof FakeElement && child.contains(target));
  }

  public scrollIntoView(): void {}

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
    bar.setAllowed(opening([false]));
    expect(button('Keep').hidden).toBe(false);
  });

  it('locks the buildings the opening does not allow', () => {
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, new Translator('en').scope(), () => {});
    bar.setAllowed(opening([false]));
    expect(button('Keep').disabled).toBe(false);
    expect(button('Hovel').disabled).toBe(true);
  });

  it('refreshes limits across upgrades, language changes and fresh worlds', () => {
    const world = warWorld();
    const translator = new Translator('en');
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, translator.scope(), () => {});
    bar.setRoom(world);
    expect(button("Woodcutter's hut").title).toMatch(/10 more can be built \(maximum 10\)$/);
    world.apply({ type: 'upgradeKeep', objectId: world.objectAt(22, 22)!.id });
    bar.setRoom(world);
    translator.setLanguage('pl');
    expect(button('Chata drwala').title).toMatch(/jeszcze 14 \(limit 14\)$/);
    bar.setRoom(warWorld());
    expect(button('Chata drwala').title).toMatch(/jeszcze 10 \(limit 10\)$/);
  });

  it('shows in the corner how many more may be built, and nothing for buildings without a limit', () => {
    const world = warWorld();
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, new Translator('en').scope(), () => {});
    const badge = (name: string): FakeElement => button(name).child('left');
    bar.setRoom(world);
    expect(badge('Hovel').textContent).toBe('12');
    expect(badge('Tower').hidden).toBe(true);
    const hovel = world.spawn(ObjectKind.Hovel, 5, 50);
    for (let i = 1; i < 12; i++) world.spawn(ObjectKind.Hovel, 5 + i * 4, 50);
    bar.setRoom(world);
    expect(badge('Hovel').textContent).toBe('0');
    expect(button('Hovel').classes.has('full')).toBe(true);
    world.apply({ type: 'demolish', objectId: hovel.id });
    bar.setRoom(world);
    expect(badge('Hovel').textContent).toBe('1');
    expect(button('Hovel').classes.has('full')).toBe(false);
  });

  it('takes the Keep off the bar while one stands, also after changing tabs', () => {
    const keep = { type: 'build', kind: ObjectKind.Keep } as const;
    const bar = new BuildBar(new FakeElement() as unknown as HTMLElement, new Translator('en').scope(), () => {});
    expect(button('Keep').hidden).toBe(false);
    bar.setRoom(warWorld());
    expect(button('Keep').hidden).toBe(true);
    expect(bar.isFinished(keep)).toBe(true);
    bar.setActive({ type: 'build', kind: ObjectKind.Quarry });
    bar.setActive({ type: 'build', kind: ObjectKind.Wall });
    expect(button('Keep').hidden).toBe(true);
    bar.setRoom({ buildingLimits: { [ObjectKind.Keep]: 1 }, buildingsLeft: () => 1 });
    expect(button('Keep').hidden).toBe(false);
    expect(bar.isFinished(keep)).toBe(false);
  });

  it('leaves Demolish and the technology tree to the action menu', () => {
    new BuildBar(new FakeElement() as unknown as HTMLElement, new Translator('en').scope(), () => {});
    expect(() => button('Demolish')).toThrow();
    expect(made.some((e) => e.className === 'technology')).toBe(false);
  });

  it('names its buttons in Polish once the language changes', () => {
    const translator = new Translator('en');
    new BuildBar(new FakeElement() as unknown as HTMLElement, translator.scope(), () => {});
    translator.setLanguage('pl');
    expect(button('Twierdza').title).toBe('Twierdza (1): 50 drewna, 40 kamienia');
    expect(button('Chata drwala').title).toMatch(/^Chata drwala \(3\): \d+ drewna/);
    expect(made.some((e) => e.textContent === 'Zamek')).toBe(true);
    expect(made.some((e) => e.dataFree === 'za darmo')).toBe(true);
  });
});

describe('BuildBar groups', () => {
  const wall = { type: 'build', kind: ObjectKind.Wall } as const;
  let bar: BuildBar;
  let chosen: BuildTool[];

  /** The button of the group called `name`; its popup is the element made with the same words. */
  function group(name: string): FakeElement {
    return made.find((e) => e.className === 'tool group' && e.title.startsWith(`${name}: `))!;
  }
  function popups(): boolean[] {
    return made.filter((e) => e.className === 'build-popup panel').map((e) => !e.hidden);
  }
  function click(element: FakeElement): void {
    element.dispatchEvent(new Event('click'));
  }

  beforeEach(() => {
    made = [];
    chosen = [];
    vi.stubGlobal('document', {
      createElement: (): FakeElement => {
        const element = new FakeElement();
        made.push(element);
        return element;
      },
    });
    bar = new BuildBar(new FakeElement() as unknown as HTMLElement, new Translator('en').scope(), (tool) => {
      chosen.push(tool);
      bar.setActive(tool);
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts closed and names each group with its options and their keys', () => {
    expect(popups()).toEqual([false, false, false, false]);
    expect(group('Gates').title).toBe('Gates: Gate (9), Great gate (G)');
  });

  it('opens one popup at a time and closes it on a second click', () => {
    click(group('Walls'));
    expect(popups()).toEqual([true, false, false, false]);
    // The press that comes before a click closes the other group's popup.
    bar.pressed(group('Gates'));
    click(group('Gates'));
    expect(popups()).toEqual([false, true, false, false]);
    bar.pressed(group('Gates'));
    click(group('Gates'));
    expect(popups()).toEqual([false, false, false, false]);
  });

  it('chooses an option, closes the popup and names the option on the lit group', () => {
    click(group('Walls'));
    bar.pressed(button('Wall'));
    expect(popups()[0]).toBe(true);
    click(button('Wall'));
    expect(chosen).toEqual([wall]);
    expect(popups()[0]).toBe(false);
    expect(group('Walls').classes.has('active')).toBe(true);
    expect(captions()).toEqual(['Wall', '2 options', '2 options', '2 options']);
    bar.setActive(null);
    expect(group('Walls').classes.has('active')).toBe(false);
    expect(captions()[0]).toBe('4 options');
  });

  function captions(): string[] {
    return made.filter((e) => e.className === 'caption').map((e) => e.textContent);
  }

  it('closes on a press elsewhere and on another tab', () => {
    click(group('Walls'));
    bar.pressed(new FakeElement());
    expect(popups()[0]).toBe(false);
    click(group('Walls'));
    bar.setActive({ type: 'build', kind: ObjectKind.Quarry });
    expect(popups()[0]).toBe(false);
    expect(group('Walls').hidden).toBe(true);
  });

  it('dims a group with nothing to build, but still opens it', () => {
    bar.setAllowed(opening([false]));
    bar.setAffordable(new Economy(resources(999, 999, 999)));
    expect(group('Walls').classes.has('dimmed')).toBe(true);
    click(group('Walls'));
    expect(popups()[0]).toBe(true);
    bar.setAllowed(null);
    bar.setAffordable(new Economy(resources(999, 999, 999)));
    expect(group('Walls').classes.has('dimmed')).toBe(false);
  });
});
