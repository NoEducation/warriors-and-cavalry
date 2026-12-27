import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Translator } from '../src/i18n/translator';
import type { World } from '../src/sim/world';
import { MatchRoster } from '../src/ui/match-roster';
import { FakeElement, installFakeDocument } from './fake-dom';
import { keepId, teamWorld } from './team-world';

let made: FakeElement[] = [];
const lines = (): FakeElement[] => made.filter((e) => e.tagName === 'li' && !e.removed);
const textOf = (line: FakeElement): string => line.children.map((part) => part.textContent).join(' ');

function roster(world: World): MatchRoster {
  const shown = new MatchRoster(new FakeElement('div') as unknown as HTMLElement, new Translator('en').scope());
  shown.showWorld(world, (slot) => () => `Rival ${slot}`);
  return shown;
}

describe('MatchRoster', () => {
  beforeEach(() => {
    made = installFakeDocument();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('names everyone and marks allies', () => {
    roster(teamWorld([1, 1, 2]));
    expect(lines().map(textOf)).toEqual(['You', 'Rival 1 ally', 'Rival 2']);
  });

  it('strikes out a player whose castle fell', () => {
    const world = teamWorld([1, 2, 3]);
    const shown = roster(world);
    world.apply({ type: 'demolish', objectId: keepId(world, 2) }, 2);
    shown.update(world);
    expect(lines().map((line) => line.dataset.out)).toEqual(['false', 'false', 'true']);
  });

  it('stays hidden with one rival', () => {
    roster(teamWorld([1, 2]));
    expect(lines()).toHaveLength(0);
  });
});
