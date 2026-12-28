import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PL } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import type { ResearchView } from '../src/sim/research';
import { Technology } from '../src/sim/technology';
import { ActionMenu } from '../src/ui/action-menu';
import { FakeElement, installFakeDocument } from './fake-dom';
import { warWorld } from './match-world';

describe('ActionMenu', () => {
  let made: FakeElement[];
  let clicked: string[];
  let translator: Translator;
  let menu: ActionMenu;
  const button = (name: string): FakeElement => made.find((e) => e.attributes['aria-label']?.startsWith(`${name} (`))!;

  beforeEach(() => {
    made = installFakeDocument();
    clicked = [];
    translator = new Translator('en');
    menu = new ActionMenu(new FakeElement('main') as unknown as HTMLElement, translator.scope(), {
      onTechnology: () => clicked.push('technology'),
      onArmy: () => clicked.push('army'),
      onDemolish: () => clicked.push('demolish'),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('runs the action of the button clicked', () => {
    for (const name of ['Technology tree', 'Your army', 'Demolish']) button(name).dispatchEvent(new Event('click'));
    expect(clicked).toEqual(['technology', 'army', 'demolish']);
  });

  it('follows the research on the technology button, and hides it without a realm', () => {
    const world = warWorld();
    const tree = button('Technology tree');
    menu.update(null, null);
    expect(tree.hidden).toBe(true);
    menu.update(null, world.researchOf(0));
    expect(tree.hidden).toBe(false);
    expect(tree.attributes['aria-label']).toBe('Technology tree (U) · Upgrade your keep to start research');
    world.apply({ type: 'upgradeKeep', objectId: world.objectAt(22, 22)!.id });
    menu.update(null, world.researchOf(0));
    expect(tree.attributes['aria-label']).toBe('Technology tree (U) · Research improvements for your realm');
    menu.update(null, { open: true, current: Technology.SharpAxes, progress: 150, finished: [], queue: [], canBuild: () => true } as unknown as ResearchView);
    expect(tree.attributes['aria-label']).toBe('Technology tree (U) · Sharp axes · 50%');
    expect(made.some((e) => e.className === 'badge' && e.textContent === '50%')).toBe(true);
    menu.update(null, { open: true, current: null, progress: 0, finished: [], queue: [Technology.SharpAxes], canBuild: () => true } as unknown as ResearchView);
    expect(tree.attributes['aria-label']).toBe('Technology tree (U) · Sharp axes waits for resources');
  });

  it('shows which of Demolish and the army summary is on, and locks Demolish once the game is lost', () => {
    menu.setDemolishing(true);
    menu.setArmyOpen(true);
    expect(button('Demolish').attributes['aria-pressed']).toBe('true');
    expect(button('Your army').attributes['aria-pressed']).toBe('true');
    menu.setDemolishing(false);
    expect(button('Demolish').attributes['aria-pressed']).toBe('false');
    menu.update({ phase: 'lost', ticksLeft: 0, placed: [false] }, null);
    expect(button('Demolish').disabled).toBe(true);
  });

  it('writes its tooltips in Polish once the language changes', () => {
    translator.setLanguage('pl');
    expect(made.some((e) => e.className === 'hint' && e.textContent === PL.actions.demolishHint)).toBe(true);
    expect(made.some((e) => e.className === 'name' && e.textContent === 'Burzenie (X)')).toBe(true);
  });
});
