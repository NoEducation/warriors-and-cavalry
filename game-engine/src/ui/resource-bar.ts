// HTML bar showing the camp's resources and people as icon slots: [log] 100/250 [stone] 40/250 [sheaf] 50/100
// [peasant] 3/8 [soldier] 2/8.
import type { SoldierSummary } from '../sim/army';
import type { EconomyView } from '../sim/economy';
import type { PopulationSummary } from '../sim/population';
import { RESOURCE_KINDS, type ResourceKind } from '../sim/resource-kind';
import { type IconName, RESOURCE_ICONS, iconSvg } from './icons';
import { soldierCountText } from './raid-text';
import { peasantCountText } from './status-text';
import { EN } from '../i18n/messages';

/** One slot's elements and what it last showed. */
interface Slot {
  readonly element: HTMLSpanElement;
  readonly value: HTMLSpanElement;
  text: string;
  full: boolean;
}

export class ResourceBar {
  private readonly resources = new Map<ResourceKind, Slot>();
  private readonly peasants: Slot;
  private readonly soldiers: Slot;

  /** Builds one slot per resource and one for the workers inside `root`. Create once at setup. */
  public constructor(private readonly root: HTMLElement) {
    for (const kind of RESOURCE_KINDS) {
      const name = EN.names.resources[kind];
      this.resources.set(kind, this.addSlot(RESOURCE_ICONS[kind], name.charAt(0).toUpperCase() + name.slice(1)));
    }
    this.peasants = this.addSlot('peasant', 'Workers / worker limit');
    this.soldiers = this.addSlot('soldier', 'Soldiers / room in the barracks');
  }

  /**
   * Shows each amount and capacity of `economy`, a resource at capacity with the class `full`, then the `population`
   * and the `soldiers`. Cheap to call every frame: the DOM changes only when a value does.
   */
  public update(economy: EconomyView, population: PopulationSummary, soldiers: SoldierSummary): void {
    for (const [kind, slot] of this.resources) {
      const amount = economy.amount(kind);
      const capacity = economy.capacity(kind);
      this.show(slot, `${amount}/${capacity}`, amount >= capacity);
    }
    this.show(this.peasants, peasantCountText(population), false);
    this.show(this.soldiers, soldierCountText(soldiers), false);
  }

  private addSlot(icon: IconName, title: string): Slot {
    const element = this.root.appendChild(document.createElement('span'));
    element.className = 'slot';
    element.title = title;
    element.insertAdjacentHTML('beforeend', iconSvg(icon));
    const value = element.appendChild(document.createElement('span'));
    return { element, value, text: '', full: false };
  }

  private show(slot: Slot, text: string, full: boolean): void {
    if (text !== slot.text) {
      slot.text = text;
      slot.value.textContent = text;
    }
    if (full !== slot.full) {
      slot.full = full;
      slot.element.classList.toggle('full', full);
    }
  }
}
