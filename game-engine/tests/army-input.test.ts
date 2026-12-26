import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArmyInput } from '../src/game/army-input';
import { armyTally } from '../src/game/army-tally';
import { Translator } from '../src/i18n/translator';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { UNIT_KINDS, UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld } from './combat-world';
import { FakeElement, installFakeDocument, keyEvent } from './fake-dom';

/** A world with two of the player's Spearmen, a raider, and an Archer in training. */
function armyWorld(): World {
  const world = combatWorld(48);
  world.spawn(ObjectKind.Keep, 4, 4);
  const barracks = world.spawn(ObjectKind.Barracks, 12, 12);
  world.spawnUnit(world.homeSlot, UnitKind.Spearman, 20, 20);
  world.spawnUnit(world.homeSlot, UnitKind.Spearman, 22, 20);
  world.spawnUnit(RAIDERS, UnitKind.Spearman, 40, 40);
  world.apply({ type: 'trainUnit', barracksId: barracks.id, unitKind: UnitKind.Archer });
  return world;
}

describe('armyTally', () => {
  it("counts the player's living and queued soldiers by kind, never the raiders", () => {
    const { hitPoints } = UNIT_KINDS[UnitKind.Spearman];
    expect(armyTally(armyWorld())).toEqual([
      { kind: UnitKind.Spearman, count: 2, training: 0, hitPoints: 2 * hitPoints, maxHitPoints: 2 * hitPoints },
      { kind: UnitKind.Archer, count: 0, training: 1, hitPoints: 0, maxHitPoints: 0 },
    ]);
  });
});

describe('ArmyInput', () => {
  let made: FakeElement[];
  let world: World;
  let keys: EventTarget;
  let input: ArmyInput;
  let toggles: boolean[];
  const panel = (): FakeElement => made.find((e) => e.className === 'army-summary panel')!;
  const rows = (): FakeElement[] => made.filter((e) => e.className === 'row' && !e.hidden);
  const shown = (className: string): (string | null)[] => made.filter((e) => e.className === className).map((e) => e.textContent);
  const press = (code: string): boolean => keys.dispatchEvent(Object.assign(keyEvent(code), { code }));

  beforeEach(() => {
    made = installFakeDocument();
    world = armyWorld();
    keys = new EventTarget();
    toggles = [];
    input = new ArmyInput(new FakeElement('main') as unknown as HTMLElement, keys, () => world, new Translator('en').scope(), (open) => toggles.push(open));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('opens and closes with L, and Escape reaches the game menu only when it is closed', () => {
    expect(panel().hidden).toBe(true);
    press('KeyL');
    expect(panel().hidden).toBe(false);
    press('KeyL');
    expect(panel().hidden).toBe(true);
    press('KeyL');
    expect(press('Escape')).toBe(false);
    expect(panel().hidden).toBe(true);
    expect(press('Escape')).toBe(true);
    expect(toggles).toEqual([true, false, true, false]);
  });

  it('shows a row for each kind there is any of, and follows the world while open', () => {
    input.toggle();
    expect(rows()).toHaveLength(2);
    expect(shown('count')).toContain('×2');
    expect(shown('training-count')).toContain('+1 in training');
    expect(shown('gauge health')).toEqual(['Health 100%']);
    world.spawnUnit(world.homeSlot, UnitKind.Knight, 24, 20);
    input.update(world);
    expect(rows()).toHaveLength(3);
  });

  it('says so when there is no army', () => {
    world = combatWorld(48);
    input.toggle();
    expect(rows()).toHaveLength(0);
    expect(made.find((e) => e.tagName === 'p')).toMatchObject({ hidden: false, textContent: 'No soldiers yet. Train them at the Barracks.' });
  });
});
