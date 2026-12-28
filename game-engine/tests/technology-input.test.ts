import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { senderFor } from '../src/game/command-sender';
import { TechnologyInput } from '../src/game/technology-input';
import { EN, PL, type TextPick } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { TECHNOLOGIES, TECHNOLOGY_LIST, TECHNOLOGY_PATHS, Technology } from '../src/sim/technology';
import type { World } from '../src/sim/world';
import { effectLines } from '../src/ui/technology-text';
import { combatWorld, run } from './combat-world';
import { FakeElement, installFakeDocument, keyEvent } from './fake-dom';

describe('the technology tree dialog', () => {
  let made: FakeElement[];
  let world: World;
  let input: TechnologyInput;
  let translator: Translator;
  let messages: string[];
  const keys = new EventTarget();
  const dialog = (): FakeElement => made.find((e) => e.tagName === 'dialog')!;
  const withClass = (name: string): FakeElement[] => made.filter((e) => e.className.split(' ').includes(name));
  const node = (technology: Technology): FakeElement => {
    const place = (id: Technology): number => 100 * TECHNOLOGY_PATHS.indexOf(TECHNOLOGIES[id].path) + 10 * TECHNOLOGIES[id].row + TECHNOLOGIES[id].column;
    return withClass('node')[[...TECHNOLOGY_LIST].sort((a, b) => place(a) - place(b)).indexOf(technology)]!;
  };
  const start = (): FakeElement => withClass('primary')[0]!;
  const click = (element: FakeElement): void => { element.dispatchEvent(new Event('click')); };
  const pressU = (): void => { keys.dispatchEvent(Object.assign(keyEvent('u'), { code: 'KeyU' })); };
  const upgradeKeep = (): void => {
    const keep = world.objectAt(4, 4)!;
    world.apply({ type: 'upgradeKeep', objectId: keep.id });
    const economy = world.economy as Economy;
    for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
  };

  beforeEach(() => {
    made = installFakeDocument();
    world = combatWorld(48);
    world.spawn(ObjectKind.Keep, 4, 4);
    translator = new Translator('en');
    messages = [];
    const say = (text: TextPick): void => { messages.push(text(translator.messages)); };
    input = new TechnologyInput(new FakeElement('main') as unknown as HTMLElement, keys, () => world, say, senderFor(new LocalInbox()), translator.scope());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('can be read before the keep is upgraded, says what it waits for, and announces when it opens', () => {
    pressU();
    input.update(world);
    expect(dialog().open).toBe(true);
    expect(withClass('notice')[0]).toMatchObject({ hidden: false, textContent: EN.panel.upgradeUnlocks });
    expect(start().disabled).toBe(true);
    expect(withClass('note')[0]!.textContent).toBe(EN.technology.needsKeep);
    expect(messages).toEqual([]);
    upgradeKeep();
    input.update(world);
    input.update(world);
    expect(messages).toEqual([EN.technology.unlocked]);
    expect(withClass('notice')[0]!.hidden).toBe(true);
    expect(start().disabled).toBe(false);
  });

  it('shows every technology with its state', () => {
    upgradeKeep();
    input.show();
    expect(withClass('node')).toHaveLength(TECHNOLOGY_LIST.length);
    expect(withClass('available')).toHaveLength(TECHNOLOGY_LIST.filter((id) => TECHNOLOGIES[id].needs === null).length);
    click(node(Technology.Longbows));
    input.update(world);
    expect(start().disabled).toBe(true);
    expect(withClass('note')[0]!.textContent).toBe('Needs: Bodkin arrows');
  });

  it('researches the selected technology, shows its progress and announces its end', () => {
    upgradeKeep();
    input.show();
    input.update(world);
    click(node(Technology.BodkinArrows));
    input.update(world);
    expect(start().disabled).toBe(false);
    click(start());
    run(world, 150);
    input.update(world);
    expect(node(Technology.BodkinArrows).className).toBe('node current');
    expect(start().textContent).toBe('Under way: 50%');
    run(world, 150);
    input.update(world);
    expect(messages).toEqual(['Research finished: Bodkin arrows']);
    expect(node(Technology.Crossbows).className).toBe('node available');
  });

  it('queues technologies behind the one under way, shows them in fixed places and says what comes next', () => {
    upgradeKeep();
    input.show();
    input.update(world);
    const places = withClass('place');
    expect(places).toHaveLength(6);
    expect(places.every((place) => place.disabled)).toBe(true);
    click(node(Technology.BodkinArrows));
    input.update(world);
    click(start());
    click(node(Technology.Longbows));
    input.update(world);
    expect(node(Technology.Longbows).className).toBe('node plannable');
    expect(start()).toMatchObject({ disabled: false, textContent: EN.technology.addToQueue });
    click(start());
    input.update(world);
    expect(world.researchOf(0)?.queue).toEqual([Technology.Longbows]);
    expect(node(Technology.Longbows).className).toBe('node queued');
    expect(start().textContent).toBe(EN.technology.removeFromQueue);
    expect(places.map((place) => place.disabled)).toEqual([false, false, true, true, true, true]);
    run(world, 300);
    input.update(world);
    expect(messages).toEqual(['Research finished: Bodkin arrows. Next: Longbows']);
    expect(node(Technology.Longbows).className).toBe('node current');
  });

  it('takes a technology out of the queue, but not with the second click of a double click', () => {
    upgradeKeep();
    input.show();
    input.update(world);
    click(start());
    click(node(Technology.CropRotation));
    input.update(world);
    click(start());
    input.update(world);
    start().dispatchEvent(Object.assign(new Event('click'), { detail: 2 }));
    expect(world.researchOf(0)?.queue).toEqual([Technology.CropRotation]);
    click(start());
    expect(world.researchOf(0)?.queue).toEqual([]);
  });

  it('queues what cannot be paid yet and says what it waits for', () => {
    upgradeKeep();
    const economy = world.economy as Economy;
    economy.spend({ ...TECHNOLOGIES[Technology.SharpAxes].cost, [RESOURCE_KINDS[0]]: economy.amount(RESOURCE_KINDS[0]) });
    input.show();
    input.update(world);
    expect(start()).toMatchObject({ disabled: false, textContent: EN.technology.addToQueue });
    click(start());
    run(world, 5);
    input.update(world);
    expect(made.some((e) => e.textContent === 'Sharp axes waits: not enough wood')).toBe(true);
  });

  it('gives every path its own section and opens one at a time', () => {
    upgradeKeep();
    input.show();
    const tabs = withClass('tab');
    const panels = withClass('grid');
    expect(tabs).toHaveLength(4);
    expect(panels.map((p) => p.hidden)).toEqual([false, true, true, true]);
    click(tabs[3]!);
    input.update(world);
    expect(panels.map((p) => p.hidden)).toEqual([true, true, true, false]);
    expect(tabs.map((t) => t.attributes['aria-selected'])).toEqual(['false', 'false', 'false', 'true']);
    expect(node(Technology.HighWalls).attributes['aria-pressed']).toBe('true');
  });

  it('follows the language', () => {
    upgradeKeep();
    input.show();
    translator.setLanguage('pl');
    expect(made.some((e) => e.textContent === PL.technology.names[Technology.Sawpit])).toBe(true);
    expect(start().textContent).toBe(PL.technology.start);
  });
});

describe('the effect of a technology in words', () => {
  const words = (technology: Technology): string[] => effectLines(technology).map((line) => line(EN));

  it('compares incomes and strengths, and lists a new soldier', () => {
    expect(words(Technology.GreatBellows)).toHaveLength(2);
    expect(words(Technology.LightHorse).slice(0, 3)).toEqual(['Strong against: Archer, Crossbowman, Knight', 'Weak against: Spearman', 'Health: 95']);
    expect(words(Technology.LightHorse)).toHaveLength(6);
    expect(words(Technology.Longbows)).toEqual(['Health: 40 → 45', 'Damage: 7 → 8', 'Range: 12 → 14']);
    expect(words(Technology.Crossbows)[0]).toBe('Strong against: Knight');
  });

  it('compares the health of castle pieces and describes the great gate', () => {
    expect(words(Technology.ButtressedWalls)).toEqual(['Wall, health: 150 → 225', 'Low wall, health: 80 → 120', 'Great wall, health: 300 → 450']);
    expect(words(Technology.GreatGatehouse)).toEqual(['New building: Great gate', 'Size in tiles: 2 × 2', 'Health: 600']);
    expect(words(Technology.RoundTowers)).toEqual(['New building: Round tower', 'Size in tiles: 2 × 2', 'Health: 800', 'Soldiers on top: 8 (Tower: 4)']);
  });

  it('compares the whole army, the training time and the blows on the keep in percent', () => {
    expect(words(Technology.SteelShoulders)).toEqual(['Every soldier, health: 115% → 130%']);
    expect(words(Technology.DrillYard)).toEqual(['Training time at the Barracks: 100% → 75%']);
    expect(words(Technology.KeepWalls)).toEqual(['Keep, health: 600 → 900', 'More storage: +150 wood, +150 stone, +200 food, +100 iron, +20 swords, +20 armour']);
    expect(words(Technology.IronboundKeep)).toEqual(['Damage the keep takes from a blow: 100% → 75%', 'More storage: +150 wood, +150 stone, +200 food, +100 iron, +20 swords, +20 armour']);
  });

  it('has something to say about every technology', () => {
    for (const id of TECHNOLOGY_LIST) expect(words(id).length).toBeGreaterThan(0);
  });
});
