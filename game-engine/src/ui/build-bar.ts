import { BUILDING_LIMITS, type BuildingLimits } from '../sim/building-limits';
// HTML build bar: category tabs (with the technology tree and Demolish at their end) above a tray with the open category's buttons.
// Shows the active tool, opening its category, and dims what cannot be paid.
import { BUILD_CATEGORIES, BUILD_TOOLS, type BuildCategory, type BuildTool, categoryOf, sameTool } from './build-tool';
import type { EconomyView } from '../sim/economy';
import { OBJECT_KINDS } from '../sim/object-kind';
import { BuildButton } from './build-button';
import { iconSvg } from './icons';
import { OPENING_KINDS, type OpeningView } from '../sim/opening';
import type { ResearchView } from '../sim/research';
import { TechnologyButton } from './technology-button';
import { toolAllowed } from './tool-allowed';
import type { TextScope } from '../i18n/text-scope';

export class BuildBar {
  private limits = BUILDING_LIMITS;
  private readonly buttons: BuildButton[] = [];
  private readonly tabs = new Map<BuildCategory, HTMLButtonElement>();
  private readonly technology: TechnologyButton;
  private active: BuildTool = null;
  private open: BuildCategory | null = null;
  /** The tab of the first building the opening still asks for; null outside the opening. */
  private suggestedCategory: BuildCategory | null = null;

  /**
   * Builds the tabs and buttons inside `root`, their words bound in `texts`; `onSelect` receives the clicked tool, or
   * null when the active one is clicked; `onTechnology` opens the technology tree.
   */
  public constructor(root: HTMLElement, texts: TextScope, onSelect: (tool: BuildTool) => void, onTechnology: () => void) {
    const tabRow = root.appendChild(document.createElement('div'));
    tabRow.className = 'tabs';
    tabRow.insertAdjacentHTML('beforeend', iconSvg('crest'));
    const tray = root.appendChild(document.createElement('div'));
    tray.className = 'tray';
    for (const category of BUILD_CATEGORIES) {
      const tab = tabRow.appendChild(document.createElement('button'));
      tab.type = 'button';
      tab.className = 'tab';
      texts.bindAttribute(tab, 'title', category.label);
      tab.insertAdjacentHTML('beforeend', iconSvg(category.icon));
      const label = tab.appendChild(document.createElement('span'));
      label.className = 'label';
      texts.bind(label, category.label);
      tab.addEventListener('click', () => {
        tab.blur();
        this.openCategory(category.id);
      });
      this.tabs.set(category.id, tab);
    }
    this.technology = new TechnologyButton(tabRow, texts, onTechnology);
    for (const entry of BUILD_TOOLS) {
      const parent = entry.category === undefined ? tabRow : tray;
      const button = new BuildButton(entry, parent, texts, () =>
        onSelect(sameTool(this.active, entry.tool) ? null : entry.tool),
      );
      if (entry.category === undefined) button.element.classList.add('demolish');
      this.buttons.push(button);
    }
    this.openCategory(BUILD_CATEGORIES[0].id);
  }

  /**
   * Marks the button of `tool` as active (none for null) and opens the tab of its category, so a hotkey's building is
   * always in view. Call whenever the selected tool changes.
   */
  public setActive(tool: BuildTool): void {
    this.active = tool;
    const category = categoryOf(tool);
    if (category !== null) this.openCategory(category);
    for (const button of this.buttons) {
      const selected = sameTool(tool, button.entry.tool);
      button.setActive(selected);
      if (selected) button.element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  /** Refresh tooltips on an upgrade, keep loss or a change of world. */
  public setLimits(limits: BuildingLimits): void {
    if (this.limits === limits) return;
    this.limits = limits;
    for (const button of this.buttons) button.setLimit(limits);
  }

  /**
   * Dims the buttons of buildings whose cost `economy` cannot pay; they stay clickable.
   * Cheap to call every frame: the DOM changes only when a button's state does.
   */
  public setAffordable(economy: EconomyView): void {
    for (const button of this.buttons) {
      const { tool } = button.entry;
      button.setAffordable(tool.type !== 'build' || economy.canAfford(OBJECT_KINDS[tool.kind].cost));
    }
  }

  /**
   * Disables the buttons whose tool may not be used in the opening's current phase or that `research` has not unlocked (see `toolAllowed`) and, during
   * the opening, highlights the buildings still to place and opens the tab of the next one whenever that changes. The
   * technology button shows how `research` stands.
   * Cheap to call every frame.
   */
  public setAllowed(opening: OpeningView | null, research: ResearchView | null = null): void {
    this.technology.update(research);
    // The next building is the first the opening still asks for, in the panel's order.
    const nextKind = opening?.phase === 'opening' ? OPENING_KINDS.find((_, i) => !opening.placed[i]) : undefined;
    let next: BuildCategory | null = null;
    for (const button of this.buttons) {
      const { tool } = button.entry;
      const allowed = toolAllowed(tool, opening, research);
      button.setAllowed(allowed);
      button.setResearched(tool.type !== 'build' || !research || research.canBuild(tool.kind));
      button.setSuggested(allowed && opening?.phase === 'opening' && tool.type === 'build');
      if (tool.type === 'build' && tool.kind === nextKind) next = button.entry.category ?? null;
    }
    // Opens the next building's tab only when it changes, so the player may still browse the other tabs.
    if (next !== this.suggestedCategory) {
      this.suggestedCategory = next;
      if (next !== null) this.openCategory(next);
    }
  }

  /** Shows the buttons of `category` in the tray and marks its tab open; nothing when it already is. */
  private openCategory(category: BuildCategory): void {
    if (category === this.open) return;
    this.open = category;
    for (const [id, tab] of this.tabs) {
      tab.classList.toggle('open', id === category);
      tab.setAttribute('aria-pressed', String(id === category));
    }
    for (const button of this.buttons) {
      if (button.entry.category !== undefined) button.element.hidden = button.entry.category !== category;
    }
  }
}
