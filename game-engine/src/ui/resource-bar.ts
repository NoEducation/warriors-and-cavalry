// HTML bar showing the camp's resources and people as icon slots: [log] 100/250 [stone] 40/250 [sheaf] 50/100
// [peasant] 3/8 [soldier] 2/8.
import type { SoldierSummary } from '../sim/army';
import type { EconomyView } from '../sim/economy';
import type { PopulationSummary } from '../sim/population';
import { RESOURCE_KINDS, type ResourceKind } from '../sim/resource-kind';
import { type IconName, RESOURCE_ICONS, iconSvg } from './icons';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** One slot's elements and what it last showed. */
interface Slot {
  readonly element: HTMLSpanElement;
  readonly value: HTMLSpanElement;
  amount: number;
  capacity: number;
}

export class ResourceBar {
  private readonly resources = new Map<ResourceKind, Slot>();
  private readonly peasants: Slot;
  private readonly soldiers: Slot;

  /** Builds one slot per resource and one for the workers inside `root`, their hints bound in `texts`. Create once. */
  public constructor(
    private readonly root: HTMLElement,
    private readonly texts: TextScope,
  ) {
    for (const kind of RESOURCE_KINDS) {
      this.resources.set(kind, this.addSlot(RESOURCE_ICONS[kind], (m) => capitalised(m.names.resources[kind])));
    }
    this.peasants = this.addSlot('peasant', (m) => m.build.resourceBar.workersTip);
    this.soldiers = this.addSlot('soldier', (m) => m.build.resourceBar.soldiersTip);
  }

  /**
   * Shows each amount and capacity of `economy`, a resource at capacity with the class `full`, then the `population`
   * and the `soldiers`. Cheap to call every frame: the DOM changes only when a value does.
   */
  public update(economy: EconomyView, population: PopulationSummary, soldiers: SoldierSummary): void {
    for (const [kind, slot] of this.resources) {
      const amount = economy.amount(kind);
      const capacity = economy.capacity(kind);
      this.show(slot, amount, capacity);
    }
    this.show(this.peasants, population.count, population.housing);
    this.show(this.soldiers, soldiers.count, soldiers.room);
  }

  private addSlot(icon: IconName, title: TextPick): Slot {
    const element = this.root.appendChild(document.createElement('span'));
    element.className = icon === 'peasant' || icon === 'soldier' ? 'slot people' : 'slot';
    element.setAttribute('role', 'group');
    this.texts.bindAttribute(element, 'aria-label', title);
    this.texts.bindAttribute(element, 'title', title);
    element.insertAdjacentHTML('beforeend', iconSvg(icon));
    const value = element.appendChild(document.createElement('span'));
    return { element, value, amount: -1, capacity: -1 };
  }

  private show(slot: Slot, amount: number, capacity: number): void {
    if (slot.amount === amount && slot.capacity === capacity) return;
    slot.amount = amount;
    slot.capacity = capacity;
    slot.value.textContent = `${amount}/${capacity}`;
    // Housing and army limits can drop below the current count after losing a building.
    const ratio = capacity > 0 ? Math.min(1, amount / capacity) : 0;
    slot.value.style.setProperty('--fill', `${Math.round(ratio * 1000) / 10}%`);
    slot.element.classList.toggle('full', ratio === 1);
  }
}

/** `text` with its first letter in capitals: `Wood` for `wood`. */
function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
