import { BUILDING_LIMITS, type BuildingLimits } from '../sim/building-limits';
// One build bar button: the building's icon, name, key badge and its cost with resource icons.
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
  private limits: BuildingLimits = BUILDING_LIMITS;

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
      this.setLimit(BUILDING_LIMITS);
    }
    button.addEventListener('click', () => {
      // Drop focus so Space/Enter or digit keys later do not press the button again.
      button.blur();
      onClick();
    });
  }

  /** Refresh the localized maximum when the keep changes tier. */
  public setLimit(limits: BuildingLimits): void {
    this.limits = limits;
    const { tool, key } = this.entry;
    if (tool.type !== 'build') return;
    const { kind } = tool;
    const limit = limits[kind];
    const needed = this.researched ? null : technologyForBuilding(kind);
    this.texts.bindAttribute(this.element, 'title', (m) => {
      const tip = m.build.buildTip(m.names.objects[kind], keyLabel(key), costText(m, OBJECT_KINDS[kind].cost));
      if (needed !== null) return tip + ' · ' + m.technology.lockedUnit(m.technology.names[needed]);
      return limit === undefined ? tip : tip + ' · ' + m.build.limit(limit);
    });
  }

  /** Names the technology the building still needs in the tooltip, or stops. Touches the DOM only on a change. */
  public setResearched(researched: boolean): void {
    if (researched === this.researched) return;
    this.researched = researched;
    this.setLimit(this.limits);
  }

  /** True when the building may be built now and its cost can be paid. */
  public get usable(): boolean {
    return this.allowed && this.affordable;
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
