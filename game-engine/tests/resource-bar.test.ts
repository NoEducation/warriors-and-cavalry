import { afterEach, expect, it, vi } from 'vitest';
import { Translator } from '../src/i18n/translator';
import { Economy } from '../src/sim/economy';
import { resources } from '../src/sim/resource-kind';
import { ResourceBar } from '../src/ui/resource-bar';

class SlotElement {
  public textContent = '';
  public readonly children: SlotElement[] = [];
  public readonly style = { setProperty: vi.fn() };
  public readonly classList = { toggle: vi.fn() };
  public readonly setAttribute = vi.fn();

  public appendChild(child: SlotElement): SlotElement {
    this.children.push(child);
    return child;
  }

  public insertAdjacentHTML(): void {}
}

afterEach(() => vi.unstubAllGlobals());

it('tracks stock and storage independently, with no writes for an unchanged frame', () => {
  vi.stubGlobal('document', { createElement: (): SlotElement => new SlotElement() });
  const root = new SlotElement();
  const bar = new ResourceBar(root as unknown as HTMLElement, new Translator('en').scope());
  const economy = new Economy(resources(200, 80, 100));
  const update = (): void => bar.update(economy, { count: 3, housing: 8 }, { count: 0, room: 0 });
  update();
  const [wood, stone, , , , , workers, soldiers] = root.children;
  const fills = root.children.map(slot => slot.children[0].style.setProperty.mock.lastCall?.[1]);
  expect(fills).toEqual(['100%', '40%', '50%', '0%', '0%', '0%', '37.5%', '0%']);
  expect(wood.classList.toggle).toHaveBeenCalledWith('full', true);
  expect(soldiers.classList.toggle).toHaveBeenCalledWith('full', false);
  update();
  expect(wood.children[0].style.setProperty).toHaveBeenCalledTimes(1);
  economy.addCapacity(resources(300, 0, 0));
  economy.spend(resources(0, 20, 0));
  update();
  expect(wood.children[0].textContent).toBe('200/500');
  expect(wood.children[0].style.setProperty).toHaveBeenLastCalledWith('--fill', '40%');
  expect(wood.classList.toggle).toHaveBeenLastCalledWith('full', false);
  expect(stone.children[0].style.setProperty).toHaveBeenLastCalledWith('--fill', '30%');
  bar.update(economy, { count: 3, housing: 2 }, { count: 0, room: 0 });
  expect(workers.children[0].textContent).toBe('3/2');
  expect(workers.children[0].style.setProperty).toHaveBeenLastCalledWith('--fill', '100%');
});
