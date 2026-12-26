// One soldier's card in the Barracks: portrait, name and price, how many are queued, and how far the one in training is.
import { technologyUnlocking } from '../sim/technology';
import { UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import { iconSvg, RESOURCE_ICONS, UNIT_ICONS } from './icons';
import { COST_ORDER, trainButtonText } from './raid-text';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** What a card shows of its soldier. */
export interface SoldierCardView {
  /** Whether the open building trains this soldier. */
  readonly shown: boolean;
  /** Whether the realm still needs the soldier's technology. */
  readonly locked: boolean;
  /** Whether one can be paid and there is room for it. */
  readonly available: boolean;
  /** How many of them this building has queued. */
  readonly queued: number;
  /** Percent of training done when one of them is at the front of the queue, else null. */
  readonly progress: number | null;
}

/** What a siege engine is for, as its card's tooltip; null for a soldier. */
function tipOf(kind: UnitKind): TextPick | null {
  if (kind === UnitKind.Catapult) return (m) => m.panel.catapultTip;
  if (kind === UnitKind.BatteringRam) return (m) => m.panel.ramTip;
  return null;
}

export class SoldierCard {
  private readonly button: HTMLButtonElement;
  private readonly costs: HTMLSpanElement;
  private readonly needed: HTMLSpanElement;
  private readonly count: HTMLSpanElement;
  private readonly bar: HTMLSpanElement;

  /**
   * Builds the card of `kind` inside `parent`, its words bound in `texts`; `onTrain` runs when it is clicked, `onPoint`
   * when the cursor or the keyboard comes to it.
   */
  public constructor(
    parent: HTMLElement,
    texts: TextScope,
    private readonly kind: UnitKind,
    onTrain: (kind: UnitKind) => void,
    onPoint: (kind: UnitKind) => void,
  ) {
    this.button = parent.appendChild(document.createElement('button'));
    this.button.type = 'button';
    this.button.className = 'train';
    this.button.innerHTML = `<span class="portrait">${iconSvg(UNIT_ICONS[kind])}</span>`;
    texts.bindAttribute(this.button, 'aria-label', trainButtonText(kind));
    const tip = tipOf(kind);
    if (tip) texts.bindAttribute(this.button, 'title', tip);
    texts.bind(this.button.appendChild(document.createElement('strong')), (m) => m.names.units[kind]);
    this.costs = this.span('training-cost');
    for (const resource of COST_ORDER) {
      const amount = UNIT_KINDS[kind].cost[resource];
      if (!amount) continue;
      const price = this.costs.appendChild(document.createElement('span'));
      price.innerHTML = iconSvg(RESOURCE_ICONS[resource]) + amount;
      texts.bindAttribute(price, 'title', (m) => m.names.resources[resource]);
    }
    this.needed = this.span('needed');
    const technology = technologyUnlocking(kind);
    if (technology !== null) {
      texts.bind(this.needed, (m) => m.technology.names[technology]);
      texts.bindAttribute(this.needed, 'title', (m) => m.technology.lockedUnit(m.technology.names[technology]));
    }
    this.count = this.span('count');
    this.bar = this.span('bar');
    for (const event of ['pointerenter', 'focus']) this.button.addEventListener(event, () => onPoint(kind));
    this.button.addEventListener('click', () => {
      this.button.blur();
      onTrain(kind);
    });
  }

  /** The soldier this card raises. */
  public get unitKind(): UnitKind {
    return this.kind;
  }

  /** Shows `view`. Nothing in it changes the card's size. Cheap to call every frame. */
  public update(view: SoldierCardView): void {
    this.button.hidden = !view.shown;
    this.button.classList.toggle('locked', view.locked);
    this.button.classList.toggle('unaffordable', !view.locked && !view.available);
    this.costs.hidden = view.locked;
    this.needed.hidden = !view.locked;
    this.count.hidden = view.queued === 0;
    const count = String(view.queued);
    if (this.count.textContent !== count) this.count.textContent = count;
    this.bar.hidden = view.progress === null;
    const fill = `${view.progress ?? 0}%`;
    if (this.bar.style.getPropertyValue('--fill') !== fill) this.bar.style.setProperty('--fill', fill);
  }

  private span(className: string): HTMLSpanElement {
    const span = this.button.appendChild(document.createElement('span'));
    span.className = className;
    return span;
  }
}
