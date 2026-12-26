import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BuildingInput } from '../src/game/building-input';
import { senderFor } from '../src/game/command-sender';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld, place, run } from './combat-world';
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

  private readonly properties = new Map<string, string>();
  public readonly style = {
    setProperty: (key: string, value: string): void => { this.properties.set(key, value); },
    getPropertyValue: (key: string): string => this.properties.get(key) ?? '',
    removeProperty: (key: string): void => { this.properties.delete(key); },
  };

  public value = 0;
  public click: () => void = () => {};
  public point: () => void = () => {};

  public addEventListener(type: string, handler: () => void): void {
    if (type === 'click') this.click = handler;
    if (type === 'pointerenter') this.point = handler;
  }

  public disabled = false;
  public readonly attributes: Record<string, string> = {};
  public setAttribute(name: string, value: string): void { this.attributes[name] = value; }
  public removeAttribute(name: string): void { delete this.attributes[name]; }
  public blur(): void {}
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
    upgrade: null,
    repair: null,
  };
}

describe('BuildingPanel', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: (): FakeElement => new FakeElement() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('upgrades the selected keep once and translates the action', () => {
    const world = combatWorld();
    const keep = world.spawn(ObjectKind.Keep, 4, 4);
    const parent = new FakeElement();
    const translator = new Translator('en');
    const input = new BuildingInput(parent as unknown as HTMLElement, () => world, vi.fn(), senderFor(new LocalInbox()), translator.scope());
    input.openAt(world, keep);
    const button = parent.children[0]!.children.find((child) => child.className === 'upgrade')!;
    expect(button.hidden).toBe(false);
    expect(button.textContent).toContain('80 wood');
    translator.setLanguage('pl');
    expect(button.textContent).toContain('Ulepsz twierdzę');
    button.click();
    input.update(world);
    expect(world.soldiers.room).toBe(150);
    expect(button.hidden).toBe(true);
  });

  it('repairs the opened building from a button that never leaves the panel', () => {
    const world = combatWorld();
    const tower = place(world, ObjectKind.Tower, 4, 4);
    const parent = new FakeElement();
    const input = new BuildingInput(parent as unknown as HTMLElement, () => world, vi.fn(), senderFor(new LocalInbox()), new Translator('en').scope());
    input.openAt(world, tower);
    const button = parent.children[0]!.children.find((child) => child.className === 'repair')!;
    const shown = (): unknown[] => { input.update(world); return [button.hidden, button.disabled, button.textContent]; };
    expect(shown()).toEqual([false, true, 'In good repair']);
    world['structures'].damage(tower.id, 200);
    expect(shown()).toEqual([false, false, 'Repair · 10 stone']);
    const enemy = world.spawnUnit(RAIDERS, UnitKind.Spearman, 10, 4);
    expect(shown()).toEqual([false, true, 'Enemy nearby: no repairs']);
    world['army']['byId'].delete(enemy.id);
    button.click();
    expect(shown()).toEqual([false, true, 'In good repair']);
    expect(world.buildingHitPoints(tower.id)).toEqual({ current: 400, max: 400 });
  });

  it('shows progress and cancels the selected recruit after switching Barracks', () => {
    const world = combatWorld(32, () => false, 1);
    const first = place(world, ObjectKind.Barracks, 4, 4);
    const second = place(world, ObjectKind.Barracks, 12, 4);
    for (const barracksId of [first.id, second.id, second.id]) {
      world.apply({ type: 'trainUnit', barracksId, unitKind: UnitKind.Spearman });
    }
    run(world, 50);
    const parent = new FakeElement();
    const translator = new Translator('en');
    const input = new BuildingInput(parent as unknown as HTMLElement, () => world, vi.fn(), senderFor(new LocalInbox()), translator.scope());
    input.openAt(world, first);
    input.openAt(world, second);
    const section = parent.children[0]!.lastElementChild!;
    const places = section.children.find((child) => child.className === 'recruits')!.children;
    const taken = (): number => places.filter((place) => !place.disabled).length;
    expect(places[0]!.style.getPropertyValue('--fill')).toBe('50%');
    expect(taken()).toBe(2);
    translator.setLanguage('pl');
    expect(places[1]!.attributes.title).toContain('Anuluj szkolenie · Włócznik');
    places[1]!.click();
    input.update(world);
    expect(world.trainingQueue(second.id)?.entries.map((entry) => entry.id)).toEqual([1]);
    expect(places[0]!.style.getPropertyValue('--fill')).toBe('50%');
    expect(places[1]!.attributes).toEqual({});
    places[0]!.click();
    input.update(world);
    expect(places[0]!.style.getPropertyValue('--fill')).toBe('0%');
    expect(taken()).toBe(0);
    expect(world.trainingQueue(first.id)?.entries).toHaveLength(1);
  });

  it('keeps every part of the Barracks in place while soldiers are queued, and counts them on their card', () => {
    const world = combatWorld();
    const barracks = place(world, ObjectKind.Barracks, 4, 4);
    const parent = new FakeElement();
    const input = new BuildingInput(parent as unknown as HTMLElement, () => world, vi.fn(), senderFor(new LocalInbox()), new Translator('en').scope());
    input.openAt(world, barracks);
    const section = parent.children[0]!.lastElementChild!;
    const layout = (): unknown[] => section.children.map((part) => [part.className, part.hidden, part.className === 'recruits' ? part.children.length : 0]);
    const idle = layout();
    const spearman = section.children[0]!.children[0]!;
    const count = spearman.children.find((child) => child.className === 'count')!;
    const bar = spearman.children.find((child) => child.className === 'bar')!;
    expect(count.hidden).toBe(true);
    expect(bar.hidden).toBe(true);
    spearman.click();
    spearman.click();
    run(world, 25);
    input.update(world);
    expect(layout()).toEqual(idle);
    expect(count.hidden).toBe(false);
    expect(count.textContent).toBe('2');
    expect(bar.style.getPropertyValue('--fill')).toBe('25%');
  });

  it('shows whom the soldier pointed at beats, in a box that is always there', () => {
    const world = combatWorld();
    const barracks = place(world, ObjectKind.Barracks, 4, 4);
    const workshop = place(world, ObjectKind.SiegeWorkshop, 12, 4);
    const parent = new FakeElement();
    const translator = new Translator('en');
    const input = new BuildingInput(parent as unknown as HTMLElement, () => world, vi.fn(), senderFor(new LocalInbox()), translator.scope());
    input.openAt(world, barracks);
    const section = parent.children[0]!.lastElementChild!;
    const box = section.children.find((child) => child.className === 'matchup-box')!;
    const shown = (): (string | null | undefined)[][] => box.children.filter((page) => !page.hidden)
      .flatMap((page) => page.children.map((line) => line.children.map((part) => part.attributes['aria-label'] ?? part.textContent)));
    expect(box.hidden).toBe(false);
    expect(box.children[0]!.hidden).toBe(false);
    section.children[0]!.children[0]!.point();
    expect(box.children[0]!.hidden).toBe(true);
    expect(shown()).toEqual([['Strong against', 'Light cavalry', 'Crossbowman', 'Mounted knight'], ['Weak against', 'Archer', 'Knight']]);
    translator.setLanguage('pl');
    expect(shown()[0]).toEqual(['Przewaga', 'Lekka kawaleria', 'Kusznik', 'Konny rycerz']);
    input.openAt(world, workshop);
    expect(box.hidden).toBe(true);
  });

  it('updates health and housing tracks, then clears the track when a row becomes plain text', () => {
    const parent = new FakeElement();
    const panel = new BuildingPanel(parent as unknown as HTMLElement, new Translator('en').scope(), () => {}, () => {}, () => {}, () => {}, () => {});
    const view = hovel(false);
    const info = parent.children[0]!.children[1]!;
    panel.update(view);
    const [health, housing] = info.children;
    expect(health.style.getPropertyValue('--fill')).toBe('100%');
    expect(housing.style.getPropertyValue('--fill')).toBe('37.5%');
    panel.update({ ...view, info: { ...view.info, hitPoints: { current: 20, max: 100 } } });
    expect(health.className).toBe('gauge critical');
    expect(health.style.getPropertyValue('--fill')).toBe('20%');
    expect(health.textContent).toBe('Health 20/100');
    panel.update({ ...view, info: { ...view.info, kind: ObjectKind.WheatFarm, hitPoints: null } });
    expect(info.children[0]).toBe(health);
    expect(health.className).toBe('');
    expect(health.style.getPropertyValue('--fill')).toBe('');
  });

  it('forgets an info line it takes away, so a language change does not rewrite it', () => {
    const translator = new Translator('en');
    const parent = new FakeElement();
    const panel = new BuildingPanel(parent as unknown as HTMLElement, translator.scope(), () => {}, () => {}, () => {}, () => {}, () => {});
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
