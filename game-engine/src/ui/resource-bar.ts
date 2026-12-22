// HTML bar showing the camp's resources and people as icon slots: [log] 100/250 [stone] 40/250 [sheaf] 50/100
// [peasant] 3/8 [soldier] 2/8.
import type { Happiness } from '../sim/happiness';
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

  private meter?: HTMLElement;
  private previous = 100;

  /** Refresh the worker forecast and announce casualty and wave changes. */
  public showHappiness(h: Readonly<Happiness>): void {
    const m = this.texts.messages.hud.kingdom;
    const meter = this.meter ??= this.peasants.element.appendChild(document.createElement('small'));
    meter.className = 'happiness';
    const tier = Math.floor(h.value / 20);
    const seconds = Math.ceil(h.remaining / 10);
    const next = h.unsafe ? m.danger : h.waiting ? m.next + ' · ' + seconds + 's' : '';
    const recovery = h.hungry ? m.hunger : h.delay ? m.wait + ' ' + Math.ceil(h.delay / 10) + 's' : h.value < 100 ? m.heal : '';
    const label = ['☹','☹','◔','◕','☺','☺'][tier] + ' ' + h.value + '%' +
      (h.hungry ? ' ↓' : recovery && !h.delay ? ' ↑' : '') + (h.unsafe ? ' ⚠' : next ? ' · ' + seconds + 's' : '');
    if (meter.textContent !== label) meter.textContent = label;
    const hint = [m.mood + ' · ' + m.moods[tier], m.deaths + ' · ' + h.deaths, recovery, next,
      !h.hungry && h.value < 100 ? m.full + ' ' + Math.ceil(h.delay / 10 + (100 - h.value) * 4) + 's' : ''].filter(Boolean).join('\n');
    if (meter.title !== hint) meter.title = hint;
    const change = h.value - this.previous;
    this.previous = h.value;
    if (Math.abs(change) < 3) return;
    const note = document.body.appendChild(document.createElement('div'));
    note.className = 'mood-change';
    note.textContent = (change > 0 ? '+' : '') + change + '% ' + m.mood;
    setTimeout(() => note.remove(), 2200);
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
