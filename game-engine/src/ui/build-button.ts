// One build bar button: the building's icon, name, key badge, how many more may be built, and its cost with resource icons.
import { type BuildToolEntry, keyLabel } from './build-tool';
import { OBJECT_KINDS } from '../sim/object-kind';
import { technologyForBuilding } from '../sim/technology';
import { costParts, costText } from './cost-text';
import { RESOURCE_ICONS, iconSvg } from './icons';
import type { TextScope } from '../i18n/text-scope';

export class BuildButton {
  public readonly element: HTMLButtonElement;
  private active = false;
  private affordable = true;
  private allowed = true;
  private suggested = false;
  private researched = true;
  /** The corner number: how many more may be built; empty without a limit. */
  private readonly leftBadge: HTMLSpanElement;
  private limit: number | null = null;
  private left: number | null = null;

  /**
   * Builds the button for `entry` inside `parent`, its words bound in `texts`; `onClick` runs on each click, after the
   * button drops focus.
   */
  public constructor(
    public readonly entry: BuildToolEntry,
    parent: HTMLElement,
    private readonly texts: TextScope,
    onClick: () => void,
  ) {
    const button = parent.appendChild(document.createElement('button'));
    this.element = button;
    button.type = 'button';
    button.className = 'tool';
    button.setAttribute('aria-pressed', 'false');
    button.insertAdjacentHTML('beforeend', iconSvg(entry.icon));
    texts.bind(this.addSpan(button, 'name', ''), entry.label);
    this.addSpan(button, 'key', keyLabel(entry.key));
    this.leftBadge = this.addSpan(button, 'left', '');
    this.leftBadge.hidden = true;
    if (entry.tool.type === 'build') {
      const { kind } = entry.tool;
      const { cost } = OBJECT_KINDS[kind];
      const costLine = this.addSpan(button, 'cost', '');
      texts.bindAttribute(costLine, 'data-free', (m) => m.build.free);
      for (const part of costParts(cost)) {
        const piece = this.addSpan(costLine, '', String(part.amount));
        piece.insertAdjacentHTML('afterbegin', iconSvg(RESOURCE_ICONS[part.kind]));
      }
      if (costLine.childElementCount === 0) texts.bind(costLine, (m) => m.build.free);
      this.bindTip();
    }
    button.addEventListener('click', () => {
      // Drop focus so Space/Enter or digit keys later do not press the button again.
      button.blur();
      onClick();
    });
  }

  /**
   * Shows in the corner that `left` more may be built of at most `limit` (both null: no limit, no number), and dims the
   * button (class `full`) at 0. Touches the DOM only on a change.
   */
  public setRoom(limit: number | null, left: number | null): void {
    if (limit === this.limit && left === this.left) return;
    this.limit = limit;
    this.left = left;
    this.leftBadge.hidden = left === null;
    this.leftBadge.textContent = left === null ? '' : String(left);
    this.element.classList.toggle('full', left === 0);
    this.bindTip();
  }

  /** True once the only one allowed stands (the Keep): there is nothing left to offer, so the bar hides the button. */
  public get finished(): boolean {
    return this.limit === 1 && this.left === 0;
  }

  /** Writes the tooltip: the cost, then the missing technology or how many more may be built. */
  private bindTip(): void {
    const { tool, key } = this.entry;
    if (tool.type !== 'build') return;
    const { kind } = tool;
    const { limit, left } = this;
    const needed = this.researched ? null : technologyForBuilding(kind);
    this.texts.bindAttribute(this.element, 'title', (m) => {
      const tip = m.build.buildTip(m.names.objects[kind], keyLabel(key), costText(m, OBJECT_KINDS[kind].cost));
      if (needed !== null) return tip + ' · ' + m.technology.lockedUnit(m.technology.names[needed]);
      return limit === null || left === null ? tip : tip + ' · ' + m.build.limit(left, limit);
    });
  }

  /** Names the technology the building still needs in the tooltip, or stops. Touches the DOM only on a change. */
  public setResearched(researched: boolean): void {
    if (researched === this.researched) return;
    this.researched = researched;
    this.bindTip();
  }

  /** True when the building may be built now, its limit is not reached and its cost can be paid. */
  public get usable(): boolean {
    return this.allowed && this.affordable && this.left !== 0;
  }

  /** Shows the button as the selected tool or not. Touches the DOM only when the state changes. */
  public setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    this.element.setAttribute('aria-pressed', String(active));
    this.element.classList.toggle('active', active);
  }

  /** Dims the button (class `unaffordable`) when its cost cannot be paid. Touches the DOM only on a change. */
  public setAffordable(affordable: boolean): void {
    if (affordable === this.affordable) return;
    this.affordable = affordable;
    this.element.classList.toggle('unaffordable', !affordable);
  }

  /** Disables the button (class `locked`) while its tool may not be used now. Touches the DOM only on a change. */
  public setAllowed(allowed: boolean): void {
    if (allowed === this.allowed) return;
    this.allowed = allowed;
    this.element.disabled = !allowed;
    this.element.classList.toggle('locked', !allowed);
  }

  /** Highlights the button (class `suggested`) as what the player should place next. Touches the DOM only on a change. */
  public setSuggested(suggested: boolean): void {
    if (suggested === this.suggested) return;
    this.suggested = suggested;
    this.element.classList.toggle('suggested', suggested);
  }

  private addSpan(parent: HTMLElement, className: string, text: string): HTMLSpanElement {
    const span = parent.appendChild(document.createElement('span'));
    if (className) span.className = className;
    span.textContent = text;
    return span;
  }
}
