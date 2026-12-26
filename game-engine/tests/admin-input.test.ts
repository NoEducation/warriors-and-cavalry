import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminInput } from '../src/game/admin-input';
import { BuildController } from '../src/game/build-controller';
import { senderFor } from '../src/game/command-sender';
import { Translator } from '../src/i18n/translator';
import type { Pointer } from '../src/input/pointer';
import { PointerListeners } from '../src/input/pointer-listeners';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { RAIDERS } from '../src/sim/owner';
import { ResourceKind } from '../src/sim/resource-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld } from './combat-world';
import { FakeElement, installFakeDocument, keyEvent } from './fake-dom';

/** A pointer whose presses and clicks the test makes. */
class HandPointer extends PointerListeners {
  public press(button: number): void {
    this.notifyPress(button);
  }

  public click(button: number): void {
    this.notifyPress(button);
    this.notifyClick(button);
  }
}

describe('AdminInput', () => {
  let made: FakeElement[];
  let world: World;
  let pointer: HandPointer;
  let keys: EventTarget;
  let builder: BuildController;
  let admin: AdminInput;
  const panel = (): FakeElement => made.find((e) => e.className === 'admin-panel panel')!;
  const press = (text: string): void => {
    const button = made.find((e) => e.tagName === 'button' && (e.textContent === text || e.children.some((c) => c.textContent === text)))!;
    button.dispatchEvent(new Event('click'));
  };
  const units = (): number[][] => [...world.units()].map((u) => [u.owner, u.kind]);

  beforeEach(() => {
    made = installFakeDocument();
    // What the real elements have and the fakes lack.
    Object.assign(FakeElement.prototype, {
      insertAdjacentHTML: (): void => {},
      getAttribute(this: FakeElement, name: string): string | null { return this.attributes[name] ?? null; },
    });
    world = combatWorld();
    pointer = new HandPointer();
    keys = new EventTarget();
    builder = new BuildController(() => {}, senderFor(new LocalInbox()));
    admin = new AdminInput(new FakeElement('main') as unknown as HTMLElement, pointer as unknown as Pointer, keys, new Translator('en').scope(), {
      currentWorld: () => world, builder, dropTool: () => builder.selectTool(null), placeTile: () => ({ tx: 10, ty: 10 }),
      mapShown: () => true, showMap: () => {}, onMessage: () => {},
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('changes nothing until it is opened, then resources are unlimited until it is left', () => {
    admin.update(world);
    expect([panel().hidden, world.economy.unlimited]).toEqual([true, false]);
    admin.open();
    expect([panel().hidden, world.economy.unlimited]).toEqual([false, true]);
    admin.close();
    expect([panel().hidden, world.economy.unlimited]).toEqual([true, true]);
    admin.leave();
    expect(world.economy.unlimited).toBe(false);
  });

  it('keeps the choice of unlimited resources on a new map and when the menu opens again', () => {
    admin.open();
    world = combatWorld();
    admin.update(world);
    expect(world.economy.unlimited).toBe(true);
    press('Unlimited resources');
    admin.close();
    admin.open();
    expect(world.economy.unlimited).toBe(false);
    press('+100 of everything');
    expect(world.economy.amount(ResourceKind.Iron)).toBe(100);
  });

  it('places the chosen soldiers for the chosen side on each click, until a right click', () => {
    admin.open();
    pointer.click(0);
    expect(units()).toEqual([]);
    press('Knight');
    pointer.click(0);
    press('Raiders');
    press('×5');
    pointer.click(0);
    expect(units()).toEqual([[world.homeSlot, UnitKind.Knight], ...Array.from({ length: 5 }, () => [RAIDERS, UnitKind.Knight])]);
    pointer.click(2);
    expect(admin.placing).toBe(false);
    pointer.click(0);
    expect(units()).toHaveLength(6);
  });

  it('stops placing on Escape, which then goes no further, and for a build tool', () => {
    const escape = (): boolean => keys.dispatchEvent(Object.assign(keyEvent('Escape'), { code: 'Escape' }));
    admin.open();
    press('Archer');
    expect(escape()).toBe(false);
    expect(admin.placing).toBe(false);
    expect(escape()).toBe(true);
    press('Archer');
    builder.selectTool({ type: 'demolish' });
    admin.update(world);
    expect(admin.placing).toBe(false);
  });
});
