import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Translator } from '../src/i18n/translator';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { BuildingPanel, type BuildingPanelView } from '../src/ui/building-panel';

/** Just enough of an HTML element for the panel: children, text, classes and listeners. */
class FakeElement {
  public textContent: string | null = '';
  public className = '';
  public type = '';
  public innerHTML = '';
  public hidden = false;
  public parent: FakeElement | null = null;
  public readonly children: FakeElement[] = [];
  public readonly classList = { toggle: (): void => {} };

  public get lastElementChild(): FakeElement | null {
    return this.children.at(-1) ?? null;
  }

  public appendChild(child: FakeElement): FakeElement {
    child.parent = this;
    this.children.push(child);
    return child;
  }

  public remove(): void {
    this.parent?.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }

  public addEventListener(): void {}

  public setAttribute(): void {}
}

const max = OBJECT_KINDS[ObjectKind.Hovel].hitPoints;

/** A Hovel's view: its health, and its housing line unless it is an enemy's. */
function hovel(enemy: boolean): BuildingPanelView {
  return {
    info: {
      kind: ObjectKind.Hovel,
      hitPoints: { current: max, max },
      production: null,
      population: { count: 3, housing: 8 },
      soldiers: { count: 0, room: 0 },
      enemy,
    },
    training: null,
  };
}

describe('BuildingPanel', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: (): FakeElement => new FakeElement() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forgets an info line it takes away, so a language change does not rewrite it', () => {
    const translator = new Translator('en');
    const parent = new FakeElement();
    const panel = new BuildingPanel(parent as unknown as HTMLElement, translator.scope(), () => {}, () => {});
    const info = parent.children[0]!.children[1]!;
    panel.update(hovel(false));
    expect(info.children).toHaveLength(2);
    const dropped = info.children[1]!;
    panel.update(hovel(true));
    expect(info.children).toHaveLength(1);
    const before = dropped.textContent;
    translator.setLanguage('pl');
    expect(dropped.textContent).toBe(before);
    expect(info.children[0]!.textContent).toBe(`Wytrzymałość ${max}/${max}`);
  });
});
