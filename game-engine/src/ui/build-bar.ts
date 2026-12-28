// HTML build bar: category tabs above a tray with the open category's buttons; similar buildings share a group's popup.
// Shows the active tool, opening its category, and dims what cannot be paid.
import { BUILD_CATEGORIES, BUILD_TOOLS, type BuildCategory, type BuildTool, categoryOf, sameTool } from './build-tool';
import type { BuildingRoom } from '../sim/building-limits';
import type { EconomyView } from '../sim/economy';
import { OBJECT_KINDS } from '../sim/object-kind';
import { BuildButton } from './build-button';
import { BUILD_GROUPS, type BuildGroup } from './build-group';
import { BuildGroupButton } from './build-group-button';
import { iconSvg } from './icons';
import { OPENING_KINDS, type OpeningView } from '../sim/opening';
import type { ResearchView } from '../sim/research';
import { toolAllowed } from './tool-allowed';
import type { TextScope } from '../i18n/text-scope';

export class BuildBar {
  private readonly buttons: BuildButton[] = [];
  private readonly groups = new Map<BuildGroup, BuildGroupButton>();
  private readonly tabs = new Map<BuildCategory, HTMLButtonElement>();
  private active: BuildTool = null;
  private open: BuildCategory | null = null;
  /** The tab of the first building the opening still asks for; null outside the opening. */
  private suggestedCategory: BuildCategory | null = null;

  /**
   * Builds the tabs and buttons inside `root`, their words bound in `texts`; `onSelect` receives the clicked tool, or
   * null when the active one is clicked.
   */
  public constructor(root: HTMLElement, texts: TextScope, onSelect: (tool: BuildTool) => void) {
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
    for (const entry of BUILD_TOOLS) {
      if (entry.category === undefined) continue;
      const onClick = (): void => onSelect(sameTool(this.active, entry.tool) ? null : entry.tool);
      const group = entry.group === undefined ? null : this.groupButton(entry.group, entry.category, root, tray, texts);
      this.buttons.push(group ? group.addOption(entry, onClick) : new BuildButton(entry, tray, texts, onClick));
    }
    this.openCategory(BUILD_CATEGORIES[0].id);
  }

  /**
   * Marks the button of `tool` as active (none for null) and opens the tab of its category, so a hotkey's building is
   * always in view; closes an open popup. Call whenever the selected tool changes.
   */
  public setActive(tool: BuildTool): void {
    this.active = tool;
    this.closePopup();
    const category = categoryOf(tool);
    if (category !== null) this.openCategory(category);
    for (const button of this.buttons) {
      const selected = sameTool(tool, button.entry.tool);
      button.setActive(selected);
      if (selected && button.entry.group === undefined) button.element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    for (const group of this.groups.values()) group.setActive(tool);
  }

  /** Closes the open group's popup; returns whether one was open. Call on Escape. */
  public closePopup(): boolean {
    let closed = false;
    for (const group of this.groups.values()) closed = group.close() || closed;
    return closed;
  }

  /** Closes the open popup unless `target` lies in it or in its group's button. Call on every press on the page. */
  public pressed(target: EventTarget | null): void {
    for (const group of this.groups.values()) if (!group.contains(target)) group.close();
  }

  /**
   * Shows how many more of each building `room` allows, and hides a building of which the only one stands (the Keep).
   * Cheap to call every frame: the DOM changes only when a number does.
   */
  public setRoom(room: BuildingRoom): void {
    for (const button of this.buttons) {
      const { tool } = button.entry;
      if (tool.type !== 'build') continue;
      const { finished } = button;
      button.setRoom(room.buildingLimits[tool.kind] ?? null, room.buildingsLeft(tool.kind));
      if (button.finished !== finished) this.showButton(button);
    }
  }

  /** True when `tool` is hidden because the only building of its kind stands; it should not be chosen then. */
  public isFinished(tool: BuildTool): boolean {
    return this.buttons.some((button) => button.finished && sameTool(button.entry.tool, tool));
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
    for (const group of this.groups.values()) group.refresh();
  }

  /**
   * Disables the buttons whose tool may not be used in the opening's current phase or that `research` has not unlocked (see `toolAllowed`) and, during
   * the opening, highlights the buildings still to place and opens the tab of the next one whenever that changes.
   * Cheap to call every frame.
   */
  public setAllowed(opening: OpeningView | null, research: ResearchView | null = null): void {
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

  /** The button of `id`, made in `tray` with its popup in `root` when its first building comes. */
  private groupButton(id: BuildGroup, category: BuildCategory, root: HTMLElement, tray: HTMLElement, texts: TextScope): BuildGroupButton {
    let group = this.groups.get(id);
    if (!group) this.groups.set(id, (group = new BuildGroupButton(BUILD_GROUPS[id], category, tray, root, texts)));
    return group;
  }

  /** Shows the buttons of `category` in the tray and marks its tab open; nothing when it already is. */
  private openCategory(category: BuildCategory): void {
    if (category === this.open) return;
    this.open = category;
    this.closePopup();
    for (const [id, tab] of this.tabs) {
      tab.classList.toggle('open', id === category);
      tab.setAttribute('aria-pressed', String(id === category));
    }
    for (const button of this.buttons) this.showButton(button);
    for (const group of this.groups.values()) group.element.hidden = group.category !== category;
  }

  /** Shows `button` while its tab is open (in a popup: always), unless there is nothing left to build of it. */
  private showButton(button: BuildButton): void {
    const { category, group } = button.entry;
    button.element.hidden = button.finished || (group === undefined && category !== this.open);
  }
}
